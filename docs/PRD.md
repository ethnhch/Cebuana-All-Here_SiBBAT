# Cebuana All-Here: Mule Ring Detector

Staff-facing dashboard PRD · Hackathon build · Draft v1 · Stack: Next.js, React, Supabase, installable PWA

## 1. Summary
A staff-facing web app that spots collector (mule) receivers from remittance claim patterns alone, with no prior fraud report. It shows each suspected ring as a network graph, scores it with plain-language reasons, warns the teller at the counter before money is released, and records the outcome so the next branch is smarter.

Three surfaces, one loop:
1. **Detect:** rules score receiver clusters from claim data and fill an investigator queue.
2. **Warn:** a mobile-first Counter Check tells the teller Low, Watch or Review with reasons and a suggested next step.
3. **Learn:** teller actions and investigator decisions feed back into the score and the HQ dashboard.

**Principles:** rules detect, AI explains. Output is always a lead, never a verdict. No automatic blocking. Every flag shows its reasons.

## 2. Problem and context
- Remittance fraud often looks legitimate at the counter: the sender is willing, the ID is valid, the claim is valid. One transaction rarely looks wrong.
- A collector receiving from many unrelated one-time senders across several branches in a short window is a pattern, not a transaction. It only shows up when claims are viewed as a network.
- Report-based learning is late: the system learns only after a victim complains.
- Naive detection (many senders to one receiver) flags ordinary families and small shops. A usable detector has to tell them apart.
- **[Assumption, verify with mentors]** Cebuana HQ likely already holds all claim data centrally. The gap we target is network-level analysis and a warning at the moment of claim, not raw visibility.

## 3. Goals and non-goals
**Goals (must demo)**
- Ingest synthetic claim data for 4 branches.
- Detect four planted patterns with deterministic, explainable rules.
- Score three decoy receivers as Low (the false-positive proof).
- Merge receivers that look unrelated but share victims into one cluster (ID-rotation defense).
- Interactive network graph with risk colors and a click-through case panel.
- Counter Check with teller actions (Cleared, Escalate, Hold) that update the queue live.
- Investigator decision form (status, fraud type, peso loss) feeding an HQ dashboard.
- AI-drafted investigator summaries generated from structured rule hits only.
- An honest results panel including one deliberate miss.

**Non-goals (slide only)**
- Real data or integration with Cebuana core systems.
- Auto-blocking or denying any claim.
- Forecasting, account risk profiles, daily digest, insider-fraud hotline records.
- ML models. Rules only.
- Filing AMLA or BSP reports. The tool exports a case summary for compliance staff.
- Production key management, full RA 10173 compliance review.

## 4. Users and roles
| Role | Needs | Sees | Cannot |
|---|---|---|---|
| Teller | A quick, discreet check at claim time | Counter Check only (tier, reasons, advice) | Browse cases or other branches' data |
| Supervisor (stretch) | Decide on escalated claims | Escalations from own branch | See other branches |
| Investigator | Ranked queue with reasons and evidence | Queue, graph, case panel, decision form | Edit rules or config |
| HQ / Compliance | Totals, trends, exports | Dashboard, case exports, audit log | Alter case evidence |
| Admin (demo) | Seed data, run detection, set thresholds | Everything | n/a |

Demo accounts for each role, created in Supabase Auth.

## 5. Core concepts
- **Receiver token:** a normalized, keyed-hash stand-in for a receiver ID. Same input always gives the same token.
- **Cluster:** one or more receiver tokens judged to be the same operation (merged by shared one-time senders).
- **Rule hit:** one fired rule with points and a human-readable reason string.
- **Score and tier:** sum of points capped at 100. Low under 30, Watch 30 to 59, Review 60 and above.
- **Lead, not verdict:** a tier is advice to a human. Staff decide.

## 6. End-to-end flow
1. Claim data lands in Supabase (seed script in the demo).
2. Admin or scheduled job runs detection: normalize, tokenize, cluster, apply rules, score. Results are written to clusters and rule_hits.
3. The investigator queue shows Watch and Review clusters, sorted by score.
4. At a branch, the teller enters the receiver ID in Counter Check. The server tokenizes it and returns tier, top reasons and advice.
5. The teller does a neutral second check and taps Cleared, Escalate or Hold. The action is stored and the cluster is tagged. The queue updates live.
6. The investigator opens the case, reads reasons, teller notes and the AI summary, then sets status (Confirmed, Cleared, Monitor), fraud type and peso loss.
7. The decision changes what future Counter Checks show for linked receivers and updates HQ dashboard totals.
8. For confirmed cases, the investigator exports a summary for compliance.

## 7. Screens
| Screen | Audience | Layout |
|---|---|---|
| Login | All | Supabase Auth, role-based redirect |
| Network | Investigator, HQ | Force-directed graph. Senders small grey dots, receiver clusters large circles colored by tier, branches as squares, edges scaled by amount. Click a node to open the case drawer. Time filter for the last 7 or 30 days. |
| Queue | Investigator | Table sorted by score: tier, cluster ID, top reason, branches, last activity, teller-escalated badge. Filters by tier, status, branch. Updates live. |
| Case drawer | Investigator | Score breakdown by rule, reason strings, mini timeline of claims, branch list, teller actions, AI summary (labelled AI-drafted, advisory), decision form. |
| Counter Check | Teller (mobile-first) | One input. Large colored result card with tier, two reason lines, a suggested action in plain words, and three buttons: Cleared, Escalate, Hold. |
| HQ Dashboard | HQ | KPI cards (flagged clusters, confirmed cases, pesos held or lost, time to link, false-flag rate), loss by fraud type, trend by week, branch exposure normalized by claim volume. |
| Results | Judges, team | Planted patterns caught X of 4, decoys flagged 0 of 3, known miss shown as Not detected. Labelled as tests of the rules, not accuracy claims. |

## 8. Functional requirements
**FR-1 Synthetic data.** Seeded script (SEED=42) produces about 450 transactions over 30 days across 4 fictional branches (Makati, Quezon City, Cebu, Davao). Roughly 350 noise transactions with mixed repeat and one-time senders and mostly home-branch claims. Filipino-style names, fake ID tokens, no real data. Also writes a ground-truth label per row, used only by the Results screen and tests.

**FR-2 Planted patterns**
| ID | Pattern | Plant |
|---|---|---|
| P1 | Fan-in mule ring | One receiver, 9 unrelated one-time senders, 3 branches, claimed within 36 hours, each under 30 minutes after availability |
| P2 | Structuring | 2 sender-receiver pairs, 4 transfers each within 10 percent below a demo threshold inside 5 days |
| P4 | ID rotation collector | One person using 3 ID tokens, 4 claims each, drawing on 6 overlapping one-time senders |
| P5 | Rapid cash-out repeater | One receiver with 5 or more claims within minutes of availability across 2 branches |

**FR-3 Decoys (must score Low):** D1 family receiver (4 senders, shared surname, repeat sends, one branch, slow claims). D2 small shop (6 senders in 7 days, repeat customers, one branch). D3 remittance agent (15 senders in 7 days, mostly repeat, one branch).

**FR-4 Known miss:** M1 is a collector with fully fresh ID, fresh senders and a different claim rhythm. Expected result: not detected, and labelled that way.

**FR-5 Detection run.** Server-side TypeScript module, triggered by an admin Run detection button (and optionally a scheduled Supabase cron). Completes in under 5 seconds on sample data. Idempotent: rerunning replaces results.

**FR-6 Counter Check.** A Postgres function `counter_check(raw_id)` normalizes and tokenizes the input, looks up the cluster, and returns tier, up to two reasons, advice text and investigator status. Tellers get no direct table access. The raw value is never stored.

**FR-7 Teller actions.** Cleared, Escalate and Hold create a counter_actions row with an optional short note (chips plus a limited free-text field). Escalate and Hold tag the cluster and raise its score by a configured amount. Escalating a Low or unknown receiver creates a new human-flagged queue entry.

**FR-8 Investigator decision.** Status (Confirmed, Cleared, Monitor), fraud type from a fixed list, peso loss, free-text note. Confirmed marks the cluster so linked receivers show Review at the counter. Cleared lets the flag expire. All changes are audit-logged.

**FR-9 Realtime.** Queue and dashboard subscribe to Supabase Realtime on clusters and counter_actions so a teller escalation appears on the investigator screen within seconds.

**FR-10 AI summaries and assistance.** See section 14.

**FR-11 Export.** One-click case summary (Markdown or PDF) for compliance. The tool does not file reports.

## 9. Detection logic
Thresholds live in one config (a config table with a TypeScript default), so tuning never needs a code change.

| Rule | Logic | Points |
|---|---|---|
| R1 Fan-in diversity | At least 5 distinct senders to one cluster in 7 days AND one-time-sender ratio at least 0.6 | 35 |
| R2 Branch spread | Same cluster claimed at 3 or more branches within 48 hours | 25 |
| R3 Rapid cash-out | At least 3 claims within 30 minutes of availability | 15 |
| R4 Structuring | At least 3 transfers within 10 percent below the demo threshold from one sender-receiver pair or cluster in 5 days | 30 |
| R5 Cluster merge bonus | Cluster formed by merging two or more receiver tokens | 20 |

The structuring threshold is a demo variable, not a regulatory figure.

**Cluster merge (ID-rotation defense).** Build a sender-to-receiver graph. Merge two receiver tokens when they share 2 or more senders and those shared senders are one-time-ish (2 or fewer transactions total). That condition keeps legitimate families, whose repeat senders pay several relatives, from being merged. Implement with union-find in TypeScript. Rules R1 to R4 run on merged clusters.

**Every fired rule stores a reason string,** for example: 9 distinct senders in 7 days, 8 of them one-time. Staff never see an unexplained score.

**Cut:** fuzzy name-variant rule and name-based merge (stretch only).

## 10. Data model (Supabase Postgres)
| Table | Key columns |
|---|---|
| branches | id, name, city, lat, lng |
| transactions | id, ts, sender_token, receiver_token, receiver_name_hash (optional), origin, claim_branch_id, amount, minutes_to_claim, gt_label (test only) |
| clusters | id, receiver_tokens (array), score, tier, stats (jsonb), status, fraud_type, peso_loss, updated_at |
| rule_hits | id, cluster_id, rule, points, reason |
| counter_actions | id, cluster_id (nullable), branch_id, user_id, action, note, created_at |
| case_reviews | id, cluster_id, investigator_id, status, fraud_type, peso_loss, note, created_at |
| ai_summaries | id, cluster_id, input_hash, model, observed, why, next_step, state (draft or approved), created_at |
| ai_calls | id, kind, model, latency_ms, input_hash, ok, fallback_used, created_at |
| config | key, value (rule thresholds, weights, tier cutoffs) |
| audit_log | id, user_id, action, object, created_at |
| profiles | user_id, role, branch_id |

Personal data minimization: store tokens, not raw IDs or phone numbers. Names and contact details never enter the system in the demo.

## 11. Architecture and stack
- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind, shadcn/ui. Graph with react-force-graph-2d or Cytoscape.js. Charts with Recharts.
- **Backend:** Next.js route handlers and server actions for detection and AI. Supabase for Postgres, Auth, Row Level Security, Realtime and Storage.
- **Tokenization:** Postgres pgcrypto `hmac()` with the key in Supabase Vault (demo: a secret held server-side). Same normalizer for seed script and Counter Check.
- **AI:** server-only calls through a single `llm()` wrapper (section 14).
- **Hosting:** Vercel plus a Supabase project. HTTPS is required for the PWA service worker.
- **Testing:** Vitest for detection (planted caught, decoys Low) and AI guardrails.

```
seed script -> transactions -> /api/detect/run (normalize, cluster, rules, score)
   -> clusters + rule_hits -> Network / Queue / Dashboard (Realtime)
Teller -> Counter Check -> counter_check() RPC -> tier + reasons
Investigator -> case drawer -> /api/ai/summary -> ai_summaries -> decision
```

## 12. PWA requirements
- Web app manifest with name, icons (192 and 512 px, maskable), standalone display, theme color. Installable on branch tablets and phones.
- Service worker via Serwist: precache the app shell, cache static assets, offline fallback page.
- Offline behavior: app shell opens offline. Last-loaded queue is viewable read-only with a visible Stale banner. **Counter Check never answers from stale data in production;** offline it shows Connection needed, verify manually.
- Demo safety: a `DEMO_OFFLINE` flag serves the seeded results from static JSON so the demo survives bad venue Wi-Fi.
- Mobile-first Counter Check (large tap targets, one-handed). Desktop-first graph and queue.
- Lighthouse PWA and accessibility check before the demo.

## 13. Security, privacy and access
- **Row Level Security on every table.** Tellers have no select on clusters or transactions. They call only the counter_check RPC (security definer) which returns tier, reasons and advice, never other cases' details.
- Investigators read clusters and write case_reviews. HQ reads aggregates and exports. Only admin can change config.
- Role from profiles, enforced in RLS, not just hidden in the UI.
- Keys in server environment variables only. Nothing sensitive uses a `NEXT_PUBLIC_` prefix. The Supabase service-role key is used only in server routes.
- Audit log for decisions, config changes, exports and any reveal of real values (production path).
- Flags expire unless renewed. A dispute path through compliance is a slide.
- **[Verify]** What the teller may say to a customer and whether holding money is allowed. Confirm tipping-off rules with Cebuana compliance.
- RA 10173: demo uses synthetic data. Production needs a data protection officer review, in-house or no-retention AI hosting, and retention rules.

## 14. Integrating AI and LLMs
**What the AI does:** (a) writes a 3 to 4 sentence investigator summary from structured rule hits, (b) optionally structures teller notes, (c) stretch: matches a new scam story to a known scheme family. **What it does not do:** detect, score, accuse, or see names and IDs.

1. **Set the boundary in writing.** AI policy in the repo: input is aggregates and reason strings only, output is advisory, a human approves anything staff or tellers see.
2. **Install and configure.** Anthropic SDK and zod. `ANTHROPIC_API_KEY`, `AI_MODEL` and `LLM_MODE` (live, cache or off) in server env. Fast, low-cost model for summaries. Check current model names before the event.
3. **One wrapper.** `lib/ai/llm.ts` exposing `llm({ system, user, schema, timeoutMs })`. Every AI feature goes through it. Default timeout about 8 seconds.
4. **Minimized, validated input.** `buildSummaryInput(cluster)` copies only allow-listed fields and validates with a strict zod schema:
   ```ts
   const SummaryInput = z.object({
     tier: z.enum(['Low', 'Watch', 'Review']),
     score: z.number(),
     rules: z.array(z.object({ rule: z.string(), points: z.number(), reason: z.string() })),
     stats: z.object({ senders: z.number(), branches: z.number(), txns: z.number(), windowHours: z.number() }),
     tellerEscalations: z.number(),
   }).strict();
   ```
   No tokens, names, phone numbers or IDs ever enter this object.
5. **Prompt.** Advisory tone, never accuse, never state fraud as fact, use only the given facts, do not invent numbers, end with a suggested next step. JSON with `observed`, `why_it_matches`, `next_step`.
6. **Validate output.** Parse with zod. On failure retry once, then fall back.
7. **Guardrails before saving.** Reject accusation words (fraudster, criminal, guilty), numbers not in the input, or anything matching token or ID patterns. A failed check triggers the fallback.
8. **Template fallback.** "This receiver cluster scored {score} ({tier}). {reason strings}. Suggested next step: verify the ID a second way and refer to compliance." The demo never depends on the LLM being up.
9. **Route.** `app/api/ai/summary/route.ts`: check investigator role, load cluster server-side, build and validate input, compute input_hash, return cached row on match, otherwise call `llm()`, validate, guard, save as draft.
10. **Cache and pre-generate.** Summaries keyed by input hash. A seed step pre-generates summaries so the live demo makes no API calls (`LLM_MODE=cache`).
11. **Human approval.** Summaries start as draft. Investigator edits and approves. Anything shown outside the investigator view uses approved text or the template, never an unreviewed draft.
12. **UI.** AI-drafted, advisory badge, loading skeleton, Regenerate, Edit and Approve.
13. **Log every call** to ai_calls (kind, model, latency, input_hash, ok, fallback_used). No payload text. AI health line on the admin screen.
14. **Optional: structure teller notes.** Strip digit runs of 7+ and ID patterns before any model call. Investigator-visible only. Stretch.
15. **Stretch: scheme-family matching** with pgvector embeddings.
16. **Tests.** Summary input rejects extra fields, guardrails catch banned words and unknown numbers, fallback renders when the API fails, cached mode makes zero network calls.
17. **Production path.** Provider with DPA and no-retention terms, or self-hosted. DPO review.

Nothing predicts. Rules detect. The AI only writes and structures text.

## 15. Success metrics (seeded data)
| Metric | Meaning | Direction |
|---|---|---|
| Time to link | Hours from first sign of a scheme to a match at another branch | Down |
| Repeat-scheme rate | Share of schemes reaching a second branch after being flagged | Down |
| Pesos held or prevented | Value of claims held after a Counter Check match | Up |
| False-flag rate | Flags overturned on investigator review | Low and stable |
| Reporting delay | Time from escalation to investigator decision | Down |

## 16. Acceptance criteria
| # | Criterion |
|---|---|
| AC1 | Seed script produces identical data on every run |
| AC2 | Detection run finishes in under 5 seconds |
| AC3 | P1, P4 reach Review or Watch. P2 and P5 reach at least Watch |
| AC4 | D1, D2 and D3 all score Low |
| AC5 | M1 is not detected and is shown as such |
| AC6 | Every non-Low cluster shows at least one reason string |
| AC7 | Clicking a graph node opens the case drawer with breakdown and summary |
| AC8 | A teller escalation appears in the investigator queue within 5 seconds without refresh |
| AC9 | A teller account cannot read clusters or transactions directly (RLS test) |
| AC10 | No names or ID values are ever sent to the LLM |
| AC11 | Demo works with LLM_MODE=cache and no AI network access |
| AC12 | App installs as a PWA and the shell opens offline |

## 17. Build plan and cut order
| Block | Work |
|---|---|
| 1. Foundations | Repo, Supabase project, schema and RLS, Auth with demo roles, shared types, config |
| 2. Data and detection | Seed generator with P1, P2, P4, P5, D1-D3, M1. Normalizer, clustering, rules, scoring, tests |
| 3. UI | Layout, Network graph on mock data, Queue, case drawer |
| 4. Counter Check | RPC, mobile card, three action buttons, cluster tagging, Realtime |
| 5. Decision and dashboard | Decision form, KPI cards, loss by fraud type |
| 6. AI | Section 14 steps 2 to 13 |
| 7. PWA and polish | Manifest, Serwist, offline fallback, Lighthouse, Results screen |
| 8. Rehearse | Three demo runs, slides |

**Cut order if behind:** (1) AI note structuring and scheme matching, (2) AI summaries (use template), (3) PWA offline polish, (4) Realtime (use refresh), (5) dashboard polish. **Never cut:** P1 detection, the decoys, the graph, Counter Check.

**Time box:** cluster merge gets 45 minutes. If not working, hand-plant the three-token cluster and explain on a slide.

## 18. Demo script (about 3 minutes)
1. Problem (20s). Mule collection looks normal one claim at a time.
2. Network (30s). Mostly calm. The decoy family and shop are green.
3. Hub (40s). A receiver nobody reported is red. Click it: rules, reasons, AI summary (advisory).
4. Ring (30s). Three receiver IDs merge into one cluster through shared victims.
5. Counter Check on a phone (40s). Type the ID, get Review, tap Escalate. Investigator screen updates live.
6. Decision and dashboard (15s). Mark Confirmed with fraud type and peso loss. Totals update.
7. Results and limits (15s). Planted caught, decoys clean, one miss shown. Data is synthetic.

## 19. Risks and mitigations
| Risk | Mitigation |
|---|---|
| False positives on families and shops | Decoys, one-time-sender ratio, merge only on one-time-ish shared senders, tiers not verdicts |
| Circular testing | Visible miss, decoys, held-out seed generated after tuning, honest wording |
| Rotating IDs defeat linking | Shared-sender merge, M1 shown openly, scheme-family matching as production path |
| Inconsistent ID capture | Normalizer, messy-ID samples, per-ID-type validation in production |
| LLM outage or latency | Cache mode, template fallback, 8 second timeout |
| Privacy objection | No names or IDs to the LLM, minimized input, RLS, audit log |
| Venue Wi-Fi fails | DEMO_OFFLINE static mode, installed PWA |
| Scope creep | Cut order and non-goals |

## 20. Production path (slide only)
- Connect to Cebuana claim and transfer records inside Cebuana's environment.
- HMAC key in a managed vault, investigator reveals logged, retention rules.
- Real-time claim-time check integrated with the counter system.
- Case statuses, assignment and deadlines, export for AMLA and BSP workflows (the tool does not file).
- Flag expiry and a customer dispute path through compliance.
- Pilot on historical cases to tune thresholds, with a proper held-out evaluation.
- Partner and device signals to cover fresh-ID collectors.

## 21. Open questions for Cebuana mentors
1. What monitoring for mules or structuring exists today, and who owns it?
2. How are receiver IDs recorded (format, ID types, validation)? Is there a persistent customer ID for walk-ins?
3. Which claim and transfer fields could a pilot realistically see?
4. What can a teller do today when a claim looks wrong, and how long can money be held?
5. Are there rules about what staff may say to a customer (tipping off)?
6. Who files compliance reports and how are suspicious claims escalated?
7. What are the judging weights for impact, feasibility and innovation, and how long is the pitch?
