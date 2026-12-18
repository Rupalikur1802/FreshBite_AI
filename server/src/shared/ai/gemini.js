import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const TIMEOUT_MS = 30_000;

let client = null;
export const getClient = () => {
  if (!env.GEMINI_API_KEY) throw new AppError(502, 'AI_UNAVAILABLE', 'AI is not configured on the server');
  client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return client;
};

// Turn any Gemini/network failure into one of our API errors (docs/API.md §1.2).
export function toAiError(err) {
  if (err instanceof AppError) return err;
  if (err?.status === 429) return new AppError(429, 'RATE_LIMITED', 'The AI is busy right now. Please try again in a minute.');
  if (err?.name === 'AbortError' || err?.name === 'TimeoutError') {
    return new AppError(502, 'AI_UNAVAILABLE', 'The AI took too long to respond. Please try again.');
  }
  return new AppError(502, 'AI_UNAVAILABLE', 'The AI could not create recipes right now. Please try again.');
}

/**
 * Ask Gemini for JSON that follows `schema` (a Gemini responseSchema) and return it parsed.
 * Throws AppError (429 RATE_LIMITED / 502 AI_UNAVAILABLE) on any failure.
 */
export async function generateJson({ system, prompt, schema, temperature = 0.4 }) {
  try {
    const res = await getClient().models.generateContent({
      model: env.GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction: system,
        responseMimeType: 'application/json',
        responseSchema: schema,
        temperature,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      },
    });
    return JSON.parse(res.text);
  } catch (err) {
    if (!env.isTest && !(err instanceof AppError)) console.error('Gemini error:', err?.status ?? '', err?.message);
    throw toAiError(err);
  }
}
