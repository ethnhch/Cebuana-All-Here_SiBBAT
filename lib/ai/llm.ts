import type { z } from 'zod';

/**
 * The only place that talks to an LLM provider (Google Gemini, free tier).
 * Server-only: reads GEMINI_API_KEY. Callers get validated, typed output or an LlmError.
 */
export class LlmError extends Error {}

export type LlmMode = 'live' | 'cache' | 'off';
export const llmMode = (): LlmMode => {
  const m = process.env.LLM_MODE;
  return m === 'live' || m === 'off' ? m : 'cache';
};

interface LlmArgs<T> {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  timeoutMs?: number;
  /** Injected in tests. */
  fetchImpl?: typeof fetch;
}

const endpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

async function callOnce(args: LlmArgs<unknown>, model: string, key: string): Promise<unknown> {
  const res = await (args.fetchImpl ?? fetch)(endpoint(model), {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: args.system }] },
      contents: [{ role: 'user', parts: [{ text: args.user }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    }),
    signal: AbortSignal.timeout(args.timeoutMs ?? 8000),
  });
  if (!res.ok) throw new LlmError(`LLM request failed with status ${res.status}`);
  const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = body.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new LlmError('LLM returned no text');
  return JSON.parse(text);
}

/** Calls the model, validates the JSON against `schema`, retries once on bad output. */
export async function llm<T>(args: LlmArgs<T>): Promise<{ data: T; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.AI_MODEL;
  if (!key) throw new LlmError('GEMINI_API_KEY is not set');
  if (!model) throw new LlmError('AI_MODEL is not set');
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const parsed = args.schema.safeParse(await callOnce(args, model, key));
      if (parsed.success) return { data: parsed.data, model };
      last = parsed.error;
    } catch (e) {
      last = e;
      if (e instanceof LlmError) break; // network or HTTP failure: do not retry
    }
  }
  throw new LlmError(`LLM output unusable: ${last instanceof Error ? last.message : 'invalid'}`);
}
