import { callOpenAICompatible, ProviderError, type ProviderFn } from './common.js';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

const headers = () => ({
  'HTTP-Referer': process.env.OPENROUTER_SITE_URL || 'http://localhost',
  'X-Title': 'IBM Screening Form',
});

/** True when ALLOW_FREE_MODELS=true. Free models may log prompts (i.e. candidate data). */
export const freeModelsAllowed = (env: NodeJS.ProcessEnv = process.env) =>
  (env.ALLOW_FREE_MODELS ?? '').trim().toLowerCase() === 'true';

export const isFreeModel = (model: string) => model.trim().endsWith(':free');

/** Drops ":free" models unless they are allowed. May return an empty list. */
export function usableOpenRouterModels(models: string[], allowFree: boolean = freeModelsAllowed()): string[] {
  return allowFree ? models : models.filter((m) => !isFreeModel(m));
}

/** OpenRouter (text only). Some models reject JSON mode (HTTP 400), so retry once without it. */
export const callOpenRouter: ProviderFn = async (input, opts) => {
  const started = Date.now();
  try {
    return await callOpenAICompatible(OPENROUTER_URL, input, opts, headers(), true);
  } catch (err) {
    if (err instanceof ProviderError && err.kind === 'bad_request' && err.status === 400) {
      // The retry shares this attempt's time budget
      const remaining = opts.timeoutMs - (Date.now() - started);
      if (remaining <= 0) throw new ProviderError('timeout', `Timed out after ${opts.timeoutMs} ms`);
      return callOpenAICompatible(OPENROUTER_URL, input, { ...opts, timeoutMs: remaining }, headers(), false);
    }
    throw err;
  }
};
