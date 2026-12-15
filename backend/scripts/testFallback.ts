/**
 * Proves the Groq -> Gemini -> OpenRouter fallback chain.
 *
 *   npm run test:fallback        # offline: mocks the provider HTTP APIs, no keys needed
 *   npm run test:fallback:live   # real APIs, using the keys in backend/.env
 *
 * Live mode replaces keys with deliberately invalid ones to force the fallback:
 *   A) invalid Groq key                 -> must succeed via Gemini
 *   B) invalid Groq + invalid Gemini    -> must succeed via OpenRouter
 * A scenario is SKIPPED if the real key it needs is not configured.
 */
import 'dotenv/config';
import { extractPdfText } from '../src/services/pdfText.js';
import {
  AllProvidersFailedError,
  configuredProviders,
  extractWithFallback,
  loadLlmConfig,
  TotalTimeoutError,
  type LlmConfig,
  type ProviderName,
} from '../src/services/llm/index.js';

// ---------------------------------------------------------------- sample PDF
function makePdf(lines: string[]): Buffer {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const stream = ['BT', '/F1 11 Tf', '14 TL', '50 780 Td', ...lines.map((l) => `(${esc(l)}) '`), 'ET'].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

const SAMPLE_PDF = makePdf([
  'Jane Doe - Senior Java Developer',
  'Email: jane.doe@example.com   Mobile: +91 9876543210   Location: Bangalore',
  'PAN: ABCDE1234F',
  'Summary: 7 years of experience building Java / Spring Boot microservices on AWS.',
  'Experience:',
  'Acme Technologies, Senior Developer, Jan 2020 - Present, Project: Payments Platform',
  '- Designed REST APIs with Spring Boot',
  '- Migrated services to Kubernetes',
  'Education: B.E. Computer Science, VTU, 2017, 78%',
]);

// ---------------------------------------------------------------- helpers
let failures = 0;
const results: string[] = [];
function check(name: string, ok: boolean, detail = '') {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
}

const quiet = (prefix: string) => (m: string) => console.log(`   ${prefix} ${m}`);

interface CfgOptions {
  timeoutMs?: number;
  totalTimeoutMs?: number;
  /** Mock tests allow free models unless a scenario says otherwise. */
  allowFreeModels?: boolean;
  openrouterModels?: string[];
}

function cfg(keys: Partial<Record<ProviderName, string[]>>, o: CfgOptions = {}): LlmConfig {
  const base = loadLlmConfig({});
  return {
    order: ['groq', 'gemini', 'openrouter'],
    timeoutMs: o.timeoutMs ?? 25_000,
    totalTimeoutMs: o.totalTimeoutMs ?? 60_000,
    allowFreeModels: o.allowFreeModels ?? true,
    providers: {
      groq: { ...base.providers.groq, keys: keys.groq ?? [] },
      gemini: { ...base.providers.gemini, keys: keys.gemini ?? [] },
      openrouter: { models: o.openrouterModels ?? base.providers.openrouter.models, keys: keys.openrouter ?? [] },
    },
  };
}

// ---------------------------------------------------------------- mock mode
const GOOD_JSON = JSON.stringify({
  personalInformation: { name: 'Jane Doe', panNumber: 'ABCDE1234F' },
  contact: { email: 'jane.doe@example.com', mobile: '+91 9876543210' },
  workExperience: [{ organization: 'Acme', responsibility: '• Designed REST APIs\n• Migrated to Kubernetes' }],
});

type Behaviour = 'ok' | 'fenced' | 'invalid' | 'garbage' | 'rate' | 'server' | 'hang';

function installMockFetch(behaviour: (provider: ProviderName, key: string, model: string) => Behaviour) {
  const calls: string[] = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const provider: ProviderName = u.includes('groq.com') ? 'groq' : u.includes('openrouter.ai') ? 'openrouter' : 'gemini';
    const key = provider === 'gemini' ? headers['x-goog-api-key'] : headers.Authorization?.replace('Bearer ', '');
    const model =
      provider === 'gemini'
        ? decodeURIComponent(u.split('/models/')[1].split(':')[0])
        : (JSON.parse(String(init?.body)) as { model: string }).model;
    calls.push(`${provider}:${key}${provider === 'gemini' ? `/${model}` : ''}`);
    const b = behaviour(provider, key, model);

    const reply = (content: string) =>
      provider === 'gemini'
        ? new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: content }] } }] }), { status: 200 })
        : new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });

    switch (b) {
      case 'ok': return reply(GOOD_JSON);
      case 'fenced': return reply('Here you go:\n```json\n' + GOOD_JSON + '\n```');
      case 'garbage': return reply('Sorry, I cannot help with that.');
      case 'rate': return new Response('{"error":{"message":"Rate limit reached"}}', { status: 429 });
      case 'server': return new Response('upstream error', { status: 503 });
      case 'invalid':
        return provider === 'gemini'
          ? new Response(`{"error":{"code":400,"message":"API key not valid (${key})","status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}`, { status: 400 })
          : new Response(`{"error":{"message":"Invalid API Key ${key}"}}`, { status: 401 });
      case 'hang':
        return new Promise<Response>((_res, rej) => {
          init?.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')));
        });
    }
  }) as typeof fetch;
  return calls;
}

async function runMock() {
  console.log('== Mock mode (provider APIs simulated, no network) ==\n');
  const text = await extractPdfText(SAMPLE_PDF);
  check('pdf text extraction works', text.includes('Jane Doe') && text.length >= 100, `${text.length} chars`);
  const input = { pdfBuffer: SAMPLE_PDF, text };
  const isValid = (k: string) => k.startsWith('valid');

  const scenario = async (
    name: string,
    keys: Partial<Record<ProviderName, string[]>>,
    beh: (p: ProviderName, k: string, m: string) => Behaviour,
    expect: { provider?: ProviderName; keyIndex?: number; allFail?: boolean; notCalled?: ProviderName },
    opts: CfgOptions & { text?: string } = {}
  ) => {
    console.log(`-- ${name}`);
    const calls = installMockFetch(beh);
    try {
      const r = await extractWithFallback({ ...input, text: opts.text ?? text }, cfg(keys, opts), quiet('|'));
      const ok =
        !expect.allFail &&
        r.provider === expect.provider &&
        (expect.keyIndex === undefined || r.keyIndex === expect.keyIndex) &&
        r.data.personalInformation.name === 'Jane Doe' &&
        r.data.workExperience[0]?.responsibility.length === 2 &&
        r.data.identification.passportNumber === ''; // missing field -> ''
      check(name, ok, `-> ${r.provider} key #${r.keyIndex} ${r.model}; calls: ${calls.join(', ')}`);
    } catch (err) {
      if (expect.allFail && err instanceof AllProvidersFailedError) {
        const leaked = /invalid-(groq|gemini|or)-key/.test(err.message);
        const untouched = !expect.notCalled || !calls.some((c) => c.startsWith(`${expect.notCalled}:`));
        check(name, !leaked && untouched, `all failed, keys redacted=${!leaked}${expect.notCalled ? `, ${expect.notCalled} never called=${untouched}` : ''}`);
        console.log(`   | ${err.message}`);
      } else {
        check(name, false, `threw ${(err as Error).message}`);
      }
    }
  };

  const keys = { groq: ['invalid-groq-key'], gemini: ['valid-gemini'], openrouter: ['valid-or'] };
  const byKey = (p: ProviderName, k: string): Behaviour => (isValid(k) ? 'ok' : 'invalid');

  await scenario('Groq valid -> Groq', { ...keys, groq: ['valid-groq'] }, byKey, { provider: 'groq' });
  await scenario('Groq invalid key (401) -> Gemini', keys, byKey, { provider: 'gemini' });
  await scenario('Groq + Gemini invalid -> OpenRouter', { ...keys, gemini: ['invalid-gemini-key'] }, byKey, { provider: 'openrouter' });
  await scenario('Groq key #0 rate-limited (429) -> Groq key #1', { ...keys, groq: ['limited', 'valid-groq'] },
    (p, k) => (k === 'limited' ? 'rate' : byKey(p, k)), { provider: 'groq', keyIndex: 1 });
  await scenario('Groq 503 -> Gemini', { ...keys, groq: ['valid-groq'] }, (p, k) => (p === 'groq' ? 'server' : byKey(p, k)), { provider: 'gemini' });
  await scenario('Groq unparseable JSON -> Gemini', { ...keys, groq: ['valid-groq'] }, (p, k) => (p === 'groq' ? 'garbage' : byKey(p, k)), { provider: 'gemini' });
  await scenario('Groq ```json fenced output is accepted', { ...keys, groq: ['valid-groq'] }, (p) => (p === 'groq' ? 'fenced' : 'ok'), { provider: 'groq' });
  await scenario('Groq timeout -> Gemini', { ...keys, groq: ['valid-groq'] }, (p, k) => (p === 'groq' ? 'hang' : byKey(p, k)), { provider: 'gemini' }, { timeoutMs: 300 });
  await scenario('Gemini primary model overloaded (503) -> Gemini backup model', { gemini: ['valid-gemini'] },
    (p, k, m) => (m === 'gemini-2.5-flash' ? 'server' : byKey(p, k)), { provider: 'gemini' });
  await scenario('Gemini key #0 invalid -> Gemini key #1', { gemini: ['invalid-gemini-key', 'valid-gemini'] }, byKey,
    { provider: 'gemini', keyIndex: 1 });
  await scenario('Groq key missing -> Gemini', { gemini: ['valid-gemini'] }, byKey, { provider: 'gemini' });
  await scenario('Scanned PDF (no text) skips Groq/OpenRouter -> Gemini', { ...keys, groq: ['valid-groq'] }, byKey, { provider: 'gemini' }, { text: '' });
  await scenario('Everything invalid -> "All AI providers failed"',
    { groq: ['invalid-groq-key'], gemini: ['invalid-gemini-key'], openrouter: ['invalid-or-key'] }, byKey, { allFail: true });

  // ---- ALLOW_FREE_MODELS
  const orOnly = { groq: ['invalid-groq-key'], gemini: ['invalid-gemini-key'], openrouter: ['valid-or'] };
  await scenario('Free models disabled + only :free OpenRouter models -> OpenRouter skipped like a missing key',
    orOnly, byKey, { allFail: true, notCalled: 'openrouter' }, { allowFreeModels: false });
  await scenario('Free models disabled -> :free dropped, paid OpenRouter model still used',
    orOnly, (p, k, m) => (p === 'openrouter' && m.endsWith(':free') ? 'server' : byKey(p, k)), { provider: 'openrouter' },
    { allowFreeModels: false, openrouterModels: ['some/model:free', 'some/paid-model'] });
  const freeOff = cfg({ openrouter: ['valid-or'] }, { allowFreeModels: false });
  const freeOn = cfg({ openrouter: ['valid-or'] }, { allowFreeModels: true });
  check('Health list hides OpenRouter when only :free models and free models are disabled',
    !configuredProviders(freeOff).includes('openrouter') && configuredProviders(freeOn).includes('openrouter'));
  check('ALLOW_FREE_MODELS defaults to false', loadLlmConfig({}).allowFreeModels === false &&
    loadLlmConfig({ ALLOW_FREE_MODELS: 'true' }).allowFreeModels === true);

  // ---- LLM_TOTAL_TIMEOUT_MS
  {
    const name = 'Total time limit stops the chain even though keys/models/providers remain';
    console.log(`-- ${name}`);
    // Groq: 2 keys x 2 models, all hang. Gemini + OpenRouter are valid but must never be reached.
    const calls = installMockFetch((p, k) => (p === 'groq' ? 'hang' : byKey(p, k)));
    const started = Date.now();
    try {
      const r = await extractWithFallback(input,
        cfg({ groq: ['valid-groq', 'valid-groq-2'], gemini: ['valid-gemini'], openrouter: ['valid-or'] }, { timeoutMs: 300, totalTimeoutMs: 500 }),
        quiet('|'));
      check(name, false, `unexpectedly succeeded via ${r.provider}`);
    } catch (err) {
      const elapsed = Date.now() - started;
      const ok = err instanceof TotalTimeoutError && calls.length === 2 && calls.every((c) => c.startsWith('groq:')) && elapsed < 1000;
      check(name, ok, `${(err as Error).name} after ${elapsed} ms; ${calls.length} attempt(s): ${calls.join(', ')}`);
    }
  }
  check('LLM_TOTAL_TIMEOUT_MS defaults to 60000', loadLlmConfig({}).totalTimeoutMs === 60_000 &&
    loadLlmConfig({ LLM_TOTAL_TIMEOUT_MS: '1234' }).totalTimeoutMs === 1234);
}

// ---------------------------------------------------------------- live mode
async function runLive() {
  console.log('== Live mode (real provider APIs) ==\n');
  const real = loadLlmConfig();
  const text = await extractPdfText(SAMPLE_PDF);
  const input = { pdfBuffer: SAMPLE_PDF, text };
  const BAD = 'invalid-test-key-000000';

  const live = async (name: string, config: LlmConfig, expected: ProviderName, needs: ProviderName) => {
    console.log(`-- ${name}`);
    if (real.providers[needs].keys.length === 0) {
      results.push(`SKIP  ${name}  (no ${needs.toUpperCase()} key configured in backend/.env)`);
      return;
    }
    try {
      const r = await extractWithFallback(input, config, quiet('|'));
      check(name, r.provider === expected, `-> ${r.provider}, name="${r.data.personalInformation.name || r.data.identification.name}"`);
    } catch (err) {
      check(name, false, (err as Error).message);
    }
  };

  const base = { ...real, order: ['groq', 'gemini', 'openrouter'] as ProviderName[] };
  await live('Invalid Groq key -> Gemini', {
    ...base,
    providers: { ...real.providers, groq: { ...real.providers.groq, keys: [BAD] }, openrouter: { ...real.providers.openrouter, keys: [] } },
  }, 'gemini', 'gemini');
  await live('Invalid Groq + invalid Gemini -> OpenRouter', {
    ...base,
    providers: { ...real.providers, groq: { ...real.providers.groq, keys: [BAD] }, gemini: { ...real.providers.gemini, keys: [BAD] } },
  }, 'openrouter', 'openrouter');
}

// ---------------------------------------------------------------- main
const liveMode = process.argv.includes('--live');
await (liveMode ? runLive() : runMock());
console.log('\n== Results ==');
results.forEach((r) => console.log(r));
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
