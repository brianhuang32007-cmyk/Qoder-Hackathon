# REST API (demo build)

Base path `/api`. JSON in, JSON out. All types are exported from `@gff/shared`
(`shared/src/api.ts` and `shared/src/records.ts`). Field names are snake_case exactly as
in AGENTS.md `<data_records>`.

- Server: `server/src/routes/*` (backend-core agent). Validate every body with zod;
  invalid body -> `400` with `ApiError { error: { code: 'bad_request', message } }`.
- Unknown id -> `404` `ApiError` code `not_found`. Agent failure after one retry ->
  `502` code `agent_failed` and the run step is marked `needs_review`.
- Web client: `web/src/lib/api.ts` (frontend-design agent), one method per endpoint.
- Demo: no auth, no database. "Owner id" is whatever the browser stores
  (`storage.owner.owner_id`). Server-side state is in memory and resets on restart.
- Mock mode (`MODEL_API_KEY` unset, or forced by Controls): agent-backed endpoints return
  canned realistic results after a short delay (about 400 to 1200 ms per agent step).
  Eligibility, loan math, trust rules and next step always run in real code, also in mock mode.

Legend for the "Demo" column:
- **real**: same behavior in demo and later builds (code only, no model).
- **agent**: calls an agent; canned output in mock mode, model output in real mode.
- **mock-only**: simulated in the demo (no real effect beyond in-memory state).

## Summary

| Method | Path | Request | Response | Demo |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | none | `HealthResponse` | real |
| GET | `/api/programs` | query `ProgramsQuery` | `ProgramsResponse` | real |
| GET | `/api/programs/:id` | none | `ProgramDetailResponse` | real |
| POST | `/api/profile/chat` | `ProfileChatRequest` | `ProfileChatResponse` | agent (profile) |
| POST | `/api/profile/confirm` | `ProfileConfirmRequest` | `ProfileConfirmResponse` | agent (matching, terms) |
| POST | `/api/match` | `MatchRequest` | `MatchResponse` | agent (matching) |
| POST | `/api/terms` | `TermsRequest` | `TermsResponse` (`TermsReport[]`) | agent (terms) |
| POST | `/api/fineprint` | `FinePrintRequest` | `FinePrintResponse` (`ClearTerms`) | agent (terms, fine print) |
| POST | `/api/scamcheck` | `ScamCheckRequest` | `ScamCheckResponse` (`TrustReport`) | real (rule-based trust check) |
| POST | `/api/next-step` | `NextStepRequest` | `NextStepResponse` (`NextStep`) | real (rules) |
| GET | `/api/runs` | none | `RunsResponse` | real (in-memory log) |
| GET | `/api/runs/:run_id` | none | `RunDetailResponse` | real (in-memory log) |
| GET | `/api/agents/status` | none | `AgentsStatusResponse` | real (derived from run log) |
| GET | `/api/review-queue` | none | `ReviewQueueResponse` | mock-only (seeded) |
| POST | `/api/review-queue/:id` | `ReviewDecisionRequest` | `ReviewDecisionResponse` (`ReviewItem`) | mock-only |
| GET | `/api/metrics` | none | `MetricsResponse` | mock-only (counters + seeded baseline) |
| GET | `/api/sample-owners` | none | `SampleOwnersResponse` | real (JSON file) |
| POST | `/api/agents/:name/run` | `AgentRunRequest` | `AgentRunResponse` | mock-only (operator Controls) |
| POST | `/api/runs/:run_id/retry` | none | `AgentRunResponse` | mock-only (operator Controls) |
| POST | `/api/controls` | `ControlsRequest` | `ControlsResponse` | mock-only (pause schedules, force mock) |

## Details

### GET /api/health
`HealthResponse { ok: true, mock_mode, demo: true, time }`. Web uses `mock_mode` to show
"Practice mode: sample answers" in Settings and on the operator board.

### GET /api/programs
Query (`ProgramsQuery`): `country` (ISO alpha-2, e.g. `KE`), `type`
(`grant | microloan | crowdfunded_loan | competition`), `status`
(`open | closed | pending_review | all`, default `open`), `q` (free text).

Default (owner) behavior: only `status: open` programs whose trust rating is `verified`.
Programs rated `suspicious` are never returned unless `status=all` (operator only) and
are never shown on owner screens (guardrail 6). Stale programs (`last_verified` older
than 180 days relative to server time) are excluded from the owner default.

Response `ProgramsResponse { programs: SampleProgram[], trust: Record<program_id, TrustRating>, sample_data: true }`.

### GET /api/programs/:id
`ProgramDetailResponse { program, trust: TrustReport | null, terms: TermsReport | null, sample_data: true }`.
`terms` is computed for loan types only, at `amount_min` in program currency, so the
detail page can show a cost line before the owner's own numbers are used. Owner screens
should prefer `POST /api/terms` with the profile for personal figures.

### POST /api/profile/chat (Profile Agent turn)
Request `ProfileChatRequest { messages: ChatTurn[], language, profile?: DraftProfile }`.
`messages` is the whole conversation so far (`role: 'user' | 'assistant'`), last item is
the owner's newest message. Empty `messages` = start the interview (agent greets and asks
the first question).

Response `ProfileChatResponse { reply, profile, done }`. `reply` is one short question at
a time in `language`. `profile` merges new facts; unknown or rough answers go in
`uncertain_fields`. `done: true` when every field is answered or marked uncertain; the
screen then shows the profile summary for the owner to confirm. Logs a `profile_chat` run
step.

### POST /api/profile/confirm (human checkpoint)
Request `ProfileConfirmRequest { profile: BusinessProfile, confirmed: true }`. The server
rejects (`400`, code `confirmation_required`) when `confirmed` is not exactly `true`.
Matching never runs without this call (or `/api/match`, which the web only calls after a
confirmed profile, e.g. when the owner edits a confirmed profile in Profile).

Runs the owner loop: orchestrator -> matching -> terms (for each matched loan with status
`qualifies` or `likely`). Response
`ProfileConfirmResponse { run_id, profile, matches, terms, follow_up_questions, next_step }`.
The web stores matches, terms and run_id, then navigates to `/agents` (to watch the run)
or `/home`.

### POST /api/match
Request `MatchRequest { profile }`. Response `MatchResponse { run_id, matches, follow_up_questions }`.
Matches include every evaluated program (status `qualifies`, `likely`, or `no`), ranked:
grants first, then lowest-cost loans, then fit and deadline. Every match has
`rule_references` linking to the rule text and source link.

### POST /api/terms
Request `TermsRequest { program_ids, profile, amount_local? }`. Response `TermsReport[]`,
one per loan program id (grant and competition ids are skipped). Amounts in the owner's
`local_currency`; foreign-currency loans set `currency_risk: 'yes'` and add the
`foreign_currency` flag. No recommendation field exists, by design.

### POST /api/fineprint
Request `FinePrintRequest { text, language, local_currency, program_id? }`. With
`program_id`, the program's stored terms are used and `text` may be empty. Response
`ClearTerms` with exactly 16 `lines` in `CHECKLIST_ITEM_CODES` order. Missing terms:
`status: 'not_stated'`, `plain_fact: 'Not stated'`, `value: null`, `source_quote: null`.
`questions_to_ask` covers every not-stated line and every trap. Empty `text` and no
`program_id` -> `400` code `need_better_text` (screen asks for a clearer copy).

### POST /api/scamcheck
Request `ScamCheckRequest { text, language? }`. Response `TrustReport` with
`program_id: null`, `pasted_offer: <text>`. Rule-based in code
(`server/src/orchestrator/trustCheck.ts`): any request for an upfront fee, processing fee
to receive a grant, bank login or PIN, payment to "release" funds, or guaranteed approval
-> `suspicious`; recognized sample provider with no red flags -> `verified`; otherwise
`unverified` with `needs_operator_review`. A `suspicious` result increments
`scams_blocked`.

### POST /api/next-step
Request `NextStepRequest { owner_id, profile, state: OwnerState }`. Response `NextStep`.
Rules in `server/src/lib/nextStep.ts`, first match wins:

| # | Condition | step_code | title_key | target_screen |
| --- | --- | --- | --- | --- |
| 1 | `!state.language_chosen` | `choose_language` | `next_step.choose_language.title` | `/` |
| 2 | profile null or required fields missing | `finish_profile` | `next_step.finish_profile.title` | `/start` |
| 3 | `!state.profile_confirmed` | `confirm_profile` | `next_step.confirm_profile.title` | `/start` |
| 4 | `state.nearest_deadline` within 7 days | `deadline_soon` | `next_step.deadline_soon.title` | `/reminders` |
| 5 | `!state.matches_seen` | `see_matches` | `next_step.see_matches.title` | `/matches` |
| 6 | `!state.loan_checked` | `check_loan_cost` | `next_step.check_loan_cost.title` | `/compare` |
| 7 | `!state.fine_print_checked` | `check_fine_print` | `next_step.check_fine_print.title` | `/fine-print` |
| 8 | `!state.papers_uploaded` | `get_papers_ready` | `next_step.get_papers_ready.title` | `/papers` |
| 9 | started application and `!state.draft_reviewed` | `review_draft` | `next_step.review_draft.title` | `/apply/<programId>` |
| 10 | started application and draft reviewed | `apply_now` | `next_step.apply_now.title` | `/apply/<programId>` |
| 11 | `state.sales_entries_count === 0` | `add_sales` | `next_step.add_sales.title` | `/sales` |
| 12 | otherwise | `all_done` | `next_step.all_done.title` | `/home` |

Required profile fields for rule 2: `country`, `region`, `business_type`,
`amount_needed`, `local_currency` (each may be uncertain but not missing). The web may
run the same function client-side if the server is down; the server is the reference.

### GET /api/runs
`RunsResponse { runs: RunSummary[] }`, newest first, at most 50. Includes seeded demo runs.

### GET /api/runs/:run_id
`RunDetailResponse { run: RunSummary, steps: RunLog[] }`, steps in order. The operator
Live Run Timeline polls this every 1 to 2 seconds while `run.status === 'running'`.

### GET /api/agents/status
`AgentsStatusResponse { agents: AgentStatus[], mock_mode, schedules_paused }`, one entry
per `AGENT_NAMES` item. Agents outside `FIRST_VERSION_AGENTS` have `enabled: false` and
state `idle` (owner screen shows "coming later"). Owner Agents at work screen polls this.

### GET /api/review-queue
`ReviewQueueResponse { items: ReviewItem[] }`. Seeded from `pending_review` programs, one
suspicious listing (`server/data/mock/suspicious-listing.json`), and any failed or
`needs_review` run steps.

### POST /api/review-queue/:id
Request `ReviewDecisionRequest { action: 'approve' | 'reject', note? }`. Approving a
`program` item sets that program to `open` with trust `verified` (it then appears to
owners: the human checkpoint). Rejecting keeps it hidden. Response: updated `ReviewItem`.

### GET /api/metrics
`MetricsResponse { owners_served, matches_made, drafts_completed, total_funding_matched_usd, scams_blocked, cost_per_run_usd, error_rate, coverage, sample_data: true }`.
Live in-memory counters on top of a small seeded baseline. `coverage` counts programs per
country. USD totals use `DEMO_UNITS_PER_USD`.

### GET /api/sample-owners
`SampleOwnersResponse { owners: SampleOwner[] }` from `server/data/sample-owners.json`.
Used by Sign in ("Try a sample owner") and Settings ("Load sample owner").

### Operator controls (mock-only)
- `POST /api/agents/:name/run` with `AgentRunRequest { profile? }` -> `{ run_id }`. Starts a
  manual run (`kind: 'manual'`) of one agent. Owner-loop agents need `profile`, else the
  first sample owner's profile is used. Scheduled agents (scout, deadline) produce a canned
  run with steps only.
- `POST /api/runs/:run_id/retry` -> `{ run_id }` (new run id) re-runs the failed step.
- `POST /api/controls` with `ControlsRequest { schedules_paused?, force_mock? }` ->
  `ControlsResponse`. `force_mock` maps to `setForceMock()` in `lib/model.ts`.

## Not in the demo
Real login, SMS or WhatsApp sending, document upload storage, Application, Deadline,
Scout, Records agents as live model calls, payments. The web simulates reminders and
"Talk to a person" locally and labels them simulated.
