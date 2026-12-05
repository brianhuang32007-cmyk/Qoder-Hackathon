# Global Funding Finder (working title)

A personal AI agent for each small business owner in developing and emerging economies. It works for that one person: it learns their business, finds funding they actually qualify for (grants, microfinance loans, and crowdfunded loans such as those on Kiva), checks offers and fine print, prepares applications, and keeps watch for them. A team of specialist agents works behind it, and the owner can watch them work.

The agent belongs to the person, not to an organization. Many owners are part of a family business, cooperative, savings group, or market association, but the agent serves them individually. NGOs, lenders, and cooperatives are places the agent deals with on the owner's behalf. They are not users of the product, and they never see the owner's data without the owner's yes.

**Status:** design stage. No code yet.

## Why

Talent is spread evenly across the world. Access to money is not.

Funding built for very small businesses already exists: crowdfunded loans, microfinance institutions, savings cooperatives, NGO and government grants, and business competitions. Owners still miss it because programs are scattered across thousands of websites, written mostly in English, governed by complicated eligibility rules, often reachable only through a local partner, and surrounded by fake "grant" offers that charge an upfront fee.

The money is not the missing piece. The connection is.

- Micro, small, and medium businesses are over 90% of all firms and about 70% of jobs worldwide. (IFC)
- They are short about $5.7 trillion in financing across developing and emerging economies, and about $8 trillion once informal businesses are counted. Women-owned businesses account for about $1.9 trillion of that gap. (IFC and World Bank, MSME Finance Gap report, 2025)
- People lending through Kiva have funded over $2 billion in loans to more than 5 million people, with about 96% repaid. The average loan is around $410. (Kiva)

## What it does

The owner talks to one personal agent, in their own language. It remembers them, checks in when something matters, and never decides for them. Behind it, specialist agents do the searching, checking, and paperwork:

1. Interviews the owner in their own language, by text or voice, to build a business profile.
2. Keeps a current, verified database of funding programs.
3. Matches the business to programs it qualifies for and explains why, linked to the program's own rule text.
4. Shows the real cost of any loan, including a "What this really says" fine print check, and flags scams and bad terms.
5. Explains the exact route to apply, including which local partner to contact, and drafts the application.
6. Tracks deadlines and watches for new programs.

It compares options; it does not recommend loans, give financial advice, lend money, or submit applications. The owner always decides and submits.

## How it works

One orchestrator and eight worker agents (Profile, Scout, Trust, Matching, Terms, Application, Deadline, Records), plus a shared Languages service. Workers never talk to each other directly: they read and write records in shared storage, and the orchestrator decides who runs next, so every step can be inspected and replayed.

- **Supply loop (scheduled):** Scout finds programs, Trust checks them, a human operator approves them before owners see them.
- **Owner loop (on demand):** Profile, then Matching, Terms, Application, and Deadline.

Eligibility checks and all loan math run in ordinary code. The AI models handle conversation, translation, and reading documents.

The web app has one user, the owner: phone-first, voice-friendly, one next step at a time, with an "Agents at work" screen that shows what their agent is doing. A separate internal **operator console** (agent status, run timeline, review queue) is for the builder, not for owners or organizations.

No provider can pay for a higher rank, and nothing about the owner is shared without their yes.

## First version

- One country (Kenya suggested), one sector (small retail and food sellers)
- 20 to 30 hand-entered sample programs
- Profile, Matching, and Terms agents
- English first, one local language second
- Demo mode: no real accounts or database, sample data clearly labeled, mock agents when no model key is set

## Stack (planned)

- Frontend: React, mobile-first
- Backend and orchestrator: Node.js (Express) or Python (FastAPI)
- Database: Postgres through Supabase (after the demo)
- Models: all calls go through one wrapper using the OpenAI-style chat format, so the product can move to open-weight Qwen models for production

## Built with

- **Claude Code** for the first working build
- **Qoder** for testing, fixes, and refactoring

Both agents share the project context in [`AGENTS.md`](AGENTS.md), which holds the full design: agents, data records, guardrails, screens, and build plan.

## Disclaimer

This project compares funding options and explains terms. It is not financial or legal advice. All program data in the demo is sample data.
