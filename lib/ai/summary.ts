import { checkOutput } from './guardrails';
import { llm, llmMode, type LlmMode } from './llm';
import { hashInput, SummaryInput, SummaryOutput, SYSTEM_PROMPT, userPrompt } from './input';
import { templateSummary } from './template';

export interface SummaryResult extends SummaryOutput {
  source: 'cache' | 'llm' | 'template';
  state: 'draft' | 'approved' | 'template';
  inputHash: string;
}

/** Storage and logging the orchestrator needs. The route supplies Supabase-backed versions. */
export interface SummaryDeps {
  mode?: LlmMode;
  findCached(inputHash: string): Promise<(SummaryOutput & { state: 'draft' | 'approved' }) | null>;
  save(inputHash: string, model: string, out: SummaryOutput): Promise<void>;
  logCall(c: { model: string; latencyMs: number; inputHash: string; ok: boolean; fallbackUsed: boolean }): Promise<void>;
  call?: typeof llm;
  force?: boolean;
}

/**
 * cache: saved row or template, never the network.
 * off: always the template.
 * live: saved row unless `force`, else call the model, guard, save as draft. Any failure falls back to the template.
 */
export async function summarize(input: SummaryInput, deps: SummaryDeps): Promise<SummaryResult> {
  const mode = deps.mode ?? llmMode();
  const inputHash = hashInput(input);
  const fallback = (): SummaryResult => ({ ...templateSummary(input), source: 'template', state: 'template', inputHash });
  if (mode === 'off') return fallback();

  if (!(mode === 'live' && deps.force)) {
    const hit = await deps.findCached(inputHash);
    if (hit) return { observed: hit.observed, why_it_matches: hit.why_it_matches, next_step: hit.next_step, source: 'cache', state: hit.state, inputHash };
  }
  if (mode === 'cache') return fallback();

  const started = Date.now();
  let model = process.env.AI_MODEL ?? 'unset';
  try {
    const res = await (deps.call ?? llm)({ system: SYSTEM_PROMPT, user: userPrompt(input), schema: SummaryOutput, timeoutMs: 8000 });
    model = res.model;
    if (!checkOutput(res.data, input).ok) throw new Error('guardrail');
    await deps.save(inputHash, model, res.data);
    await deps.logCall({ model, latencyMs: Date.now() - started, inputHash, ok: true, fallbackUsed: false });
    return { ...res.data, source: 'llm', state: 'draft', inputHash };
  } catch {
    await deps.logCall({ model, latencyMs: Date.now() - started, inputHash, ok: false, fallbackUsed: true }).catch(() => {});
    return fallback();
  }
}
