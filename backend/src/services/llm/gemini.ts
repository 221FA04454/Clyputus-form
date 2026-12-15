import {
  fetchWithTimeout,
  parseModelJson,
  ProviderError,
  readJsonResponse,
  SYSTEM_PROMPT,
  USER_PROMPT_PDF,
  type ProviderFn,
} from './common.js';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

/** Gemini: sends the PDF itself as inline base64 (works for scanned PDFs too). */
export const callGemini: ProviderFn = async (input, opts) => {
  const url = `${GEMINI_BASE}/${encodeURIComponent(opts.model)}:generateContent`;
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'application/pdf', data: input.pdfBuffer.toString('base64') } },
          { text: USER_PROMPT_PDF },
        ],
      },
    ],
    generationConfig: { responseMimeType: 'application/json', temperature: 0 },
  };

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.apiKey },
      body: JSON.stringify(body),
    },
    opts.timeoutMs
  );
  const json = (await readJsonResponse(res)) as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };

  if (json.promptFeedback?.blockReason) {
    throw new ProviderError('bad_request', `Gemini blocked the request: ${json.promptFeedback.blockReason}`);
  }
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
  return parseModelJson(text);
};
