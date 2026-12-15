import { PDFParse } from 'pdf-parse';

/** Extracts plain text from a PDF buffer. Returns '' for scanned/image-only PDFs. */
export async function extractPdfText(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const result = await parser.getText();
    return (result.text ?? '')
      .replace(/-- \d+ of \d+ --/g, '') // page separators added by pdf-parse
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}
