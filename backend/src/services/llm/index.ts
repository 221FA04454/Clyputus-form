import type { ExtractedForm } from '../../schema/formSchema.js';
import {
  ALL_PROVIDERS,
  ProviderError,
  type ExtractionInput,
  type FailureKind,
  type ProviderFn,
  type ProviderName,
} from './common.js';
import { callGemini } from './gemini.js';
import { callGroq } from './groq.js';
import { callOpenRouter, freeModelsAllowed, usableOpenRouterModels } from './openrouter.js';

export { ProviderError } from './common.js';
export type { ProviderName } from './common.js';

/** Text shorter than this is treated as a scanned PDF: text-only providers are skipped. */
export const MIN_TEXT_LENGTH = 100;

const PROVIDER_FNS: Record<ProviderName, ProviderFn> = {
  groq: callGroq,
  gemini: callGemini,
  openrouter: callOpenRouter,
};

/** Providers that need extracted text (cannot read PDFs). */
const TEXT_ONLY: ReadonlySet<ProviderName> = new Set(['groq', 'openrouter']);

const DEFAULT_MODELS: Record<ProviderName, string> = {
  groq: 'openai/gpt-oss-120b,qwen/qwen3.8-27b',
  gemini: 'gemini-2.5-flash,gemini-3.5-flash-lite',
  // Comma-separated: free models are often rate-limited upstream, so several are tried in turn
  openrouter: 'google/gemma-4-31b-it:free,z-ai/glm-5.3:free,meta/muse-ember-1.1:free',
};

export interface ProviderConfig {
  keys: string[];
  /** Tried in order with each key (e.g. a primary model and a lighter backup). */
  models: string[];
}

export interface LlmConfig {
  order: ProviderName[];
  /** Max time for a single attempt (provider/key/model). */
  timeoutMs: number;
  /** Max time for the whole fallback chain. */
  totalTimeoutMs: number;
  /** ALLOW_FREE_MODELS: when false, OpenRouter ":free" models are dropped. */
  allowFreeModels: boolean;
  providers: Record<ProviderName, ProviderConfig>;
}

const splitList = (...values: (string | undefined)[]) =>
  [...new Set(values.flatMap((v) => (v ?? '').split(',')).map((k) => k.trim()).filter(Boolean))];

const models = (value: string | undefined, provider: ProviderName) =>
  splitList(value).length ? splitList(value) : splitList(DEFAULT_MODELS[provider]);

/** Builds the config from environment variables (singular *_API_KEY is also accepted). */
export function loadLlmConfig(env: NodeJS.ProcessEnv = process.env): LlmConfig {
  const order = (env.LLM_PROVIDER_ORDER ?? ALL_PROVIDERS.join(','))
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter((p): p is ProviderName => (ALL_PROVIDERS as string[]).includes(p));

  return {
    order: order.length ? [...new Set(order)] : [...ALL_PROVIDERS],
    timeoutMs: Number(env.LLM_TIMEOUT_MS) > 0 ? Number(env.LLM_TIMEOUT_MS) : 25_000,
    totalTimeoutMs: Number(env.LLM_TOTAL_TIMEOUT_MS) > 0 ? Number(env.LLM_TOTAL_TIMEOUT_MS) : 60_000,
    allowFreeModels: freeModelsAllowed(env),
    providers: {
      groq: { keys: splitList(env.GROQ_API_KEYS, env.GROQ_API_KEY), models: models(env.GROQ_MODEL, 'groq') },
      gemini: {
        keys: splitList(env.GEMINI_API_KEYS, env.GEMINI_API_KEY, env.GOOGLE_API_KEY),
        models: models(env.GEMINI_MODEL, 'gemini'),
      },
      openrouter: {
        keys: splitList(env.OPENROUTER_API_KEYS, env.OPENROUTER_API_KEY),
        models: models(env.OPENROUTER_MODEL, 'openrouter'),
      },
    },
  };
}

/** Models a provider may actually use (OpenRouter ":free" models are dropped unless allowed). */
export const usableModels = (provider: ProviderName, config: LlmConfig) =>
  provider === 'openrouter'
    ? usableOpenRouterModels(config.providers.openrouter.models, config.allowFreeModels)
    : config.providers[provider].models;

/** Providers that have at least one key and one usable model. */
export const configuredProviders = (config: LlmConfig = loadLlmConfig()) =>
  config.order.filter((p) => config.providers[p].keys.length > 0 && usableModels(p, config).length > 0);

export interface AttemptLog {
  provider: ProviderName;
  keyIndex: number | null;
  model?: string;
  kind: FailureKind;
  message: string;
}

export class AllProvidersFailedError extends Error {
  constructor(public attempts: AttemptLog[]) {
    super(
      'All AI providers failed: ' +
        attempts.map((a) => `${a.provider}${a.keyIndex !== null ? `[key ${a.keyIndex}${a.model ? `, ${a.model}` : ''}]` : ''}: ${a.message}`).join(' | ')
    );
    this.name = 'AllProvidersFailedError';
  }
}

/** The whole chain ran past LLM_TOTAL_TIMEOUT_MS. */
export class TotalTimeoutError extends Error {
  constructor(public totalTimeoutMs: number, public attempts: AttemptLog[]) {
    super(`AI extraction exceeded the total time limit of ${totalTimeoutMs} ms after ${attempts.length} attempt(s)`);
    this.name = 'TotalTimeoutError';
  }
}

export interface ExtractionResult {
  data: ExtractedForm;
  provider: ProviderName;
  model: string;
  keyIndex: number;
  attempts: AttemptLog[];
}

/** Replaces any configured API key that might be echoed in an error message. */
function redact(message: string, config: LlmConfig): string {
  let out = message;
  for (const p of ALL_PROVIDERS) {
    for (const key of config.providers[p].keys) {
      if (key.length >= 6) out = out.split(key).join('***');
    }
  }
  return out;
}

/**
 * Tries each provider in order (LLM_PROVIDER_ORDER).
 *  - For each key, each configured model is tried in turn (a rate-limited or overloaded
 *    model does not have to sink the whole provider).
 *  - 401/403 (bad/expired key) stops that key immediately and moves to the next key.
 *  - If any failure for a key was key-scoped (auth / 429 rate limit), the next key is tried;
 *    otherwise (5xx, network, timeout, bad JSON) the next provider is tried.
 *  - The whole chain has a deadline (LLM_TOTAL_TIMEOUT_MS). Before every attempt the remaining
 *    time is checked: none left -> TotalTimeoutError; otherwise the attempt gets
 *    min(LLM_TIMEOUT_MS, remaining) ms.
 */
export async function extractWithFallback(
  input: ExtractionInput,
  config: LlmConfig = loadLlmConfig(),
  log: (msg: string) => void = (m) => console.log(m)
): Promise<ExtractionResult> {
  const attempts: AttemptLog[] = [];
  const deadline = Date.now() + config.totalTimeoutMs;
  const isScanned = input.text.trim().length < MIN_TEXT_LENGTH;
  if (isScanned) log(`[llm] extracted text is ${input.text.trim().length} chars (scanned PDF?) - skipping text-only providers`);

  for (const provider of config.order) {
    const { keys } = config.providers[provider];
    const models = usableModels(provider, config);

    if (keys.length === 0) {
      attempts.push({ provider, keyIndex: null, kind: 'missing_key', message: 'no API key configured' });
      log(`[llm] ${provider}: skipped (no API key configured)`);
      continue;
    }
    if (models.length === 0) {
      // Treated like a missing key: e.g. only ":free" OpenRouter models while ALLOW_FREE_MODELS is off
      attempts.push({ provider, keyIndex: null, kind: 'missing_key', message: 'no usable model configured (free models are disabled; set ALLOW_FREE_MODELS=true or configure a paid model)' });
      log(`[llm] ${provider}: skipped (no usable model - free models disabled)`);
      continue;
    }
    if (isScanned && TEXT_ONLY.has(provider)) {
      attempts.push({ provider, keyIndex: null, kind: 'skipped', message: 'PDF has no extractable text (needs a PDF-capable model)' });
      log(`[llm] ${provider}: skipped (no extractable text)`);
      continue;
    }

    keyLoop: for (let i = 0; i < keys.length; i++) {
      let tryNextKey = false;
      for (const model of models) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) {
          log(`[llm] total time limit of ${config.totalTimeoutMs} ms reached - stopping before ${provider} key #${i} (${model})`);
          throw new TotalTimeoutError(config.totalTimeoutMs, attempts);
        }
        const timeoutMs = Math.min(config.timeoutMs, remaining);
        const started = Date.now();
        try {
          const data = await PROVIDER_FNS[provider](input, { apiKey: keys[i], model, timeoutMs });
          log(`[llm] ${provider} key #${i} (${model}): success in ${Date.now() - started} ms`);
          return { data, provider, model, keyIndex: i, attempts };
        } catch (err) {
          const pe = err instanceof ProviderError ? err : new ProviderError('network', (err as Error)?.message ?? String(err));
          const message = redact(pe.message, config);
          attempts.push({ provider, keyIndex: i, model, kind: pe.kind, message });
          log(`[llm] ${provider} key #${i} (${model}): FAILED [${pe.kind}] after ${Date.now() - started} ms - ${message}`);
          if (pe.keyScoped) tryNextKey = true;
          if (pe.kind === 'auth') continue keyLoop; // this key is dead for every model
        }
      }
      if (!tryNextKey) break; // provider-level problem: next provider
    }
  }

  // The last attempt may have been cut short by the deadline
  if (Date.now() >= deadline) throw new TotalTimeoutError(config.totalTimeoutMs, attempts);
  throw new AllProvidersFailedError(attempts);
}
