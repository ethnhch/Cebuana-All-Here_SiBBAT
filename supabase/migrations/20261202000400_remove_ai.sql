-- Remove unused AI/LLM tables and policies (case summaries are deterministic in TypeScript).
drop table if exists public.ai_summaries, public.ai_calls cascade;
