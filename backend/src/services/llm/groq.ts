import { callOpenAICompatible, type ProviderFn } from './common.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

/** Groq (text only): sends the extracted PDF text. */
export const callGroq: ProviderFn = (input, opts) => callOpenAICompatible(GROQ_URL, input, opts);
