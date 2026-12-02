-- Explicit table grants. Row level security still decides which rows each role sees.
-- anon gets nothing: every screen requires sign-in.

grant usage on schema public to authenticated, service_role;

grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

grant select on
  public.branches, public.profiles, public.transactions, public.ground_truth,
  public.clusters, public.rule_hits, public.counter_actions, public.case_reviews,
  public.ai_summaries, public.ai_calls, public.config, public.audit_log
  to authenticated;

grant update (observed, why_it_matches, next_step, state) on public.ai_summaries to authenticated;
grant insert, update, delete on public.config to authenticated;
