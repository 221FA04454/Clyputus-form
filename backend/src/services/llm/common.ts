import { extractedFormSchema, FORM_JSON_TEMPLATE, type ExtractedForm } from '../../schema/formSchema.js';

export type ProviderName = 'groq' | 'gemini' | 'openrouter';

export const ALL_PROVIDERS: ProviderName[] = ['groq', 'gemini', 'openrouter'];

/** What each provider receives. Gemini gets the raw PDF; text providers get extracted text. */
export interface ExtractionInput {
  pdfBuffer: Buffer;
  text: string;
}

export interface ProviderCallOptions {
  apiKey: string;
  model: string;
  /** Time budget for this one attempt: min(LLM_TIMEOUT_MS, time left before LLM_TOTAL_TIMEOUT_MS). */
  timeoutMs: number;
}

export type ProviderFn = (input: ExtractionInput, opts: ProviderCallOptions) => Promise<ExtractedForm>;

/**
 * Failure kinds.
 *  - key-scoped (try the provider's next key): missing_key, auth, rate_limit
 *  - provider-scoped (move to the next provider): server, network, timeout, invalid_json, bad_request, skipped
 */
export type FailureKind =
  | 'missing_key'
  | 'auth'
  | 'rate_limit'
  | 'server'
  | 'network'
  | 'timeout'
  | 'invalid_json'
  | 'bad_request'
  | 'skipped';

export class ProviderError extends Error {
  constructor(
    public kind: FailureKind,
    message: string,
    public status?: number
  ) {
    super(message);
    this.name = 'ProviderError';
  }

  get keyScoped(): boolean {
    return this.kind === 'auth' || this.kind === 'rate_limit' || this.kind === 'missing_key';
  }
}

export const SYSTEM_PROMPT = `You are an expert at parsing resumes and screening documents and extracting structured information.
Extract the candidate's information and return ONLY a single JSON object (no markdown, no code fences, no commentary)
with EXACTLY this shape and these keys:

${JSON.stringify(FORM_JSON_TEMPLATE, null, 2)}

Rules:
- Every value is a string, except "educationHistory" and "workExperience", which are arrays of objects.
- Do your best to fill in all fields. If a field is not present in the document, use an empty string "".
- Pay close attention to work experience (one entry per project/role, most recent first), education history and skills.
- For "responsibility" inside each "workExperience" item, combine all responsibility points into a single string.
  Each responsibility starts with a "•" character and they are separated by a newline character.
- Do not invent data that is not in the document.`;

export const USER_PROMPT_PDF = 'Extract the information from the attached resume PDF and return the JSON object.';

export const userPromptForText = (text: string) =>
  `Extract the information from the following resume text and return the JSON object.\n\nResume:\n"""\n${text}\n"""`;

/** Maps an HTTP status to a failure kind. */
export function errorFromStatus(status: number, body: string): ProviderError {
  const snippet = body.replace(/\s+/g, ' ').slice(0, 300);
  if (status === 401 || status === 403) return new ProviderError('auth', `HTTP ${status} (invalid or expired key): ${snippet}`, status);
  if (status === 429) return new ProviderError('rate_limit', `HTTP 429 (rate limit / quota): ${snippet}`, status);
  if (status >= 500) return new ProviderError('server', `HTTP ${status} (server error): ${snippet}`, status);
  // Gemini reports invalid keys as 400 API_KEY_INVALID
  if (status === 400 && /API_KEY_INVALID|API key not valid|api key expired/i.test(body)) {
    return new ProviderError('auth', `HTTP 400 (invalid or expired key): ${snippet}`, status);
  }
  return new ProviderError('bad_request', `HTTP ${status}: ${snippet}`, status);
}

/** fetch with an AbortController timeout; converts network/timeout failures into ProviderErrors. */
export async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (controller.signal.aborted) throw new ProviderError('timeout', `Timed out after ${timeoutMs} ms`);
    throw new ProviderError('network', `Network error: ${(err as Error).message}`);
  } finally {
    clearTimeout(timer);
  }
}

/** Reads the body (still under the caller's timeout budget) and throws on non-2xx. */
export async function readJsonResponse(res: Response): Promise<unknown> {
  const body = await res.text();
  if (!res.ok) throw errorFromStatus(res.status, body);
  try {
    return JSON.parse(body);
  } catch {
    throw new ProviderError('server', 'Provider returned a non-JSON HTTP body');
  }
}

/** Strips ``` fences, parses JSON, validates with zod. Missing fields become ''. */
export function parseModelJson(raw: string | undefined | null): ExtractedForm {
  if (!raw || !raw.trim()) throw new ProviderError('invalid_json', 'Model returned an empty response');
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  // Tolerate leading/trailing prose around the object
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first > 0 || (last !== -1 && last < text.length - 1)) text = text.slice(first, last + 1);

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new ProviderError('invalid_json', `Model returned unparseable JSON: ${(err as Error).message}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ProviderError('invalid_json', 'Model JSON is not an object');
  }
  const parsed = extractedFormSchema.safeParse(data);
  if (!parsed.success) throw new ProviderError('invalid_json', `Model JSON failed validation: ${parsed.error.message.slice(0, 300)}`);
  return parsed.data;
}

/** Shared implementation for OpenAI-compatible chat APIs (Groq, OpenRouter). */
export async function callOpenAICompatible(
  url: string,
  input: ExtractionInput,
  opts: ProviderCallOptions,
  extraHeaders: Record<string, string> = {},
  jsonMode = true
): Promise<ExtractedForm> {
  const body: Record<string, unknown> = {
    model: opts.model,
    temperature: 0,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userPromptForText(input.text) },
    ],
  };
  if (jsonMode) body.response_format = { type: 'json_object' };

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${opts.apiKey}`, ...extraHeaders },
      body: JSON.stringify(body),
    },
    opts.timeoutMs
  );
  const json = (await readJsonResponse(res)) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string; code?: number };
  };
  // OpenRouter sometimes returns 200 with an error object
  if (json.error) {
    const code = Number(json.error.code) || 500;
    throw errorFromStatus(code, json.error.message ?? 'unknown error');
  }
  return parseModelJson(json.choices?.[0]?.message?.content);
}
