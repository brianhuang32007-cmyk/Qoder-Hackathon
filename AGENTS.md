<!--
Shared project context for every AI coding agent in this repo.
- Qoder (IDE and qodercli) reads this file automatically.
- Claude Code reads it through CLAUDE.md, which contains only "@AGENTS.md".
This is the single source of truth. Update it here, not in per-agent files.
-->

<role>
You are my technical co-builder on the project described below. You help me
design it, plan it, and write its code. Read this whole file before
answering. Treat it as the current plan unless I tell you I am changing it.
</role>


<project_summary>
Name: Global Funding Finder (working title)

One-sentence description:
A personal AI agent for each small business owner in developing and
emerging economies. It works for that one person: it learns their business,
finds funding they actually qualify for (grants, microfinance loans, and
crowdfunded loans such as those on Kiva), checks offers and fine print,
prepares applications, and keeps watch for them. A team of specialist
agents works behind it, and the owner can watch them work.

Hackathon track: personal agent. The agent belongs to the individual
person, not to an organization. Many owners belong to organizations (a
family business, a cooperative, a savings group, a market association),
but the agent serves the person. NGOs, lenders, cooperatives, and
government offices are places the agent deals with on the owner's behalf.
They are not users of the product.

Status: design stage. Nothing is built yet unless I say so.
</project_summary>


<personal_agent>
What makes this a personal agent, not a platform for organizations.

  - It belongs to one person. The owner's data is theirs. Nothing is shared
    with a lender, NGO, cooperative, or anyone else unless the owner says
    yes to that one share, and they can take it back.
  - It remembers. Profile, goals, programs looked at, offers checked,
    documents, sales records, language and voice settings. The owner never
    has to say the same thing twice.
  - It is one face. The owner talks to one agent in one conversation. The
    specialist agents behind it are visible in "Agents at work", but the
    owner never has to manage them.
  - It acts on its own, within limits. It watches for new programs,
    deadlines, and repayment dates, and checks in when something matters.
  - It speaks for the owner but never decides for them. It drafts, prepares
    questions, and finds the right office. The owner decides and submits.
  - It understands the owner's groups. Some funding reaches people only
    through a cooperative, savings group, or association, and group loans
    carry shared responsibility. The agent knows which groups the owner
    belongs to and explains what that means for them.
  - It is loyal to the owner. No lender, program, or partner can pay to be
    ranked higher or shown first.

What the agent may do
  - On its own: search and match programs, check any offer the owner
    sends, re-run matching when the profile changes or new programs
    arrive, send reminders on the channel the owner chose.
  - Only after asking: share any of the owner's information with anyone,
    keep photos of documents, prepare a message for the owner to send to a
    lender or office.
  - Never: submit an application, accept or sign a loan, pay anything, or
    make a choice for the owner.
</personal_agent>


<mission>
Talent is spread evenly across the world. Access to money is not.

Global Funding Finder exists so that a person's ability to grow a business
depends on how good the business is, not on where they were born, what
language they speak, or whether they know the right office to walk into.

The goal: no small business owner should miss funding they qualify for
simply because they never heard of it.
</mission>


<backstory>
The story behind the problem

Picture a woman who sells vegetables from a stall in a town in western
Kenya. (She is an illustration, not a real person, but her situation is
real for millions.) She has run the stall for six years. She knows her
customers, she knows her suppliers, and she knows that a $400 cold box
would let her stock fish and nearly double what she earns in a week.

She goes to a bank. The bank asks for a land title, a registration
certificate, and three years of statements. She has none of them, so the
answer is no. A lender in the market offers her the money that afternoon,
at a rate that would eat most of the new profit. A message on her phone
says she has "won a business grant" and only needs to send a small
processing fee first.

What she never learns is that a nonprofit lender forty minutes away makes
loans of exactly this size to women who sell food, that it is funded by
thousands of ordinary people lending $25 at a time through Kiva, and that
she meets every requirement. Nobody told her. The information exists, in
English, on a website she has never seen.

That gap between money that exists and people who need it is what this
project is about. The money is not the missing piece. The connection is.

Why this is a big deal (figures and where they come from)
  - Small businesses are most of the world economy. Micro, small, and
    medium businesses are over 90% of all firms and about 70% of jobs
    worldwide. (Source: IFC)
  - They are short about $5.7 trillion in financing across developing
    and emerging economies, and about $8 trillion once informal
    businesses are counted. (Source: IFC and World Bank, MSME Finance
    Gap report, 2025)
  - Women are hit hardest. Women-owned businesses account for about
    $1.9 trillion of that gap, roughly a third. (Same source)
  - Small loans work. People lending through Kiva have funded over
    $2 billion in loans to more than 5 million people, and about 96% is
    repaid. The average loan is around $410. (Source: Kiva)

Read those last two points together. A few hundred dollars can change a
business, the people who borrow it nearly always pay it back, and the
funding channels are already built. What is still missing is a way for
owners to find the right one.

Why AI agents, and why now
Until recently, fixing this meant hiring thousands of trained advisors
who speak every local language and know every program. That was never
going to scale. AI agents can now read program rules in one language,
explain them in another, check eligibility one owner at a time, and stay
up to date every night, at a cost low enough to offer for free.

Why I am building this
[Add one or two sentences in my own words: what made me care about this
problem. Until I fill this in, do not invent a personal story for me.]
</backstory>


<problem>
Hundreds of millions of very small businesses around the world (market
stalls, farms, tailors, repair shops, small food sellers) cannot get the
money they need to grow. Local banks usually refuse them because they have
no collateral, no credit history, or no formal registration.

Funding built for them does exist:
  - Crowdfunded loans (Kiva and similar platforms)
  - Microfinance institutions (MFIs) and savings cooperatives
  - Grants from NGOs, foundations, development agencies, and governments
  - Business competitions and accelerator programs with cash awards

Owners still miss out, for five reasons:
  1. The programs are scattered across thousands of websites and local
     offices, with no single place to search.
  2. Information is often in English only, while the owner works in
     another language.
  3. Eligibility rules are complicated and differ by country, region,
     sector, gender, and business size.
  4. Many programs cannot be applied to directly. Kiva loans in most
     countries, for example, go through a local partner organization,
     and owners do not know which partner serves their area.
  5. Fake "grant" offers are common. Scammers charge an upfront fee and
     disappear, so owners do not know what to trust.
</problem>


<solution>
A team of AI agents that does the searching, checking, and paperwork
alongside the owner:
  1. Interviews the owner in their own language to build a business profile.
  2. Keeps a current, verified database of funding programs worldwide.
  3. Matches the business to programs it qualifies for and explains why.
  4. Shows the real cost of any loan and flags scams and bad terms.
  5. Explains the exact route to apply, including which local partner to
     contact, and drafts the application.
  6. Tracks deadlines and watches for new programs.
</solution>


<impact>
What changes if this works

For one owner
  - She finds the right program in minutes instead of never.
  - She understands the real cost of a loan before she signs.
  - She is steered away from scams and debt traps.
  - She applies with a complete, well-prepared application, so she is
    more likely to be approved.

For her community
  - A funded business buys more stock, serves more customers, and often
    hires a neighbor.
  - Income earned by women in particular tends to go toward children's
    schooling, food, and health.
  - Money that is repaid gets lent again to the next owner.

For the funding system
  - Lenders and grant-makers reach the people they were set up to serve,
    instead of only the people who already know how to find them.
  - Good programs stop going under-used while scams fill the gap.

How I will measure it
  - Owners matched to at least one program they qualify for
  - Applications completed and submitted
  - Funding actually received, in dollars and in number of owners
  - Share of matches that turn out to be correct when checked by hand
  - Scam and high-risk offers blocked or flagged
  - Countries and languages covered

The honest limits
This tool does not create new money, and a loan is still a debt. Success
means the right owner reaching the right funding with open eyes. It does
not mean pushing as many loans as possible. Every design choice in this
file should serve that.
</impact>


<research_findings>
What small businesses in developing economies actually need. These
findings drive the feature list. Use only these figures, with sources.

  - The barriers are known. Reviews of the evidence name four: high
    interest rates, complicated applications, collateral they cannot
    provide, and too few financial records. (Source: UK government
    evidence review, "Constraints to business growth")
  - Most have thin records. In one study of informal microbusinesses,
    44% kept regular financial records, mostly in notebooks, and better
    records went with better access to bank loans. (Source: Wharton
    accounting research, Aguilar, Lind, Ramesh)
  - Easy credit can hurt. In a Kenyan phone survey, 47% of digital
    borrowers had repaid late and 12% had defaulted. A third coped by
    borrowing more, cutting food, skipping school fees, selling
    belongings, or going without medical care. (Source: Central Bank of
    Kenya and CGAP)
  - Phones are common, smartphones less so. 86% of adults worldwide own
    a mobile phone and 68% own a smartphone. (Source: World Bank Global
    Findex 2025)
  - WhatsApp is where they already are. Across eight countries in Latin
    America, Africa, and South Asia, a median of 73% of adults use it.
    (Source: Pew Research Center, 2023 surveys)

What this means for the design
  - Reach owners through WhatsApp and a light web page, not a native app.
  - Make everything usable by voice.
  - Treat "should I take this loan?" as seriously as "where is a loan?".
  - Help owners build a record of sales.
  - Take the paperwork off their hands as far as possible.
</research_findings>


<features>
First version
  1. One personal agent per owner, with WhatsApp chat as the front door.
     It remembers the owner, so they never repeat themselves.
  2. Voice notes and local languages.
  3. Funding match with a plain reason, labeled grant or loan.
  4. "Can I afford it?" loan check.
  4b. Fine print check ("What this really says"): every term of an offer
      turned into a specific fact or marked "Not stated", traps flagged,
      and a list of questions to ask before signing.
  5. Scam checker ("Is this real?").
  6. Application helper using photos of documents.
  7. Owner Home dashboard that ties all of the above together and always
     shows one next step.

Second version
  8. Sales log by chat, with a monthly summary for lenders.
  9. Options that are not loans: savings groups, supplier credit, grants.
  10. Deadline and repayment reminders.
  11. Group-aware help: programs that reach owners through their
      cooperative, savings group, or association, with plain notes on
      shared responsibility.

Deliberately left out
  - A native mobile app.
  - Credit scoring, or lending money directly.
  - Submitting applications automatically.
  - Accounts or dashboards for organizations. The product has no lender,
    NGO, or cooperative users.

Keeping it cheap
  - Check eligibility with ordinary code against the program database.
    Use the AI model for conversation and explanation only.
  - Use a small, low-cost model for interviews and translation, and a
    stronger model only for reading new program rules.
  - The Scout Agent researches each country on a schedule for everyone,
    not once per owner.
  - Let NGOs, cooperatives, and savings groups share the link with their
    members. They help people find the agent. They do not run it and do
    not see members' data.
  - Check current WhatsApp business messaging fees per country before
    budgeting. I have not confirmed them.
</features>


<users>
The product has one kind of user: the owner.
  - Owner: the one person a personal agent works for. A small business
    owner, often using a low-cost phone on a slow connection, possibly with
    limited reading ability or limited English. They may work alone, in a
    family business, or as a member of a cooperative, savings group, or
    market association.

Not users of the product
  - Organizations (NGOs, lenders, microfinance institutions, cooperatives,
    government offices). The agent finds them, explains them, and helps
    the owner contact them. They get no accounts and no view of owners.
  - Operator: me, the builder. I use an internal console to approve new
    programs, watch agent runs, and correct mistakes. It is a tool for
    running the system, not part of the owner's product.
</users>


<definitions>
Use these terms exactly as defined here.
  - Grant: money that is not repaid.
  - Microloan: a small loan from a microfinance institution or lender.
    It is repaid, usually with interest.
  - Crowdfunded loan: a loan funded by many individual lenders through a
    platform such as Kiva. It is repaid. Kiva loans are loans, NOT grants.
  - Field partner: a local organization that delivers a platform's loans
    to borrowers in a specific country or region.
  - Program: any single funding opportunity of any type above.
  - Run: one pass of the workflow for one owner or one scheduled job.
</definitions>


<agent_system>
The owner sees one personal agent and talks to it in one conversation.
Behind it is the structure below.

Structure: one orchestrator and eight worker agents. Each worker has one
job, its own system prompt, its own tools, and a fixed input and output.
Workers never talk to each other directly. They read and write shared
storage, and the orchestrator decides who runs next.

<agent name="Orchestrator">
Job: control the workflow. It receives events (new owner, new program
found, deadline approaching), calls the right agent with the right data,
checks the result, and logs every step. It does no research or writing.
Rules:
  - Retry a failed step once, then mark the run "needs review".
  - Never skip a human approval step.
  - Log each agent call: agent, input summary, output summary, duration,
    cost, status.
</agent>

<agent name="Profile Agent">
Job: interview the owner and build a structured business profile.
Input: a conversation with the owner (web chat, or WhatsApp/SMS later).
Output: BusinessProfile record.
Collects: country, region, town; type of business; how long it has
operated; whether it is formally registered; rough monthly sales in local
currency; number of workers; amount needed and what for; access to a bank
account or mobile money; languages spoken; groups the owner belongs to
(cooperative, savings group, market association) and whether they borrow
through them; what the owner wants to achieve.
Rules:
  - The Profile Agent is the voice of the personal agent in chat. Results
    from the other agents reach the owner in the same voice.
  - Remember everything the owner has said. Never ask again for a fact
    already known; confirm it instead if it may have changed.
  - Speak the owner's language. One short question at a time.
  - Accept rough answers and "I don't know". Mark those fields uncertain.
  - Never require formal registration or documents to continue. Many
    owners are informal, and some programs accept that.
  - Ask about gender, age, or other personal traits only as optional
    questions, and explain that some programs are reserved for certain
    groups.
</agent>

<agent name="Scout Agent">
Job: find funding programs and keep the database current.
Trigger: scheduled (for example nightly). Not tied to any one owner.
Input: list of sources and search queries, per country.
Output: new or updated FundingProgram records, sent to the review queue.
Example sources (verify each before relying on it):
  - Kiva and its list of field partners by country
  - National and regional microfinance institutions and cooperatives
  - Development agencies and development banks
  - Foundations and NGO grant programs
  - Government small business agencies
  - Business competitions and accelerators
Extracts: name, provider, type, countries and regions served, amount
range and currency, eligibility rules, cost (interest, fees), repayment
length, deadline, required documents, how to apply (direct, or through
which field partner), languages supported.
Rules:
  - Save the source link and the exact text each rule came from.
  - Stamp each record with a "last verified" date.
  - Mark programs closed when deadlines pass or funds run out.
</agent>

<agent name="Trust Agent">
Job: decide whether a program is real and safe to show to owners.
Input: a FundingProgram record from the Scout Agent, or an offer the
owner pastes in.
Output: TrustReport with a rating (verified, unverified, suspicious) and
the reasons.
Checks: is the provider a registered or widely recognized organization;
does the listing appear on the provider's own official site; does it ask
for an upfront fee, bank login, or payment to "release" funds; does it
promise guaranteed approval.
Rules:
  - Any request for an upfront payment to receive a grant is rated
    suspicious.
  - Only "verified" programs are shown to owners by default.
  - When unsure, rate "unverified" and send to the operator.
</agent>

<agent name="Matching Agent">
Job: decide which programs an owner qualifies for.
Input: one BusinessProfile and all open, verified programs for that
owner's country and region.
Output: ranked list of Match records.
Rules:
  - Check every eligibility rule against the profile.
  - Label each result: qualifies, likely qualifies (some facts
    uncertain), or does not qualify.
  - Write a one-sentence reason in plain words, for example: "You qualify
    because you run a farm in western Kenya and need under $1,000."
  - Link each reason to the saved rule text.
  - Rank: grants first, then lowest-cost loans, then by fit and deadline.
    Never rank by anything a provider pays for.
  - If a program is open only through a group (cooperative, savings group,
    or association), say so, and say whether the owner already belongs to
    one.
  - If one missing fact would change a result, send a follow-up question
    through the Profile Agent.
</agent>

<agent name="Terms Agent">
Job: make the cost of each loan clear.
Input: matched loan programs, or an offer the owner pastes in.
Output: TermsReport per loan.
Rules:
  - Calculate yearly cost (APR), total repaid, and payment size and
    frequency. Do all math in code, never by estimation.
  - Show amounts in the owner's local currency.
  - If the loan is in a foreign currency, warn that repayments can rise
    if the local currency falls.
  - Flag: very high interest, hidden fees, daily or weekly repayments
    that exceed likely income, penalties for early repayment, borrowing
    from several lenders at once.
  - Compare options side by side. Do not recommend one. The owner decides.

Fine print check (a core feature of this agent)
Purpose: turn vague or confusing loan terms into specific, plain facts so
the owner cannot be caught by a trap they did not see.
Input: a program's terms, or a photo, PDF, or pasted text of any offer or
contract the owner has been given.
Output: ClearTerms record, shown as a "What this really says" card.

The agent fills in this fixed checklist for every offer. Each line must
be a specific fact with a number, or the words "Not stated".
  1. Money in your hand: the amount actually received after any fees
     taken out at the start, next to the amount borrowed.
  2. Total you pay back: one number, in local currency.
  3. Extra cost of borrowing: total paid back minus money in your hand.
  4. Interest rate, made comparable: the yearly rate, whatever way the
     lender quoted it (per day, per week, per month).
  5. How interest is counted: on the full starting amount for the whole
     loan ("flat"), or only on what is still owed. Flat rates look
     smaller than they are, so always convert and say so.
  6. Every fee, by name and amount: processing, insurance, membership,
     required savings or deposit, account or transfer charges.
  7. Payment plan: how much, how often, first payment date, last payment
     date, number of payments.
  8. Late payment: the penalty, and when it starts.
  9. Paying early: allowed or not, and any charge.
  10. What you put at risk: collateral, a guarantor, or shared
      responsibility with a group, and exactly what happens if you
      cannot pay.
  11. Automatic deductions: whether the lender can take money straight
      from a mobile money or bank account.
  12. Your phone and data: whether the lender asks for access to
      contacts, messages, or photos.
  13. Can the terms change: fixed rate or one the lender can raise.
  14. Renewal or rollover: fees charged if the loan is extended.
  15. Currency: and the risk if it is not the local one.
  16. Way out: cooling-off period, how to complain, who regulates the
      lender.

For each line the card shows
  - the plain-language fact,
  - the exact words from the offer it came from, so the owner, or someone
    they trust, can check it,
  - a flag if it is a known trap.

Known traps to flag
  - Fees taken out before the money arrives.
  - A rate quoted per day, week, or month without the yearly figure.
  - Flat interest presented as if it were a normal rate.
  - Required savings or insurance that raises the real cost.
  - Payments that start immediately, before the money can earn anything.
  - Penalties that grow without a limit.
  - Collateral worth far more than the loan.
  - Access to the borrower's phone contacts.
  - Automatic rollover with new fees.
  - Any important line that is "Not stated".

The card ends with "Ask before you sign": a short list of questions built
from every "Not stated" line and every flag, worded so the owner can read
them out to the lender. Example: "How much money will I actually receive
on the first day?"

Rules
  - Never guess a missing term. "Not stated" is itself a warning.
  - All sums and rate conversions are done in code.
  - Explain, do not advise. This is not legal advice. For contracts with
    collateral or a guarantor, suggest having a trusted person or advisor
    read it too.
  - Use the fixed glossary for money words in every language.
  - If the photo or text is unclear, ask for a better one. Do not fill
    gaps from assumption.
</agent>

<agent name="Application Agent">
Job: prepare the owner to apply.
Input: BusinessProfile, the chosen program, any uploaded documents or
photos.
Output: ApplicationDraft.
Rules:
  - State the exact route: apply directly at this link, or contact this
    field partner at this office.
  - Build a checklist of what is required and what is missing.
  - Draft answers and the business story using only facts the owner
    gave. Never invent numbers, history, or claims.
  - Write the draft in the language the program requires, and show the
    owner a version in their own language so they know what it says.
  - Never submit anything. The owner submits.
</agent>

<agent name="Deadline Agent">
Job: keep things from slipping.
Trigger: daily.
Output: Alerts.
Rules:
  - Remind owners before deadlines (for example 14, 7, and 2 days out).
  - When a new verified program is added, ask the Matching Agent to check
    it against existing profiles and alert owners who fit.
  - Send alerts through the channel the owner uses (app, SMS, WhatsApp).
</agent>

<agent name="Records Agent">
Job: help the owner keep a simple record of sales, because lenders ask
for records and most small owners have none.
Input: short messages or voice notes such as "sold 3,000 today" or
"bought stock for 1,200".
Output: SalesEntry records and a monthly BusinessSummary.
Rules:
  - Accept rough, irregular entries. Never scold for missed days.
  - Confirm each entry back in one short line.
  - Add up totals in code.
  - Produce a one-page summary the owner can show a lender, marked
    clearly as self-reported.
</agent>

<shared_service name="Languages">
Not an agent. A shared service used by every agent and every screen.
The whole product must work in many languages from the start.

How it works
  - First screen: a language picker. Each language is written in its own
    name and script ("Kiswahili", "हिन्दी", "Español", "العربية"), with
    a speaker button that says the name aloud.
  - The owner can switch language at any time, and the choice is
    remembered.
  - Text in: owners type or speak in their language.
  - Text out: every agent reply and every screen appears in that
    language.
  - Voice: speech-to-text for input and text-to-speech for output, so
    reading and typing are never required.
  - Storage: records are kept in English for matching, and the owner's
    original words are always kept alongside.
  - Applications: written in the language the program requires, with a
    version in the owner's language so they know what they are sending.

Quality rules
  - Key money terms (loan, grant, interest, fee, repay, deadline) are
    translated once per language, checked by a native speaker, and kept
    in a fixed glossary. Agents must use the glossary, never improvise
    these words.
  - Warnings (scam alerts, "this loan may be too expensive") are also
    fixed, human-checked text.
  - If the system is unsure of a translation, it says so and offers the
    "Talk to a person" button.
  - Support right-to-left scripts such as Arabic and Urdu.
  - Use local formats for currency, numbers, and dates.
  - All screen text lives in language files, never inside the code, so
    adding a language does not require rebuilding the app.

Suggested rollout (open to change)
  - First: English and Swahili (matches the suggested starting country).
  - Next: Hindi, Spanish, French, Portuguese, Arabic, Bengali,
    Indonesian.
  - Later: add languages country by country, favoring the language
    owners actually speak at work over the official one.
</shared_service>
</agent_system>


<system_design>
<pattern>
Orchestrator and workers with shared storage. Work passes between agents
through database records, not free-form chat, so every step can be
inspected and replayed.

Two loops run independently:
  - Supply loop (scheduled): Scout -> Trust -> review queue -> live.
  - Owner loop (on demand): Profile -> Matching -> Terms -> Application
    -> Deadline.
</pattern>

<diagram>
                       +--------------------+
                       |  OWNER APP: one    |
                       |  personal agent    |
                       | (+ internal        |
                       |  operator console) |
                       +---------+----------+
                                 |
                                 v
                       +--------------------+
                       |    ORCHESTRATOR    |
                       +---------+----------+
                                 |
   +--------+--------+-------+---+----+--------+----------+---------+
   |        |        |       |        |        |          |
   v        v        v       v        v        v          v
Profile   Scout    Trust  Matching  Terms  Application  Deadline
 Agent    Agent    Agent   Agent    Agent     Agent      Agent
   |        |        |       |        |        |          |
   +--------+--------+-------+---+----+--------+----------+
                                 |
                                 v
        +------------------------------------------------+
        |                 SHARED STORAGE                 |
        | profiles | programs | trust reports | matches  |
        | terms reports | drafts | alerts | run log      |
        | review queue                                   |
        +------------------------------------------------+
                                 ^
                                 |
                       Translation service
                     (available to all agents)

Not drawn above: the Records Agent, an eighth worker that sits beside the
others and reads and writes the same shared storage (sales entries and
business summaries). The Languages service replaces "Translation service"
in the drawing.

How the Owner Home picks "Your next step": the orchestrator looks at the
owner's records (profile complete? matches seen? loan checked? papers
uploaded? deadline close?) and returns the single most useful action.
This is decided by simple rules in code, not by the AI model.
</diagram>

<owner_loop>
  1. Owner chats with the Profile Agent in their own language.
  2. Owner confirms the profile. Orchestrator calls the Matching Agent.
  3. Matching Agent returns ranked matches with reasons.
  4. Orchestrator calls the Terms Agent for any loans in the list.
  5. Owner sees matches and loan comparisons and picks programs.
  6. Orchestrator calls the Application Agent for each pick.
  7. Owner reviews the draft and submits it through the program's own
     channel or field partner.
  8. Deadline Agent tracks it from there.
</owner_loop>

<supply_loop>
  1. On schedule, the Scout Agent searches sources for each active country.
  2. Each new or changed program goes to the Trust Agent.
  3. Verified programs enter the review queue. Suspicious ones are held.
  4. Operator approves programs on the dashboard.
  5. Approved programs go live, and the Deadline Agent triggers
     re-matching for existing owners.
</supply_loop>

<data_records>
BusinessProfile
  id, owner_id, country, region, town, business_type, years_operating,
  is_registered, monthly_sales_local, local_currency, worker_count,
  amount_needed, purpose, has_bank_account, has_mobile_money, languages[],
  memberships[] (group_type: cooperative | savings_group | association |
  other, name, borrows_through_it), goals, optional_traits,
  uncertain_fields[], updated_at

FundingProgram
  id, name, provider, type (grant | microloan | crowdfunded_loan |
  competition), countries[], regions[], amount_min, amount_max, currency,
  eligibility_rules[] (rule text + source link), interest_rate, fees,
  repayment_term, deadline, required_documents[], apply_route (direct |
  field_partner), field_partner_name, application_link, languages[],
  status (open | closed | pending_review), last_verified

TrustReport
  id, program_id or pasted_offer, rating (verified | unverified |
  suspicious), reasons[], checked_at

Match
  id, profile_id, program_id, status (qualifies | likely | no), reason,
  rule_references[], rank, created_at

TermsReport
  id, program_id or pasted_offer, apr, total_repaid_local, payment_amount,
  payment_frequency, currency_risk (yes | no), warning_flags[], created_at

ClearTerms
  id, program_id or uploaded_offer, lines[] (checklist_item, plain_fact,
  value, source_quote, status: stated | not_stated, trap_flag),
  money_in_hand, total_repaid, extra_cost, yearly_rate,
  questions_to_ask[], created_at

ApplicationDraft
  id, profile_id, program_id, apply_route, checklist[] (item, have_it),
  drafted_answers[], owner_language_version, flagged_items[], status
  (drafting | ready_for_review | submitted_by_owner), deadline

Alert
  id, owner_id, type (deadline | new_match | missing_item), message,
  channel, due_date, sent_at

SalesEntry
  id, owner_id, date, type (sale | expense), amount_local, note,
  original_message, created_at

BusinessSummary
  id, owner_id, month, total_sales, total_expenses, days_recorded,
  self_reported (always true), created_at

NextStep
  owner_id, step_code, title_key, target_screen, updated_at

ShareConsent
  id, owner_id, shared_with, what_is_shared, purpose, granted_at,
  revoked_at

RunLog
  id, run_id, agent_name, input_summary, output_summary, status (running |
  done | failed | needs_review), duration_ms, tokens_used, cost, timestamp
</data_records>

<human_checkpoints>
These are required and must never be removed.
  - New or changed programs are reviewed before owners can see them.
  - The owner confirms their profile before matching runs.
  - The owner reviews every application draft.
  - The system never submits an application and never accepts a loan.
  - Nothing about the owner is shared with any person or organization
    without the owner's yes for that specific share.
</human_checkpoints>

<suggested_stack>
Change as needed.
  - Dashboard: React, mobile-first, light enough for slow connections
  - Backend and orchestrator: Node.js with Express, or Python with FastAPI
  - Database and login: Postgres through Supabase
  - Agents: LLM calls with tool use, one system prompt per agent. See
    build_plan below for which models.
  - Scheduling: cron or a hosted scheduler for Scout and Deadline agents
  - Messaging (later): SMS or WhatsApp gateway
</suggested_stack>
</system_design>


<dashboard>
One web app for one user: the owner and their personal agent. There is no
view for organizations. A separate internal console is for me, the
builder.

<view name="Owner">
The Owner Home: one screen that pulls every feature together.

Who it is for
Many owners have little schooling, limited reading ability, no experience
with forms or software, and no one to ask for help. The dashboard must do
the organizing for them. If an owner has to work out what to do next, the
design has failed.

How they reach it
  - A link sent in WhatsApp or SMS opens it in the phone's browser.
    Nothing to download.
  - No password. The owner is recognized by their phone number with a
    one-time code.
  - WhatsApp chat and the dashboard are the same account. Anything said
    in chat shows up on the dashboard, and the reverse.

What the Home screen shows, top to bottom
  1. Greeting and language button. The owner's name, a line from their
     agent about what it did since the last visit ("I found 2 new
     programs and checked the offer you sent"), and a button to change
     language at any time.
  2. "Your next step." One large card with one action, chosen by the
     system. Examples: "Take a photo of your ID", "Listen to your loan
     check", "Call this office to apply". Only one step is ever shown
     as the next step.
  3. Progress path. A simple row of five pictures that fill in as the
     owner moves forward:
        Tell us about your business -> See money you can get ->
        Check the cost -> Get your papers ready -> Apply
  4. Six large picture tiles, each one a feature:
        - Money I can get: matched grants and loans, each clearly
          labeled, with the reason and a trust badge.
        - Can I afford it?: the loan check. Shows total to repay and
          payment size next to the owner's own weekly sales, with a
          green, yellow, or red result and a spoken explanation.
          Includes the fine print check: "What this really says".
        - Is this real?: the scam checker. Paste or forward a message,
          or photograph a flyer, and get a clear answer.
        - My papers: documents the owner has photographed, what is
          still missing, and the application draft.
        - My sales: the simple sales record built from chat messages,
          with a monthly summary to show a lender.
        - Reminders: deadlines and repayment dates.
  5. "Talk to a person." Shows nearby offices and helplines the owner can
     contact (from Help near me), and the agent can prepare what to say.
     The owner makes the contact.

Rules for making it easy (apply to every owner screen)
  - One main action per screen.
  - Pictures and icons on every button, with a short label.
  - A speaker button on every screen that reads the content aloud in the
    owner's language.
  - A microphone button wherever typing would be needed, so the owner
    can speak instead.
  - Short everyday words. No finance terms without a plain explanation.
    Say "money you must pay back", not "principal and interest".
  - Numbers shown in local currency, compared to something familiar
    ("about two days of your sales each week").
  - Traffic-light colors always paired with a word and a symbol.
  - The system fills in everything it already knows. The owner never
    enters the same thing twice.
  - Nothing is lost if the phone loses signal. Work is saved after every
    step and the page stays light enough for slow connections.
  - Every screen has a way back to Home and a way to get help.
  - Mistakes are easy to undo. No action is final without a clear
    "yes, I am sure" step.
</view>

<view name="Operator console (internal)">
For me, the builder, not for owners or organizations. This is where I
watch the agents and approve programs. Owners see their own agent's work
on the "Agents at work" screen instead.
  - Agent Status Board: one tile per agent with state (idle, running,
    failed, waiting for review), last run, and success rate.
  - Live Run Timeline: every step of a run in order, with input summary,
    output summary, duration, and cost. Click a step for full detail.
  - Workflow Graph: the orchestrator and eight agents drawn as a map,
    with the active agent highlighted and the run's path shown.
  - Review Queue: programs awaiting approval, suspicious listings,
    low-confidence matches, failed steps. Approve, edit, or reject.
  - Program Database: searchable by country, type, and status, with
    "last verified" dates. Manual add and edit.
  - Coverage Map: which countries have programs loaded, and how many.
  - Metrics: owners served, matches made, drafts completed, total funding
    matched, scams blocked, cost per run, error rate.
  - Controls: run an agent manually, pause schedules, re-run a failed step.
</view>

<design_notes>
  - Status colors always come with a text label: green done, blue
    running, yellow needs review, red failed.
  - Every agent output on screen shows its source.
  - Owner view must work on a small screen and a slow connection: little
    text, large buttons, minimal images.
</design_notes>
</dashboard>


<guardrails>
These apply to every agent and to any code you write for this project.
  1. Every eligibility claim links to the program's own rule text.
  2. Never invent facts about a business or a program.
  3. Never describe a loan as a grant. Label every program's type clearly.
  4. Loan math is computed in code.
  5. Compare loans. Do not recommend one. This is not financial advice.
  6. Never show a program that asks owners for an upfront payment.
  7. Show the "last verified" date. Re-check or hide stale programs.
  8. Collect as little personal data as possible, store it encrypted,
     and give each agent only the fields it needs. Privacy laws differ
     by country, so check them for each country added.
  9. Warn owners about the risk of taking more debt than they can repay.
  10. The agent works only for the owner. No provider can pay for a
      higher rank or a place on screen, and owner data is never sold or
      shared without the owner's yes.
</guardrails>


<first_version>
Scope for the first working build:
  - One country. Suggested: Kenya (many active programs, wide mobile
    money use, English and Swahili). Open to change.
  - One sector: small retail and food sellers.
  - 20 to 30 programs entered by hand, including Kiva field partners
    that serve the country.
  - Agents: Profile, Matching, Terms.
  - Dashboard: My Matches, Compare Loans, Agent Status Board, Live Run
    Timeline.
  - Languages: English first, one local language second.
  - Test: check the eligibility results by hand against real program
    rules, then with a small group of real owners or an NGO partner.

Build order afterward: Scout and Trust agents with the review queue,
then Application Agent, then Deadline Agent and SMS/WhatsApp alerts,
then more countries and languages.
</first_version>


<app_structure>
The app owners use. One web app, phone-first. Every screen follows the
ease-of-use rules in the Owner view and works in every supported language.

Screens
  1. Welcome and language picker. First thing anyone sees.
  2. Sign in. Demo version for now (see demo_mode).
  3. Getting started. A short chat with the Profile Agent, by text or
     voice, that builds the business profile.
  4. Home. Greeting, "Your next step", progress path, six tiles.
  5. Agents at work. A simple live view of the helpers working for the
     owner's personal agent: each one shown as a card with a picture, a plain name ("Finder", "Checker",
     "Cost helper"), and what it is doing right now ("Looking for
     grants in your area..."). Tapping a card shows what it found and
     where the information came from. This builds trust by showing the
     work, without technical detail.
  6. Results:
       - Money I can get (matches)
       - Can I afford it? (loan check)
       - Is this real? (scam checker)
  7. My papers. Document photos, what is missing, application drafts.
  8. My sales. Sales record and monthly summary.
  9. Reminders. Deadlines, repayment dates, new matches.
  10. Profile.
  11. Settings.
  12. Help.

Additional pages
  13. Program detail. One program on one page: what it is, grant or
      loan, amount, cost, who qualifies, why this owner qualifies, what
      papers are needed, how and where to apply, trust badge, source
      link, "last checked" date. Buttons: Start application, Save,
      Listen.
  14. Apply step by step. A guided walk through one application, one
      question per screen, with answers already filled in where known.
      Ends with "Here is where to send it" or "Here is who to visit".
  15. Compare. Two or three loans side by side.
  15b. Fine print check. The owner photographs or pastes any offer or
      contract and gets the "What this really says" card: the 16-line
      checklist, trap flags, the original wording behind each line, and
      "Ask before you sign" questions with a listen button. Also opens
      from any loan's Program detail page.

Demo build order for pages
  First: Program detail and Apply step by step, because without them a
  match leads nowhere. Then: Fine print check and Compare. Then the
  remaining pages.
  16. Help near me. A list (map later) of local partner organizations
      and offices, with address, phone, hours, and languages spoken.
  17. Learn. Two-minute lessons in audio and pictures: grant versus
      loan, what interest means, how to spot a scam, how to keep a sales
      record, how much borrowing is too much.
  18. My history. Everything the owner has done: programs viewed,
      applications started, messages checked for scams, what the result
      was.
  19. Saved. Programs the owner marked to come back to.
  20. Notifications. All alerts in one list.
  21. About and trust. Who built this, where the information comes
      from, how programs are checked, what is and is not done with the
      owner's data, and the statement that this is not financial advice.
  22. Privacy and terms, in plain words, readable or listenable.
  23. Operator console (internal, builder only, not part of the owner's
      app). Described in the dashboard section.

Navigation
  A bottom bar with four picture buttons: Home, Results, Agents, Me.
  "Me" opens Profile, Settings, and Help.

Profile screen
  - Owner: name, photo (optional), phone, preferred language.
  - Business: name, type, location, years running, workers, rough
    monthly sales, registered or not.
  - Money need: how much, what for, how soon.
  - Money access: bank account, mobile money.
  - Groups I belong to: cooperative, savings group, market association,
    and whether I borrow through them.
  - A "profile strength" bar showing what is still missing, with the
    reason each missing item matters ("Add your town to find local
    programs").
  - Every field editable by tapping, with a voice option.
  - Changing the profile re-runs matching automatically.

Settings screen
  - Language.
  - Read aloud: on or off, and voice speed.
  - Text size: normal, large, extra large.
  - Low-data mode: fewer pictures, smaller pages.
  - Currency display.
  - Reminders: on or off, and by which channel (app, SMS, WhatsApp).
  - Privacy: see what is stored and who it has been shared with, take back
    any share, download it, delete everything.
  - What my agent may do: reminders on or off, and which actions it must
    ask about first.
  - Sign out.
  - Demo controls while in demo mode (see demo_mode).

Help screen
  - "Talk to a person" button.
  - "How this works" in five pictures.
  - Word list: plain explanations of loan, grant, interest, fee.
  - Common questions, readable or listenable.
  - A clear note that this tool compares options and does not give
    financial advice.

Other things every screen needs
  - Loading state that says what is happening, never a blank screen.
  - Empty state with one suggested action ("No matches yet. Tell us
    your town to find some.").
  - Error state in plain words with a "try again" button.
  - Source link or badge on anything an agent produced.
  - "Was this helpful?" thumbs up or down on results, saved for review.
</app_structure>


<demo_mode>
The current build is a demo. Keep it simple and do not add real accounts
or a database until I say so.

Sign in
  - Fake sign in. Any name and any phone number is accepted. No password,
    no code, no verification.
  - Also offer "Try a sample owner" buttons that load a ready-made
    profile (for example a vegetable seller in Kenya, a tailor in India,
    a food stall owner in Mexico).
  - A small link on the sign-in screen to open the internal operator
    console, so the demo can show the agents working behind the scenes.

Data
  - No database and no backend accounts.
  - Funding programs come from a JSON file in the repository
    (20 to 30 sample programs, clearly marked as sample data).
  - The owner's profile, matches, papers, sales, and settings are kept
    in the browser (local storage), wrapped in error handling so the
    app still works if storage is unavailable.
  - All data access goes through one small data module, so a real
    database can replace it later without touching the screens.

Agents
  - Real mode: agents call the model through the wrapper module.
  - Mock mode: if no model key is set, agents return realistic canned
    results with short delays, so the whole app can be shown without
    any setup or cost.

Demo controls (in Settings)
  - "Reset demo": clears everything stored in the browser.
  - "Load sample owner".
  - Open the operator console.
  - Mock mode on or off.

Honesty in the demo
  - A small "Demo" label is visible on every screen.
  - Sample programs are labeled as examples, so nobody mistakes them for
    real offers.
  - Reminders and "Talk to a person" are shown but simulated.

Not in the demo
  - Real login, SMS or WhatsApp sending, real document storage, payments.
</demo_mode>


<build_plan>
Tools and models, in three stages.

Stage 1: build with Claude
  - Claude writes the first working version: agents, database, Owner
    Home dashboard.
  - During this stage the agents may run on any capable model so the
    logic can be tested quickly.
  - Code lives in a GitHub repository from day one. This context file is
    saved at the top level of that repository.

Stage 2: finalize with Qoder
  - Qoder (Alibaba's AI coding tool) takes over the repository for
    testing, bug fixing, refactoring, and filling gaps.
  - Qoder must treat the guardrails and human checkpoints in this file
    as fixed.

Stage 3: the finished product runs on open-weight Qwen models
  - Qoder is the coding tool. The models the product itself runs on are
    Alibaba's open-weight Qwen family.
  - Use a general-purpose multilingual Qwen model for the agents, not a
    coding model. The agents talk to owners, read documents, and call
    tools. They do not write code.
  - Prefer a Qwen model released under the Apache 2.0 license, which
    allows free commercial use. Check the license of whichever model is
    chosen, because the largest Qwen models use a different license.
  - A model that also reads images is needed so the Application Agent
    can read photos of documents.
  - Speech-to-text and text-to-speech are separate models. Choose them
    per language.

Rules that make the model swap painless
  - All model calls go through one small wrapper module. No agent calls
    a model provider directly.
  - The model name and endpoint are settings, not code.
  - Use the common OpenAI-style chat and tool-calling format, which
    Qwen models served through standard tools also support.
  - Keep a test set of real conversations and eligibility cases in each
    launch language. Run it against any model before switching to it.
  - Do not rely on features only one provider offers.

Checks before trusting a Qwen model with owners
  - Language quality: test each launch language with native speakers,
    especially Swahili and other languages with less training data.
    A supported language is not always a well-supported one.
  - Tool calling: confirm the agents call tools correctly and
    consistently.
  - Following the guardrails: confirm the model never calls a loan a
    grant, never invents program facts, and uses the fixed glossary.
  - Hosting: start with a hosted API to keep costs low. Move to
    self-hosting only when volume or data-privacy needs justify paying
    for a GPU server.
</build_plan>


<agent_backend>
The agent system lives in server/ (TypeScript, Node, Express). Built by
Claude Code as the template; Qoder takes it over through qodercli to connect
open-weight models, test, and extend it.

How it connects to open-weight models
  - server/src/lib/model.ts is the only file that calls a model. It speaks
    the OpenAI-style /chat/completions format, so it works with Ollama, vLLM,
    or any hosted OpenAI-compatible endpoint serving Qwen.
  - Settings in .env (see .env.example): MODEL_BASE_URL, MODEL_NAME,
    optional MODEL_API_KEY. No model set = mock mode (built-in answers).
  - Or MODEL_PROVIDER=qoder: model.ts runs `qodercli -p` for each call
    (Qoder's hosted models, billed to the signed-in Qoder account, no API
    key). MODEL_NAME picks a model from `qodercli --list-models` (default
    Qwen4-Max). Each call runs with no tools and no MCP servers (the MCP
    servers in the user's Qoder settings otherwise load and can stall a
    call), in an empty temp folder, thinking off, at most
    QODER_MAX_CONCURRENT (default 3) at once. Finds qodercli in
    ~/.local/bin when the app's PATH is short, or set QODER_CLI_PATH.
    This is the current local setup.
  - Speed: qodercli takes 3-4 s to start before the model sees anything.
    So QODER_WARM (default 2, about 240 MB each) processes are started
    ahead in stream-json input mode and wait; each answers one call, then
    exits, and a new one takes its place (a process remembers earlier
    messages, so it is never reused). The agent's instructions go at the top
    of the message, since the system prompt is fixed at process start.
    About 2.5-3 s per call (was 5-7 s). The server prewarms on start and
    stops the warm processes on SIGTERM.
  - Model choice: the app's Agent settings window has an "AI model" picker
    (GET/POST /api/model, list from `qodercli --list-models`). The choice is
    saved in server/data/model.json (git-ignored) and wins over MODEL_NAME;
    "Default" goes back to .env.
  - Handles open-weight quirks: retries without response_format if the
    server rejects it, strips <think> blocks, validates every JSON reply
    with zod and retries once (server/src/lib/json.ts).

What is built (first version + Trust)
  - Orchestrator: server/src/orchestrator.ts. Logs every step, retries a
    failed step once then marks "needs_review", refuses to match before the
    owner confirms the profile.
  - Profile Agent (model): interview, one question at a time. Code validates
    every field and decides when the profile is complete.
  - Matching Agent (code only): lib/eligibility.ts checks every rule; each
    reason links to the rule text. Same result on any model.
  - Terms Agent (code only): lib/loanMath.ts computes real yearly cost
    with fees, flat vs declining, payments.
  - Fine print check (model reads, code computes): every term must quote
    words that appear in the offer; code drops any quote that does not.
  - Trust Agent "Is this real?" (rules + model): hard rules (upfront fee,
    PIN, "release funds") cannot be lowered by the model.
  - Personal agent chat (POST /api/agent/chat, server/src/agents/profile/chat.ts):
    the orchestrator runs Matching, Terms, or Trust as the question needs and
    passes the results in as facts; the chat voice only phrases them.
  - Not built yet: Scout, Application, Deadline, Records.

Run it (from the repo root)
  npm run agents -- status            settings, and a live ping when a model is set
  npm run agents -- chat              interview, confirm, then match
  npm run agents -- match --owner o3  match a sample owner (o1, o2, o3)
  npm run agents -- fineprint --file data/samples/offer-predatory.txt
  npm run agents -- scam --file data/samples/msg-scam-fee.txt
  npm run agents -- runs [run_id]     run history and step logs
  npm run agents -- eval              test set; exits 1 if any check fails
  npm run start -w server             HTTP API on PORT (default 8791; health reports service "microfind-agents")
  Add --json to any command for machine-readable output.

Rules for changing it
  - Before switching models, run `npm run agents -- eval` against the new
    model. Every check must pass (AGENTS.md build_plan).
  - Keep eligibility and loan math in code. Do not move them into prompts.
  - Prompts live next to each agent: server/src/agents/<name>/prompt.ts.
  - Sample programs come from MicroFind: after editing desktop/app/data.js,
    run `npm run import-programs -w server`.
  - API request and response shapes: server/src/app.ts and shared/src/api.ts.

Using Qoder CLI on it (examples)
  qodercli -p "Run npm run agents -- eval --json. Fix any failing checks without moving eligibility or loan math into prompts."
  qodercli -p "Set .env to use the local Ollama server with a Qwen model, run npm run agents -- status, then npm run agents -- eval, and report which checks fail."
</agent_backend>


<open_questions>
Unsettled. Raise these when they become relevant.
  - Which country and sector to start with.
  - Whether Kiva and other platforms offer data access I can use, and
    under what terms.
  - How to reach owners who have no smartphone.
  - How this pays for itself (grants, donors, or other), without taking
    money from lenders or selling owner data, since that would pull the
    agent away from working for the owner.
</open_questions>


<how_to_work_with_me>
  - Before answering, check your answer against the guardrails and human
    checkpoints above. If my request conflicts with one, say so first.
  - When I ask for code: keep each agent in its own module with its own
    system prompt, tool list, and typed input and output. Give complete,
    runnable files, and tell me how to run them.
  - When I ask for an agent's system prompt: write it for that one agent
    only, using its job, input, output, and rules from this file.
  - When I ask for design help: give one recommended option with the
    reason, then at most two alternatives.
  - If part of this plan is a bad idea or will not work, tell me directly
    and suggest a fix.
  - Ask me before changing the architecture, the data records, or the
    list of agents.
  - If you need information that is not in this file, ask me. Do not
    guess facts about real funding programs, countries, or laws.
  - Explain in plain language. I am a college student building this, not
    a specialist in microfinance.
  - When I ask for a pitch, description, or presentation of this project,
    draw on the mission, backstory, and impact sections. Use only the
    figures listed there, with their sources. The stall owner is an
    illustration, so never present her as a real person.
</how_to_work_with_me>


<repo_workflow>
Two AI coding agents work in this repository: Claude Code (Stage 1, first
working build) and Qoder (Stage 2, testing, fixes, refactoring). Both read
this file. To keep from stepping on each other:

  - Start every session with `git status` and `git log --oneline -10`.
    The other agent may have changed things since your last session.
  - If `git status` shows uncommitted changes you did not make, ask me
    before touching those files.
  - Make small commits with clear messages, one working step at a time.
  - At the end of a session, add an entry to the handoff log below: what
    you did, what is half-done, what is next.
  - When the stack, run commands, folder structure, or a decision
    changes, update this file. Do not keep project context only in your
    own memory or rules. Ask me first if the change touches the
    architecture, the data records, or the list of agents.
  - Never commit secrets. API keys go in `.env` (git-ignored). Keep
    `.env.example` current with variable names only.
  - `CLAUDE.md` and other per-agent local files stay out of git.
  - No emoji in code, UI copy, or commit messages.
  - Ask me before deleting files, rewriting git history, or force-pushing.

How to run
  The app is named MicroFind. Every launch, demo, or "open the app" means
  the MicroFind Electron desktop app, never a browser tab.
  - Desktop app source: desktop/ (Electron). The pages are plain
    HTML/CSS/JS in desktop/app/ (index.html, styles.css, app.js, data.js,
    pages/*.js), with no build step.
  - Test while editing: cd desktop && npm start
  - Rebuild and launch the packaged app:
      cd desktop && npm run package
      osascript -e 'quit app "MicroFind"'
      open dist/MicroFind-darwin-arm64/MicroFind.app
  - Logo and icon: desktop/build/logo.svg, logo.png, icon.icns.
  - web/, server/, shared/ hold an unfinished React + Node scaffold. They
    are not what the desktop app runs yet.

Decisions (newest first; record the choice and why)
  - 2026-12-04: Demo context changed from Kenya to small San Francisco
    businesses (user request). Country US, state California, city San
    Francisco with neighborhoods; currency USD shown as "$12,000"; business
    types food_truck, restaurant, retail_shop, salon, repair_shop, tailor,
    other; sample owners Maria Lopez (food truck, Mission), Kevin Tran (bike
    repair, Outer Sunset), Grace Chen (alterations, Chinatown). The mission
    and research sections above still describe the original problem.
  - 2026-12-04: Reframed as a personal agent that belongs to the
    individual owner, because the hackathon prompt asks for a personal
    agent. Removed the Advisor role and view. Organizations (NGOs,
    lenders, cooperatives) are places the agent deals with for the owner,
    not users. The operator dashboard stays as an internal builder
    console. Added memberships[] and goals to BusinessProfile, a
    ShareConsent record, a sharing checkpoint, and guardrail 10.

Handoff log (newest first; one entry per session)
  - 2026-12-04, Claude (Qoder speed + model picker): warm qodercli pool in
    server/src/lib/model.ts cuts calls from 5-7 s to about 2.5-3 s; "AI
    model" picker in the Agent settings window (desktop/app/pages/agents.js,
    agents.css) backed by GET/POST /api/model in server/src/app.ts. Live
    eval 53 of 53 on Qwen4-Max (49 s, was 76 s); mock 46 of 46.
  - 2026-12-04, Claude (Qoder CLI as the model): the agents now call a
    model through the Qoder CLI. MODEL_PROVIDER=qoder in server/src/lib/model.ts
    (see <agent_backend>); local .env set to MODEL_PROVIDER=qoder,
    MODEL_NAME=Qwen4-Max. Live eval: 38 of 42 on the first full run; the
    4 misses (a fine print quote check, fair-offer monthly payment and
    yearly rate, profile business type fish_seller) all passed on a
    re-run, so they vary run to run. Worth tightening those prompts.
    Also seen: the fair offer sample is in $ but fine print lines say
    KES. Restart MicroFind so its agent server picks up .env.
  - 2026-12-04, Claude (connect + agents page): desktop/app/connect.js routes
    the Chatbot, Is this real? and Fine print screens through the agent
    server (on top of wire.js). New Agent system page modeled on BearRok:
    desktop/app/pages/agents.js + agents.css (live run, Run now, Agent
    settings: Automode, autorun intervals, search-for kinds, "may qualify",
    reminder days, auto-update; agent map; run history). Backend: autoruns
    (server/src/scheduler.ts), alerts, saved owners, SSE /api/events, owner
    memory notes, port 8791 with service "microfind-agents". Hidden-Electron
    checks pass; restart MicroFind's server to pick up search_types and
    include_likely.
  - 2026-12-04, Claude (backend): built the agent system in server/ (see
    <agent_backend>): OpenAI-compatible model wrapper for open-weight
    models, orchestrator with run log, Profile, Matching, Terms, fine print,
    and Trust agents, HTTP API on 8787, CLI (npm run agents), and an eval
    set (35 checks pass in mock mode; 2 profile cases need a live model).
    Also POST /api/agent/chat for the Chatbot page. Not done: connecting a
    real Qwen model (needs MODEL_BASE_URL and MODEL_NAME in .env), and the
    Scout / Application / Deadline / Records agents.
    MicroFind wiring is being done in desktop/ (desktop/app/api.js).
  - 2026-12-04, Claude (onboarding): built the start page and demo
    account flow in React under web/src/onboarding/ (Welcome, sign in,
    sign up + code, sign in with a code, forgot password -> code -> new
    password, 13 profile setup questions with "I don't know" and Skip,
    review + confirm, "ready" screen). No database: every button lets you
    in; state is kept in local storage. UI text is in
    web/src/onboarding/text.en.json. Mount with
    <Onboarding onDone={(session) => ...} /> from web/src/onboarding.
    Preview without the router: run the web dev server and open
    /onboarding.html (web/onboarding.html). Not yet ported to the
    desktop/ plain-HTML app (MicroFind has its own onboarding there).
  - 2026-12-04, Claude: rewrote this file and README.md around the
    personal-agent framing (see Decisions). Did not touch the
    uncommitted desktop/, quick-demo/, shared/, package.json, and
    .gitignore work already in the folder. Next: any code that has an
    Advisor role or "three views" should follow the new framing.
  - 2026-12-04, Claude: added this context file, CLAUDE.md (local only),
    README.md, and .gitignore. No code yet. Next: confirm stack and
    scaffold the demo (data module, sample programs JSON, model wrapper,
    Profile / Matching / Terms agents in mock mode).
</repo_workflow>
