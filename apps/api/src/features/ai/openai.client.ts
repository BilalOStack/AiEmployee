import OpenAI from 'openai';
import { env } from '../../config/env.js';
import { ExternalServiceError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';

let _client: OpenAI | null = null;

export function getOpenAI(): OpenAI {
  if (!env.OPENAI_API_KEY) {
    throw new ExternalServiceError('AI assistant', 'AI is not configured. Set OPENAI_API_KEY.');
  }
  _client ??= new OpenAI({ apiKey: env.OPENAI_API_KEY });
  return _client;
}

export async function completeJson<T>(system: string, user: string): Promise<T | null> {
  try {
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: env.OPENAI_MODEL,
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    });
    const content = response.choices[0]?.message?.content;
    return content ? (JSON.parse(content) as T) : null;
  } catch (err) {
    if (err instanceof ExternalServiceError) throw err;
    logger.error('OpenAI completeJson error', { error: String(err) });
    throw new ExternalServiceError('OpenAI', 'AI request failed. Please try again.');
  }
}

export async function completeText(
  system: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
): Promise<string> {
  try {
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: env.OPENAI_MODEL,
      temperature: 0.4,
      messages: [{ role: 'system', content: system }, ...messages],
    });
    return response.choices[0]?.message?.content ?? '';
  } catch (err) {
    if (err instanceof ExternalServiceError) throw err;
    logger.error('OpenAI completeText error', { error: String(err) });
    throw new ExternalServiceError('OpenAI', 'AI request failed. Please try again.');
  }
}
