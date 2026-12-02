---
inclusion: always
---

# structure.md
app/(auth)  app/(staff)/network|queue|counter|dashboard|results  app/api/detect|cases
lib/detect  (pure functions: normalize, cluster, rules, score, summary)  lib/supabase
supabase/migrations  supabase/seed  tests/  docs/PRD.md
Detection logic stays in lib/detect as pure, unit-tested functions. No logic in components.
