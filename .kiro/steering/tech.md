---
inclusion: always
---

# tech.md
Next.js (App Router), React, TypeScript strict, Tailwind, shadcn/ui, Supabase
(Postgres, Auth, RLS, Realtime), Zod, Vitest, Serwist for PWA, Recharts,
react-force-graph-2d. LLM calls server-side only through lib/ai/llm.ts.
No secrets in NEXT_PUBLIC_ vars. Every table has RLS. Roles: teller, investigator,
hq, admin. Tellers read nothing directly; they call the counter_check RPC only.
