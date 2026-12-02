---
inclusion: always
---

# tech.md
Next.js (App Router), React, TypeScript strict, Tailwind, shadcn/ui, Supabase
(Postgres, Auth, RLS, Realtime), Zod, Vitest, Serwist for PWA, Recharts,
react-force-graph-2d. No LLM in this build: case summaries are predefined text
from lib/detect/summary.ts.
No secrets in NEXT_PUBLIC_ vars. Every table has RLS. Roles: teller, investigator,
hq, admin. Tellers read nothing directly; they call the counter_check RPC only.
