import type { ApplicationFormValues } from '@/app/form-schema';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

/** Free hosts (Render, Railway, ...) can take a while to wake up, so allow a generous timeout. */
const EXTRACT_TIMEOUT_MS = 90_000;

/** Data returned by the backend: every form field except the user-uploaded images. */
export type ExtractedResume = Omit<ApplicationFormValues, 'headerLogo' | 'candidatePhoto' | 'panCard'>;

type ExtractResponse =
  | { success: true; data: ExtractedResume; provider: string }
  | { success: false; error: string; details?: { provider: string; reason: string; message: string }[] };

export type ExtractOptions = {
  /** Called once, before the single retry after a network error or timeout. */
  onRetry?: () => void;
};

/** The request never got an answer (network error or timeout): worth one retry. */
class NetworkError extends Error {}

/**
 * Pings the backend so a sleeping free-tier server starts waking up before the user uploads.
 * Errors are ignored.
 */
export function wakeBackend(): void {
  fetch(`${API_URL}/api/health`, { method: 'GET', cache: 'no-store' }).catch(() => undefined);
}

async function postExtract(file: File): Promise<{ data: ExtractedResume; provider: string }> {
  // A fresh FormData for every attempt
  const formData = new FormData();
  formData.append('file', file);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EXTRACT_TIMEOUT_MS);
  try {
    let res: Response;
    let body: ExtractResponse;
    try {
      res = await fetch(`${API_URL}/api/extract`, { method: 'POST', body: formData, signal: controller.signal });
    } catch {
      throw new NetworkError(
        controller.signal.aborted
          ? `The server did not respond within ${EXTRACT_TIMEOUT_MS / 1000} seconds.`
          : `Could not reach the server at ${API_URL}. Is the backend running?`
      );
    }

    try {
      body = (await res.json()) as ExtractResponse;
    } catch {
      if (controller.signal.aborted) {
        throw new NetworkError(`The server did not respond within ${EXTRACT_TIMEOUT_MS / 1000} seconds.`);
      }
      throw new Error(`Server returned an invalid response (HTTP ${res.status}).`);
    }

    if (!res.ok || !body.success) {
      const error = 'error' in body && body.error ? body.error : `HTTP ${res.status}`;
      if ('details' in body && body.details?.length) {
        console.error('AI provider failures:', body.details);
      }
      throw new Error(error);
    }
    return { data: body.data, provider: body.provider };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Uploads a PDF to the backend, which extracts the form fields with AI.
 * On a network error or timeout (e.g. a sleeping backend) it calls onRetry and retries once.
 */
export async function extractResume(
  file: File,
  options: ExtractOptions = {}
): Promise<{ data: ExtractedResume; provider: string }> {
  try {
    return await postExtract(file);
  } catch (error) {
    if (!(error instanceof NetworkError)) throw error;
    console.warn('Extraction request failed, retrying once:', error.message);
    options.onRetry?.();
    return postExtract(file);
  }
}
