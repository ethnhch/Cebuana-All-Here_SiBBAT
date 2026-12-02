import { describe, expect, it, vi } from 'vitest';
import { checkOutput } from '@/lib/ai/guardrails';
import { buildSummaryInput, hashInput, SummaryInput } from '@/lib/ai/input';
import { LlmError, llm } from '@/lib/ai/llm';
import { summarize, type SummaryDeps } from '@/lib/ai/summary';
import { templateSummary } from '@/lib/ai/template';
import { SummaryOutput } from '@/lib/ai/input';

const cluster = {
  tier: 'Review', score: 75,
  stats: { senders: 9, branches: 3, txns: 9, windowHours: 36, totalAmount: 90000, branchIds: ['b1'], lastActivity: 'x' },
  hits: [
    { rule: 'R1', points: 35, reason: '9 distinct senders in 7 days, 8 of them one-time' },
    { rule: 'R2', points: 25, reason: 'Claimed at 3 branches within 48 hours' },
  ],
};
const input = buildSummaryInput(cluster, 1);
const good = { observed: 'Score 75 (Review) with 9 senders.', why_it_matches: 'Claims at 3 branches within 48 hours.', next_step: 'Verify the ID a second way.' };

const deps = (over: Partial<SummaryDeps> = {}): SummaryDeps => ({
  mode: 'live',
  findCached: async () => null,
  save: vi.fn(async () => {}),
  logCall: vi.fn(async () => {}),
  ...over,
});

describe('summary input', () => {
  it('drops fields outside the allow-list', () => {
    expect(JSON.stringify(input)).not.toContain('branchIds');
    expect(Object.keys(input.stats).sort()).toEqual(['branches', 'senders', 'txns', 'windowHours']);
  });
  it('rejects extra fields', () => {
    expect(SummaryInput.safeParse({ ...input, receiverToken: 'abc' }).success).toBe(false);
    expect(SummaryInput.safeParse({ ...input, stats: { ...input.stats, name: 'x' } }).success).toBe(false);
  });
  it('hashes the same input the same way', () => {
    expect(hashInput(input)).toBe(hashInput(buildSummaryInput(cluster, 1)));
    expect(hashInput(input)).not.toBe(hashInput(buildSummaryInput(cluster, 2)));
  });
});

describe('guardrails', () => {
  it('accepts output that only uses input facts', () => expect(checkOutput(good, input).ok).toBe(true));
  it('rejects accusation words', () =>
    expect(checkOutput({ ...good, observed: 'This receiver is a fraudster.' }, input).ok).toBe(false));
  it('rejects numbers not in the input', () =>
    expect(checkOutput({ ...good, observed: 'Moved 12 senders and 500 pesos.' }, input).ok).toBe(false));
  it('rejects token or ID patterns', () => {
    expect(checkOutput({ ...good, observed: 'Receiver a3f9c2d41b7e8a09f1c2.' }, input).ok).toBe(false);
    expect(checkOutput({ ...good, observed: 'ID 1234567890 seen.' }, input).ok).toBe(false);
  });
});

describe('template fallback', () => {
  it('contains the score, tier and every reason', () => {
    const t = templateSummary(input);
    expect(SummaryOutput.safeParse(t).success).toBe(true);
    expect(t.observed).toContain('75 (Review)');
    expect(t.observed).toContain('9 distinct senders');
    expect(checkOutput(t, input).ok).toBe(true);
  });
});

describe('summarize', () => {
  it('cache mode never calls the model and falls back to the template on a miss', async () => {
    const call = vi.fn();
    const r = await summarize(input, deps({ mode: 'cache', call: call as never }));
    expect(call).not.toHaveBeenCalled();
    expect(r.source).toBe('template');
  });
  it('cache mode returns a saved summary', async () => {
    const r = await summarize(input, deps({ mode: 'cache', findCached: async () => ({ ...good, state: 'approved' }) }));
    expect(r).toMatchObject({ source: 'cache', state: 'approved', observed: good.observed });
  });
  it('off mode always uses the template', async () => {
    const call = vi.fn();
    const r = await summarize(input, deps({ mode: 'off', call: call as never, findCached: async () => ({ ...good, state: 'draft' }) }));
    expect(call).not.toHaveBeenCalled();
    expect(r.source).toBe('template');
  });
  it('live mode saves a valid model answer as a draft and logs it', async () => {
    const d = deps({ call: (async () => ({ data: good, model: 'm' })) as never });
    const r = await summarize(input, d);
    expect(r).toMatchObject({ source: 'llm', state: 'draft' });
    expect(d.save).toHaveBeenCalledOnce();
    expect(d.logCall).toHaveBeenCalledWith(expect.objectContaining({ ok: true, fallbackUsed: false }));
  });
  it('live mode falls back when the API fails', async () => {
    const d = deps({ call: (async () => { throw new LlmError('down'); }) as never });
    const r = await summarize(input, d);
    expect(r.source).toBe('template');
    expect(d.save).not.toHaveBeenCalled();
    expect(d.logCall).toHaveBeenCalledWith(expect.objectContaining({ ok: false, fallbackUsed: true }));
  });
  it('live mode falls back when a guardrail fails', async () => {
    const bad = { ...good, observed: 'A criminal ring of 40 senders.' };
    const d = deps({ call: (async () => ({ data: bad, model: 'm' })) as never });
    expect((await summarize(input, d)).source).toBe('template');
    expect(d.save).not.toHaveBeenCalled();
  });
  it('regenerate skips the cache in live mode', async () => {
    const call = vi.fn(async () => ({ data: good, model: 'm' }));
    const r = await summarize(input, deps({ force: true, call: call as never, findCached: async () => ({ ...good, state: 'approved' }) }));
    expect(call).toHaveBeenCalledOnce();
    expect(r.source).toBe('llm');
  });
});

describe('llm wrapper', () => {
  const reply = (text: string) =>
    ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) }) as Response;
  const run = (f: typeof fetch) => llm({ system: 's', user: 'u', schema: SummaryOutput, fetchImpl: f });
  it('retries once on invalid output, then succeeds', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'k'); vi.stubEnv('AI_MODEL', 'm');
    const f = vi.fn().mockResolvedValueOnce(reply('{"x":1}')).mockResolvedValueOnce(reply(JSON.stringify(good)));
    expect((await run(f as never)).data).toEqual(good);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('does not retry an HTTP failure', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'k'); vi.stubEnv('AI_MODEL', 'm');
    const f = vi.fn().mockResolvedValue({ ok: false, status: 429 });
    await expect(run(f as never)).rejects.toThrow(LlmError);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('throws without a key', async () => {
    vi.stubEnv('GEMINI_API_KEY', ''); vi.stubEnv('AI_MODEL', 'm');
    await expect(run(vi.fn() as never)).rejects.toThrow('GEMINI_API_KEY');
  });
});
