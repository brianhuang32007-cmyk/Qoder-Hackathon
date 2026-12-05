# Architecture (demo build)

Written by the architect agent. Binding for every agent on the team, together with
`AGENTS.md` (product spec, guardrails, human checkpoints), `docs/API.md` (REST
contract) and `docs/DESIGN.md` (visual system and tokens).

Repo root has a space in the path: always quote it.
`"/Users/brianhuang/Desktop/VSCode /HACKATHONS/Qoder Hackathon"`

## 1. Stack and commands

| Part | Tech | Notes |
| --- | --- | --- |
| Monorepo | npm workspaces `shared`, `server`, `web` | One `npm install` at the root. Already done. Do not add deps. |
| `shared/` | TypeScript source only, package `@gff/shared` | `exports` points at `src/index.ts`. No build step. |
| `server/` | Node + Express 5 (ESM), run with `tsx`, `zod` for request validation | Port `PORT` (default 8787). |
| `web/` | React 19 + Vite 8 + react-router-dom 7 | Port 5173, proxies `/api` to `http://localhost:8787`. |
| Tests | vitest in `server` and `web` | `vitest run --passWithNoTests`. Test files: `*.test.ts(x)` next to the code. |
| TypeScript | 6.0, strict, `moduleResolution: Bundler` | Import without file extensions. `import type` for types. |

Run from the repo root:

```
npm run dev        # server (tsx watch) + web (vite) together via concurrently
npm run typecheck  # shared, server, web
npm test           # vitest in server and web
npm run build      # typecheck + vite build of web
```

Environment: copy `.env.example` to `.env` at the repo root. `server/src/index.ts`
loads it with `process.loadEnvFile`. With `MODEL_API_KEY` empty, every agent runs in
mock mode (canned realistic results with short delays). That is the default demo.

## 2. How the pieces fit

```
web (React)  --fetch /api/*-->  server/src/routes/*  -->  orchestrator  -->  agents/<name>
   |                                                      |                  |
   | localStorage (lib/storage.ts):                       | lib/runlog.ts    | lib/model.ts (only model caller)
   | profile, matches, papers, sales, settings            | lib/store.ts     | lib/eligibility.ts, lib/loanMath.ts
   v                                                      v                  v
 owner data stays in the browser             in-memory store seeded from server/data/*.json
```

- Owner data (profile, matches, papers, sales, settings, progress) lives in the
  browser via `web/src/lib/storage.ts`. The server is stateless for owner data: each
  request carries the profile it needs.
- The server keeps only in-memory, demo-wide state: programs and trust reports
  (seeded from JSON), the run log, the review queue, metrics counters. Restarting
  the server resets it. No database (demo_mode).
- Workers never call each other. Routes call the orchestrator; the orchestrator
  calls agents in order, writes a `RunLog` step per call (agent, input summary,
  output summary, duration, tokens, cost, status), retries a failed step once and
  then marks it `needs_review`.
- Eligibility is decided in code (`lib/eligibility.ts`), loan math is done in code
  (`lib/loanMath.ts`). The model only phrases conversation and explanations.
- "Your next step" is chosen by rules in code (`lib/nextStep.ts`), never by a model.

## 3. Ownership map (who edits what)

Edit only your own files. Need something from another area: code against this file
and `docs/API.md`, then report the gap in your return value.

### Architect (done)

- `package.json`, `package-lock.json`, `tsconfig.base.json`, `.env.example`, `.gitignore`
- `shared/**` (all shared types and constants)
- `docs/**`
- `server/package.json`, `server/tsconfig.json`, `web/package.json`, `web/tsconfig.json`,
  `web/vite.config.ts`, `web/index.html`, `web/src/main.tsx`
- Interface stubs handed over: `server/src/agents/types.ts` (contract, stays as is;
  report needed changes), `server/src/lib/model.ts` (signature fixed; body replaced by
  backend-core), `server/src/index.ts` and `server/src/app.ts` (stubs handed to
  backend-core), `web/src/App.tsx` (placeholder handed to frontend-design).

### Backend-core agent

| File | Purpose |
| --- | --- |
| `server/src/index.ts` | Entry: load `.env`, `createApp().listen(PORT)`. |
| `server/src/app.ts` | `createApp()`: cors, json, mount all routers, 404 and error handler returning `ApiError`. |
| `server/src/routes/**` | One router file per area: `health.ts`, `programs.ts`, `profile.ts`, `match.ts`, `terms.ts`, `fineprint.ts`, `scamcheck.ts`, `nextStep.ts`, `runs.ts`, `agents.ts`, `reviewQueue.ts`, `metrics.ts`, `sampleOwners.ts`, `controls.ts`. Validate bodies with zod. |
| `server/src/orchestrator/**` | `index.ts` (owner loop: confirm -> matching -> terms; single-agent runs), `context.ts` (builds `AgentContext`), `retry.ts`, `trustCheck.ts` (rule-based stand-in for the Trust Agent used by `/api/scamcheck` and program trust seeding: upfront fee, bank login, "release funds" payment, or guaranteed approval -> `suspicious`; unsure -> `unverified`). |
| `server/src/lib/model.ts` | Implement `chat()` as an OpenAI-style `/chat/completions` call (fetch) with tools; `MODEL_BASE_URL`, `MODEL_API_KEY`, `MODEL_NAME`, `MODEL_VISION_NAME` from env. Keep the exported names and types. |
| `server/src/lib/store.ts` | The one data module: loads `server/data/programs.sample.json`, `sample-owners.json`, `mock/**`; holds programs, trust reports, review queue, metrics counters in memory. Owners see only `status: open` and trust `verified` programs by default. |
| `server/src/lib/runlog.ts` | Create runs, append `RunLog` steps, list runs, compute agent status and success rates. Seed a few demo runs from `server/data/mock/runs.sample.json` if present. |
| `server/src/lib/nextStep.ts` | `chooseNextStep(req: NextStepRequest): NextStep`. Rules table in `docs/API.md`. |
| tests | `server/src/lib/nextStep.test.ts`, route smoke tests (`server/src/routes/*.test.ts`) using `createApp()`. |

### Backend-agents agent

| File | Purpose |
| --- | --- |
| `server/src/agents/profile/{prompt.ts,tools.ts,index.ts}` | Profile Agent. `index.ts` exports `profileAgent: ProfileAgentModule` (also default). Mock mode: scripted interview from `server/data/mock/profile-chat.json`, one short question at a time, accepts "I don't know" (marks `uncertain_fields`), never requires registration, optional traits asked with a reason. |
| `server/src/agents/matching/{prompt.ts,tools.ts,index.ts}` | Matching Agent. Exports `matchingAgent: MatchingAgentModule`. Status and rule results come from `lib/eligibility.ts`; the model (or a template in mock mode) only writes the one-sentence reason. Ranking: grants first, then lowest-cost loans (APR from `lib/loanMath.ts`), then fit, then nearest deadline. |
| `server/src/agents/terms/{prompt.ts,tools.ts,index.ts}` | Terms Agent and fine print check. Exports `termsAgent: TermsAgentModule` and `finePrint: FinePrintModule`. All numbers from `lib/loanMath.ts`. Fine print: always 16 lines in `CHECKLIST_ITEM_CODES` order; missing term -> `status: not_stated`, `plain_fact: "Not stated"`, never guessed; `questions_to_ask` built from every not-stated line and every trap. |
| `server/src/agents/types.ts` | Contract (architect wrote it). Extend only by adding optional fields; report changes. |
| `server/src/lib/loanMath.ts` (+ `loanMath.test.ts`) | Pure functions: periodic rate to yearly APR, flat to effective rate conversion, payment schedule, total repaid, money in hand after upfront fees, extra cost, currency conversion with `DEMO_UNITS_PER_USD`, affordability vs weekly sales (green / yellow / red). |
| `server/src/lib/eligibility.ts` (+ `eligibility.test.ts`) | Pure: `evaluateProgram(profile, program) -> { status: MatchStatus, rule_references: RuleReference[] }`. Every `RuleCheck` kind handled. Unknown profile value -> `unknown` -> `likely`. Any `fail` -> `no`. `manual` -> `unknown`. |
| `server/data/programs.sample.json` | 24 FICTIONAL Kenya programs (`SampleProgram[]`, `is_sample: true`). Mix: grants, microloans, crowdfunded loans through a fictional field partner, a competition; KES and a couple in USD (currency risk); 2 to 3 `pending_review` for the review queue; 1 to 2 `closed`; varied deadlines (some within 14 days); every rule with `text`, `source_link` (use `https://example.org/sample/...`), and a `check`. Provider names clearly fictional (e.g. "Sample ... Cooperative"). Never name a real organization. Kiva may only be described generically, e.g. "a crowdfunding platform similar to Kiva". |
| `server/data/sample-owners.json` | 3 fictional `SampleOwner`s: vegetable seller in Kenya (`sw`/`en`, KES), tailor in India (`hi`/`en`, INR), food stall in Mexico (`es`, MXN). India and Mexico owners have no programs in the demo (one country); screens show the coverage empty state. |
| `server/data/mock/**` | Canned responses: `profile-chat.json`, `fineprint-default.json` (and any extra examples), `suspicious-listing.json` (one review-queue scam example), `runs.sample.json` (2 to 3 finished demo runs for the operator timeline). |

### Frontend-design agent

| File | Purpose |
| --- | --- |
| `web/src/styles/**` | `tokens.css` (all custom properties from `docs/DESIGN.md`, names exact), `base.css` (reset, system font, RTL via logical properties), `components.css` or per-component CSS. |
| `web/src/components/**` | Shared UI kit (list in section 5). |
| `web/src/i18n/**` | `en.json`, `sw.json`, `index.tsx` (`I18nProvider`, `useT`), RTL-ready (`dir` from language). Holds every UI string, including the keys in section 6. |
| `web/src/lib/api.ts` | Typed client for every endpoint in `docs/API.md` (section 7 below). |
| `web/src/lib/storage.ts` | localStorage data module with try/catch and in-memory fallback (section 8 below). |
| `web/src/App.tsx` | Router using `ROUTES` from `@gff/shared`, `AppShell` (top nav, mobile bottom bar, Demo label), lazy-loaded screens. |
| Placeholder screens | Create every screen file in section 4 as a minimal default-export component (using `Screen` and i18n), so the app runs before the screen agents finish. Screen agents then overwrite them. |

### Owner-screens agent

`web/src/screens/owner/**`: all owner screens in section 4. May add helper files
inside `web/src/screens/owner/` (for example `web/src/screens/owner/parts/*.tsx`). New UI
strings: report the keys and English text needed; if the i18n files are already
written, add keys only under the `owner.*` namespace (coordinate via return value).

### Ops-screens agent

`web/src/screens/operator/**` and `web/src/screens/advisor/**`. Helper files allowed
under those folders (for example `web/src/screens/operator/parts/AgentStatusBoard.tsx`).
New strings under the `operator.*` and `advisor.*` namespaces.

## 4. Screens: route path and file path

Routes come from `ROUTES` in `shared/src/routes.ts`. Every screen file default-exports
a React component with no required props. URL params via `useParams`, query via
`useSearchParams`.

| # | Screen | Route (ROUTES key) | File | Shell |
| --- | --- | --- | --- | --- |
| 1 | Welcome and language picker | `/` (`welcome`) | `web/src/screens/owner/Welcome.tsx` | no bars |
| 2 | Sign in (demo: any name/phone, sample owners, role switch Owner/Advisor/Operator) | `/sign-in` (`signIn`) | `web/src/screens/owner/SignIn.tsx` | no bars |
| 3 | Getting started (Profile Agent chat, text or voice; ends with confirm checkpoint) | `/start` (`gettingStarted`) | `web/src/screens/owner/GettingStarted.tsx` | owner |
| 4 | Home (greeting, next step, progress path, six tiles, Talk to a person) | `/home` (`home`) | `web/src/screens/owner/Home.tsx` | owner |
| 5 | Agents at work (plain agent cards, live status) | `/agents` (`agentsAtWork`) | `web/src/screens/owner/AgentsAtWork.tsx` | owner |
| 6a | Money I can get (matches) | `/matches` (`matches`) | `web/src/screens/owner/Matches.tsx` | owner |
| 13 | Program detail | `/programs/:id` (`programDetail`) | `web/src/screens/owner/ProgramDetail.tsx` | owner |
| 14 | Apply step by step | `/apply/:programId` (`applyStepByStep`) | `web/src/screens/owner/ApplyStepByStep.tsx` | owner |
| 6b / 15 | Can I afford it? and Compare (2 or 3 loans; `?ids=a,b,c`) | `/compare` (`compare`) | `web/src/screens/owner/Compare.tsx` | owner |
| 15b | Fine print check ("What this really says"; `?program=<id>` optional) | `/fine-print` (`finePrint`) | `web/src/screens/owner/FinePrint.tsx` | owner |
| 6c | Is this real? (scam check) | `/scam-check` (`scamCheck`) | `web/src/screens/owner/ScamCheck.tsx` | owner |
| 7 | My papers | `/papers` (`myPapers`) | `web/src/screens/owner/MyPapers.tsx` | owner |
| 8 | My sales | `/sales` (`mySales`) | `web/src/screens/owner/MySales.tsx` | owner |
| 9 | Reminders (simulated) | `/reminders` (`reminders`) | `web/src/screens/owner/Reminders.tsx` | owner |
| 10 | Profile (strength bar, edit, re-run matching) | `/profile` (`profile`) | `web/src/screens/owner/Profile.tsx` | owner |
| 11 | Settings (incl. demo controls: reset, load sample owner, switch role, mock mode) | `/settings` (`settings`) | `web/src/screens/owner/Settings.tsx` | owner |
| 12 | Help (Talk to a person, how it works, word list, FAQ, not financial advice) | `/help` (`help`) | `web/src/screens/owner/Help.tsx` | owner |
| 21 | About and trust | `/about` (`about`) | `web/src/screens/owner/About.tsx` | owner |
| 23 | Advisor home | `/advisor` (`advisorHome`) | `web/src/screens/advisor/AdvisorHome.tsx` | staff |
| 24 | Operator dashboard (Agent Status Board, Live Run Timeline, Workflow Graph, Review Queue, Program Database, Coverage, Metrics, Controls) | `/operator` (`operatorDashboard`) | `web/src/screens/operator/OperatorDashboard.tsx` | staff |

Shell types:

- `no bars`: Demo label only, centered single column.
- `owner`: top bar (brand, language button, Demo label) and mobile bottom bar with four
  picture buttons: Home (`/home`), Results (`/matches`), Agents (`/agents`),
  Me (`/profile`; Profile links to Settings, Help, About). On wide screens the four
  items move into the top nav.
- `staff`: top nav with role name, Demo label, link back to sign in. Desktop-first but
  must not break on a phone.

Home tile targets: Money I can get -> `/matches`; Can I afford it? -> `/compare`
(which links to `/fine-print`); Is this real? -> `/scam-check`; My papers -> `/papers`;
My sales -> `/sales`; Reminders -> `/reminders`.

Unknown routes redirect to `/`. Role guard: owner screens need a signed-in owner (else
`/sign-in`); `/advisor` and `/operator` need that role in storage (else `/sign-in`).

Later-version screens from AGENTS.md (Help near me, Learn, My history, Saved,
Notifications, Privacy and terms) are not in this build. Do not create routes for them.

## 5. Shared UI kit (web/src/components)

Frontend-design builds these; screen agents use them instead of re-styling. Props are
the contract; exact file names are `web/src/components/<Name>.tsx` with a barrel
`web/src/components/index.ts` re-exporting all.

| Component | Props (contract) | Notes |
| --- | --- | --- |
| `AppShell` | `{ variant: 'none' \| 'owner' \| 'staff'; children }` | Used by `App.tsx` only. Renders `DemoBadge` always. |
| `Screen` | `{ titleKey: string; readAloud?: string; showBack?: boolean; children }` | Wrap every owner screen. Header with title, back/home, help link, `SpeakerButton` (reads `readAloud`, default: title). |
| `Button` | `{ icon: IconName; label: string; variant?: 'primary' \| 'secondary' \| 'ghost' \| 'danger'; size?: 'md' \| 'lg'; to?: string; onClick?; disabled?; type? }` | Pill shape, min 48px tall, icon + label always. `to` renders a router link. |
| `Icon` | `{ name: IconName; size?: number; title?: string }` | Inline SVG set, no icon font. `IconName` exported. |
| `SpeakerButton` | `{ text: string; lang?: string }` | Browser `speechSynthesis`; hidden gracefully if unsupported. |
| `MicButton` | `{ onText(text: string): void; lang?: string }` | Browser speech recognition; if unsupported, shows a disabled state with a short note. |
| `ProgramCard` | `{ program: SampleProgram; trust?: TrustRating; match?: Match; terms?: TermsReport }` | Image-topped rounded card: type badge, trust badge, Sample label, name, summary, amount range, match reason, last verified, funding bar motif. Links to program detail. |
| `TypeBadge` | `{ type: ProgramType }` | Grant vs loan badges impossible to confuse (DESIGN.md). |
| `TrustBadge` | `{ rating: TrustRating }` | Word + symbol + color. |
| `StatusLight` | `{ level: 'green' \| 'yellow' \| 'red' \| 'blue'; label: string }` | Traffic light always with word and symbol. |
| `SampleLabel`, `DemoBadge` | `{}` | Visible "Sample" / "Demo" labels. |
| `ProgressBar` | `{ value: number; max: number; label: string }` | Funding/progress bar motif. |
| `ProgressPath` | `{ current: 0 \| 1 \| 2 \| 3 \| 4 \| 5 }` | Five-step owner path. |
| `Tile` | `{ icon: IconName; label: string; to: string; hint?: string }` | Home picture tile. |
| `Money` | `{ amount: number \| null; currency: string }` | `Intl.NumberFormat` with `CURRENCY_LOCALES`; null -> i18n "Not stated". |
| `LastVerified` | `{ date: string }` | "Last checked: <local date>". |
| `SourceLink` | `{ href: string; label?: string }` | On anything an agent produced. |
| `LoadingState` | `{ message: string }` | Says what is happening; never blank. |
| `EmptyState` | `{ message: string; action?: { icon; label; to?; onClick? } }` | One suggested action. |
| `ErrorState` | `{ message?: string; onRetry(): void }` | Plain words + try again. |
| `ConfirmDialog` | `{ open; title; body; confirmLabel; onConfirm; onCancel }` | "Yes, I am sure" step for anything final. |
| `HelpfulVote` | `{ itemId: string }` | Thumbs up/down saved via storage. |
| `ChatBubble`, `ChatInput` | `{ role, text }`, `{ onSend(text); placeholder; lang }` | `ChatInput` includes `MicButton`. |
| `TalkToPersonButton` | `{}` | Simulated in demo (shows a notice). |

## 6. i18n contract

- Files: `web/src/i18n/en.json`, `web/src/i18n/sw.json`. Flat dotted keys
  (`"home.next_step.title": "Your next step"`). `{name}` placeholders.
- `useT()` returns `{ t(key, vars?): string; lang; setLang(lang); dir: 'ltr' | 'rtl' }`.
  Missing key falls back to English, then to the key itself.
- Fixed money glossary keys (`glossary.loan`, `glossary.grant`, `glossary.interest`,
  `glossary.fee`, `glossary.repay`, `glossary.deadline`) and fixed warning keys are
  used everywhere; agents and screens never improvise those words. Swahili glossary
  entries are marked "needs native speaker check" in a comment key
  (`_meta.sw_review_needed`).
- Code-driven keys screens must find in the files:
  `next_step.<NextStepCode>.title`, `fineprint.item.<ChecklistItemCode>.label`,
  `fineprint.trap.<TrapFlagCode>`, `terms.flag.<WarningFlagCode>`,
  `trust.reason.<TrustReasonCode>`, `trust.rating.<TrustRating>`,
  `program.type.<ProgramType>`, `match.status.<MatchStatus>`,
  `agent.<AgentName>.plain_name`, `agent.<AgentName>.activity.*`,
  `agent.state.<AgentState>`, `business_type.<BusinessTypeCode>`.
- Languages on the picker: English and Kiswahili active; Hindi, Espanol, Arabic shown
  in their own script as "coming soon" (Arabic proves the RTL path).

## 7. API client contract (web/src/lib/api.ts)

`export const api` with one method per endpoint, typed with `@gff/shared`:
`health()`, `programs(q?: ProgramsQuery)`, `program(id)`, `profileChat(req)`,
`profileConfirm(req)`, `match(req)`, `terms(req)`, `finePrint(req)`, `scamCheck(req)`,
`nextStep(req)`, `runs()`, `run(runId)`, `agentsStatus()`, `reviewQueue()`,
`reviewDecide(id, req)`, `metrics()`, `sampleOwners()`, `runAgent(name, req)`,
`controls(req)`. Base URL `/api` (Vite proxy). Non-2xx throws
`ApiClientError { status: number; code: string; message: string }`.

## 8. Browser storage contract (web/src/lib/storage.ts)

One module; screens never touch `localStorage` directly. Key prefix `gff.v1.`.
Every read/write wrapped in try/catch with an in-memory fallback.

```ts
export interface DemoSettings {
  read_aloud: boolean; voice_rate: number; text_size: 'normal' | 'large' | 'xlarge';
  low_data: boolean; currency_display: string; reminders: ReminderPrefs; mock_mode: boolean;
}
export interface DemoState {
  language: LanguageCode | null;
  role: 'owner' | 'advisor' | 'operator' | null;
  owner: { owner_id: string; display_name: string; phone: string } | null;
  profile: DraftProfile | null;
  profile_confirmed: boolean;
  chat: ChatTurn[];
  run_id: string | null;
  matches: Match[];
  terms: TermsReport[];
  saved_program_ids: string[];
  papers: { id: string; label: string; added_at: string }[];   // photo names only in demo
  drafts: ApplicationDraft[];
  sales: SalesEntry[];
  alerts: Alert[];
  owner_state: OwnerState;
  helpful_votes: Record<string, 'up' | 'down'>;
  settings: DemoSettings;
}
export const storage: {
  get<K extends keyof DemoState>(key: K): DemoState[K];
  set<K extends keyof DemoState>(key: K, value: DemoState[K]): void;
  update<K extends keyof DemoState>(key: K, fn: (v: DemoState[K]) => DemoState[K]): void;
  subscribe(fn: () => void): () => void;
  reset(): void;   // "Reset demo"
};
export function useStored<K extends keyof DemoState>(key: K): [DemoState[K], (v: DemoState[K]) => void];
```

Sales totals (Records Agent rule "add up totals in code") are computed in a pure
helper owned by the owner-screens agent at `web/src/screens/owner/parts/salesMath.ts`
(with `salesMath.test.ts`), producing a `BusinessSummary` with `self_reported: true`.

## 9. Guardrails checklist for every agent

1. Every eligibility claim shows the program's own rule text and source link.
2. Never invent facts about a business or program. Sample programs are fictional and labeled.
3. Never call a loan a grant. `TypeBadge` on every program mention.
4. Loan math in code (`lib/loanMath.ts`).
5. Compare loans, never recommend one. "This is not financial advice" on cost screens.
6. Never show a program that asks for an upfront payment (trust `suspicious` -> hidden from owners).
7. Show "last verified" on every program card and detail page.
8. Collect minimal personal data; demo keeps it in the browser only.
9. Warn about taking on more debt than the owner can repay (Compare, Fine print, Program detail for loans).

Human checkpoints (never remove): operator approves new programs (review queue);
owner confirms profile before matching (`POST /api/profile/confirm` requires
`confirmed: true`); owner reviews every draft; the system never submits an
application and never accepts a loan.

No emoji anywhere. All UI text through i18n files.
