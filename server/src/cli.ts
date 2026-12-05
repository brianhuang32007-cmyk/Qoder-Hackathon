/**
 * MicroFind agents CLI. Runs the same orchestrator and agents as the API,
 * from a terminal. Built so a coding agent (Qoder CLI) can drive it:
 * every command accepts --json for machine-readable output, and `eval`
 * exits non-zero when any case fails.
 *
 *   npm run agents -- status                 model settings + a live ping
 *   npm run agents -- chat [--lang sw]       interview with the Profile Agent, then confirm and match
 *   npm run agents -- match --owner o3       match a sample owner (or --profile file.json)
 *   npm run agents -- fineprint --file data/samples/offer-predatory.txt [--currency KES] [--sales 30000]
 *   npm run agents -- scam --text "..."      or --file path
 *   npm run agents -- runs [run_id]          run history and step logs
 *   npm run agents -- eval [--only fineprint|scam|match|profile]
 *   npm run agents -- serve                  start the HTTP API
 */
import './env';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import type { ChatTurn, RunLog } from '@gff/shared';
import { CASES, sample, type EvalCase } from './eval/cases';
import { chat, modelConfig } from './lib/model';
import { fmtMoney } from './lib/money';
import * as store from './lib/store';
import { confirmAndMatch, finePrint, profileTurn, scamCheck } from './orchestrator';
import type { DraftOwnerProfile, OwnerProfile } from './types';

/* ---------- args ---------- */

const argv = process.argv.slice(2);
const cmd = argv[0] ?? 'help';
const flag = (name: string) => argv.includes(`--${name}`);
const opt = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const JSON_OUT = flag('json');
const serverRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const readFileArg = (p: string) => fs.readFileSync(path.isAbsolute(p) ? p : fs.existsSync(p) ? p : path.join(serverRoot, p), 'utf8');

/* ---------- output ---------- */

const c = {
  dim: (s: string) => `\x1b[2m${s}\x1b[0m`,
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
  green: (s: string) => `\x1b[32m${s}\x1b[0m`,
  red: (s: string) => `\x1b[31m${s}\x1b[0m`,
  yellow: (s: string) => `\x1b[33m${s}\x1b[0m`,
};
const out = (data: unknown, human: () => void) => (JSON_OUT ? console.log(JSON.stringify(data, null, 2)) : human());
const money = (n: number | null | undefined, cur = 'USD') => fmtMoney(n, cur);
const onStep = (s: RunLog) => {
  if (JSON_OUT) return;
  const status = s.status === 'done' ? c.green('done') : s.status === 'failed' ? c.yellow('retry') : c.red(s.status);
  console.log(c.dim(`  [${s.agent_name}] ${status} ${s.duration_ms}ms${s.tokens_used ? ` ${s.tokens_used} tokens` : ''} - ${s.output_summary}`));
};
const runOpts = { fast: true, onStep };

/* ---------- commands ---------- */

async function status() {
  const cfg = modelConfig();
  const result: Record<string, unknown> = { mode: cfg.mock ? 'mock' : 'live', provider: cfg.provider, model_server: cfg.baseUrl || null, model: cfg.model || null, vision_model: cfg.visionModel || null, api_key_set: cfg.hasKey };
  if (!cfg.mock) {
    try {
      const r = await chat({ messages: [{ role: 'user', content: 'Reply with only the JSON object {"ok": true}.' }], json: true, max_tokens: 20 });
      result.ping = { ok: true, model: r.model, ms: r.duration_ms, reply: r.message.content };
    } catch (e) {
      result.ping = { ok: false, error: (e as Error).message };
    }
  }
  out(result, () => {
    console.log(c.bold('MicroFind agent system'));
    console.log(`  Mode:          ${cfg.mock ? c.yellow('mock (no model configured, built-in answers)') : c.green('live')}`);
    console.log(`  Model server:  ${cfg.provider === 'qoder' ? 'Qoder CLI (qodercli)' : cfg.baseUrl || '-'}`);
    console.log(`  Model:         ${cfg.model || '-'}`);
    console.log(`  Vision model:  ${cfg.visionModel || '-'}`);
    console.log(`  API key:       ${cfg.provider === 'qoder' ? 'not needed (uses the signed-in Qoder account)' : cfg.hasKey ? 'set' : 'not set (fine for local servers)'}`);
    const ping = result.ping as { ok: boolean; ms?: number; error?: string } | undefined;
    if (ping) console.log(`  Ping:          ${ping.ok ? c.green(`ok in ${ping.ms}ms`) : c.red(ping.error ?? 'failed')}`);
    if (cfg.mock) console.log(c.dim('\n  To go live, set MODEL_PROVIDER=qoder (or MODEL_BASE_URL and MODEL_NAME) in .env (see .env.example).'));
  });
}

async function chatCmd() {
  const language = opt('lang') ?? 'en';
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const messages: ChatTurn[] = [];
  let profile: DraftOwnerProfile = { owner_id: 'cli-owner', id: 'cli-profile', languages: [language] };
  console.log(c.dim('Talking to the Profile Agent. Type "quit" to stop.\n'));
  for (;;) {
    const turn = await profileTurn(messages, profile, language, runOpts);
    profile = turn.profile;
    messages.push({ role: 'assistant', text: turn.reply });
    console.log(`${c.bold('Agent:')} ${turn.reply}`);
    if (turn.done) break;
    const answer = (await rl.question(`${c.bold('You:')} `)).trim();
    if (answer.toLowerCase() === 'quit') return rl.close();
    messages.push({ role: 'user', text: answer });
  }
  console.log(`\n${c.bold('Your profile:')}`);
  console.log(JSON.stringify(profile, null, 2));
  // Human checkpoint: the owner must confirm before matching runs.
  const ok = (await rl.question(`\n${c.bold('Is this right? Confirm to look for programs (y/n):')} `)).trim().toLowerCase();
  rl.close();
  if (ok !== 'y' && ok !== 'yes') return console.log('Not confirmed. Nothing was matched.');
  await printMatch(await confirmAndMatch(fillProfile(profile), true, runOpts));
}

/** Fill required record fields the interview does not ask about. */
function fillProfile(p: DraftOwnerProfile): OwnerProfile {
  return {
    id: p.id ?? 'cli-profile', owner_id: p.owner_id ?? 'cli-owner', country: p.country ?? '', region: p.region ?? '', town: p.town ?? '',
    business_type: p.business_type ?? 'other', years_operating: p.years_operating ?? null, is_registered: p.is_registered ?? null,
    monthly_sales_local: p.monthly_sales_local ?? null, local_currency: p.local_currency ?? 'KES', worker_count: p.worker_count ?? null,
    amount_needed: p.amount_needed ?? null, purpose: p.purpose ?? '', has_bank_account: p.has_bank_account ?? null, has_mobile_money: p.has_mobile_money ?? null,
    languages: p.languages ?? ['en'], optional_traits: p.optional_traits ?? {}, uncertain_fields: p.uncertain_fields ?? [], updated_at: new Date().toISOString(),
    memberships: p.memberships ?? [], goals: p.goals ?? '',
  };
}

async function matchCmd() {
  let profile: OwnerProfile;
  const file = opt('profile');
  if (file) profile = fillProfile(JSON.parse(readFileArg(file)));
  else {
    const id = opt('owner') ?? 'o3';
    const owner = store.sampleOwners().find((o) => o.owner_id === id);
    if (!owner) throw new Error(`No sample owner "${id}". Try: ${store.sampleOwners().map((o) => o.owner_id).join(', ')}`);
    profile = owner.profile as OwnerProfile;
    if (!JSON_OUT) console.log(c.dim(`Sample owner ${owner.display_name}: ${owner.tagline}\n`));
  }
  await printMatch(await confirmAndMatch(profile, true, runOpts));
}

async function printMatch(r: Awaited<ReturnType<typeof confirmAndMatch>>) {
  out(r, () => {
    console.log(`\n${c.bold(`${r.matches.length} programs found`)} ${c.dim(`(run ${r.run_id})`)}`);
    for (const m of r.matches) {
      const p = store.program(m.program_id)!;
      const t = r.terms.find((x) => x.program_id === m.program_id);
      const label = p.type === 'grant' ? 'GRANT' : p.type === 'competition' ? 'PRIZE' : 'LOAN';
      console.log(`\n ${m.rank}. ${c.bold(p.name)} [${label}] ${m.status === 'qualifies' ? c.green('qualifies') : c.yellow('likely')}`);
      console.log(`    ${m.reason}`);
      console.log(c.dim(`    ${money(p.amount_min, p.currency)} to ${money(p.amount_max, p.currency)}${p.field_partner_name ? ` - apply through ${p.field_partner_name}` : ''}`));
      if (t) console.log(c.dim(`    Real yearly cost ${t.apr}% - ${money(t.payment_amount, p.currency)} ${t.payment_frequency} - total ${money(t.total_repaid_local, p.currency)}${t.warning_flags.length ? ` - warnings: ${t.warning_flags.join(', ')}` : ''}`));
    }
    if (r.follow_up_questions.length) console.log(`\n${c.bold('Questions that could change a result:')}\n - ${r.follow_up_questions.join('\n - ')}`);
    console.log(c.dim('\nSample data. This compares options; it is not financial advice.'));
  });
}

async function fineprintCmd() {
  const text = opt('text') ?? (opt('file') ? readFileArg(opt('file')!) : sample('offer-predatory.txt'));
  const currency = opt('currency') ?? 'KES';
  const sales = opt('sales') ? Number(opt('sales')) : null;
  const r = await finePrint(text, currency, opt('lang') ?? 'en', sales, runOpts);
  out(r.card, () => {
    const k = r.card;
    console.log(`\n${c.bold('What this really says')} ${c.dim(`(run ${r.run_id})`)}`);
    console.log(`  Money in your hand:  ${money(k.money_in_hand, currency)}`);
    console.log(`  Total you pay back:  ${money(k.total_repaid, currency)}`);
    console.log(`  Extra cost:          ${money(k.extra_cost, currency)}`);
    console.log(`  Real yearly rate:    ${k.yearly_rate === null ? 'Not stated' : `${k.yearly_rate}%`}`);
    if (k.computed.share_of_weekly_sales !== null) console.log(`  Share of weekly sales: ${k.computed.share_of_weekly_sales}%`);
    console.log('');
    for (const l of k.lines) {
      const mark = l.status === 'not_stated' ? c.yellow('?') : l.trap_flag ? c.red('!') : c.green('-');
      console.log(` ${mark} ${c.bold(l.checklist_item.replace(/_/g, ' '))}: ${l.plain_fact}${l.trap_flag ? c.red(`  [${l.trap_flag}]`) : ''}`);
      if (l.source_quote && l.source_quote !== l.plain_fact) console.log(c.dim(`     "${l.source_quote}"`));
    }
    console.log(`\n${c.bold('Ask before you sign:')}\n - ${k.questions_to_ask.join('\n - ')}`);
  });
}

async function scamCmd() {
  const text = opt('text') ?? (opt('file') ? readFileArg(opt('file')!) : sample('msg-scam-fee.txt'));
  const r = await scamCheck(text, opt('lang') ?? 'en', runOpts);
  out(r.report, () => {
    const color = r.report.rating === 'suspicious' ? c.red : c.yellow;
    console.log(`\n${c.bold('Is this real?')} ${color(r.report.rating.toUpperCase())} ${c.dim(`(run ${r.run_id})`)}`);
    console.log(`  ${r.report.explanation}`);
    for (const x of r.report.reasons) console.log(c.dim(`  - ${x.code}: ${x.detail}`));
  });
}

async function runsCmd() {
  const id = argv[1] && !argv[1].startsWith('--') ? argv[1] : undefined;
  if (id) {
    const r = store.getRun(id);
    if (!r) throw new Error(`No run ${id}`);
    return out(r, () => {
      console.log(`${c.bold(r.run.run_id)} ${r.run.kind} ${r.run.status} ${r.run.total_duration_ms}ms $${r.run.total_cost.toFixed(4)}`);
      for (const s of r.steps) console.log(`  [${s.agent_name}] ${s.status} ${s.duration_ms}ms ${s.tokens_used} tokens - in: ${s.input_summary} - out: ${s.output_summary}`);
    });
  }
  const runs = store.listRuns(20);
  out(runs, () => {
    for (const r of runs) console.log(`${r.run_id}  ${r.started_at.slice(0, 19)}  ${r.kind.padEnd(12)} ${r.status.padEnd(12)} ${r.path.join(' > ')}`);
    if (!runs.length) console.log('No runs yet.');
  });
}

async function evalCmd() {
  const only = opt('only');
  const live = !modelConfig().mock;
  const results: { id: string; kind: string; skipped?: string; passed: string[]; failed: string[]; error?: string }[] = [];
  for (const k of CASES.filter((x) => !only || x.kind === only)) {
    if (k.liveOnly && !live) {
      results.push({ id: k.id, kind: k.kind, skipped: 'needs a live model', passed: [], failed: [] });
      continue;
    }
    try {
      const r = await runCase(k);
      const checks = k.checks as { name: string; test: (r: unknown) => boolean }[];
      const passed = checks.filter((ch) => safe(() => ch.test(r))).map((ch) => ch.name);
      results.push({ id: k.id, kind: k.kind, passed, failed: checks.filter((ch) => !passed.includes(ch.name)).map((ch) => ch.name) });
    } catch (e) {
      results.push({ id: k.id, kind: k.kind, passed: [], failed: ['(case threw)'], error: (e as Error).message });
    }
  }
  const failedCount = results.reduce((s, r) => s + r.failed.length, 0);
  const passedCount = results.reduce((s, r) => s + r.passed.length, 0);
  out({ mode: live ? 'live' : 'mock', model: modelConfig().model || null, passed: passedCount, failed: failedCount, results }, () => {
    console.log(c.bold(`Eval in ${live ? `live mode (${modelConfig().model})` : 'mock mode'}\n`));
    for (const r of results) {
      if (r.skipped) {
        console.log(`${c.dim('SKIP')} ${r.id} ${c.dim(`(${r.skipped})`)}`);
        continue;
      }
      console.log(`${r.failed.length ? c.red('FAIL') : c.green('PASS')} ${r.id}`);
      for (const f of r.failed) console.log(c.red(`     x ${f}`));
      if (r.error) console.log(c.red(`     ${r.error}`));
    }
    console.log(`\n${passedCount} checks passed, ${failedCount} failed.`);
  });
  if (failedCount) process.exitCode = 1;
}

const safe = (f: () => boolean) => {
  try {
    return f();
  } catch {
    return false;
  }
};

async function runCase(k: EvalCase): Promise<unknown> {
  const quiet = { fast: true };
  switch (k.kind) {
    case 'fineprint':
      return (await finePrint(sample(k.file), k.currency, 'en', k.sales ?? null, quiet)).card;
    case 'scam':
      return (await scamCheck(sample(k.file), 'en', quiet)).report;
    case 'match': {
      const owner = store.sampleOwners().find((o) => o.owner_id === k.owner_id)!;
      return confirmAndMatch(owner.profile as OwnerProfile, true, quiet);
    }
    case 'profile':
      return profileTurn(k.messages, { owner_id: 'eval', id: 'eval' }, 'en', quiet);
  }
}

function help() {
  const lines = fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 16);
  console.log(lines.map((l) => l.replace(/^ \* ?/, '')).join('\n'));
}

const commands: Record<string, () => Promise<void> | void> = {
  status,
  chat: chatCmd,
  match: matchCmd,
  fineprint: fineprintCmd,
  scam: scamCmd,
  runs: runsCmd,
  eval: evalCmd,
  serve: async () => {
    await import('./index');
  },
  help,
};

(commands[cmd] ?? help)()
  ?.catch?.((e: Error) => {
    if (JSON_OUT) console.log(JSON.stringify({ error: e.message }));
    else console.error(c.red(`Error: ${e.message}`));
    process.exitCode = 1;
  });
