window.MF = window.MF || {};
(function (MF) {
  'use strict';

  // Programs r1..r24 are REAL programs for San Francisco small businesses, found and checked
  // against each program's official page on 2026-12-04. Every rule keeps the official page it
  // came from (sourceLink) and, where there is one, the exact words (quote). Terms a page does not
  // state stay null and are shown as "Not stated"; nothing is estimated.
  // Programs p23 and p24 are FICTIONAL warning examples (sample: true) kept for the review queue
  // and the scam features. They are held for review and never shown to owners.
  //
  // Rules: key/op/value map a rule to a profile field so matching can check it in code.
  //   key 'manual' = a rule MicroFind cannot check from the profile; the owner must confirm it,
  //                  so the match shows as "likely".
  //   key 'info'   = a fact about the program, not a requirement; it never blocks a match.

  var CHECKED = '2026-12-04';
  var SF = 'San Francisco', CA = 'California', US = 'US';
  var REV_5M_MONTH = 416666; // $5M a year is about $416,666 a month; the profile records monthly sales.
  var LANG = { English: 'en', Spanish: 'es', 'Traditional Chinese': 'zh', Chinese: 'zh', Cantonese: 'zh', Mandarin: 'zh', Filipino: 'tl', Vietnamese: 'vi' };

  function R(key, op, value, text, sourceLink, quote) { return { key: key, op: op, value: value, text: text, sourceLink: sourceLink || null, quote: quote || null }; }
  function MAN(text, sourceLink, quote) { return R('manual', 'check', null, text, sourceLink, quote); }
  function INFO(text, sourceLink, quote) { return R('info', 'info', null, text, sourceLink, quote); }

  // Loan terms. rate or months null = not stated: the cost helper does not run for that loan.
  function LOAN(o) {
    var l = { rate: null, ratePer: null, flat: false, upfrontFee: null, feePct: 0, months: null, freq: 'month',
      lateFee: 'Not stated', earlyRepay: 'Not stated', rateText: 'Not stated', termText: 'Not stated', feesText: 'Not stated',
      quote: null, sourceLink: null, estimateNote: null };
    for (var k in o) l[k] = o[k];
    l.stated = typeof l.rate === 'number' && typeof l.months === 'number';
    return l;
  }

  var RN = 0;
  function REAL(o) {
    RN++;
    var base = {
      id: 'r' + RN, currency: 'USD', amountMin: null, amountMax: null, deadline: null, deadlineNote: null,
      requiredDocuments: [], applyRoute: 'direct', fieldPartner: null, fundedBy: null, loan: null, fundedPct: null,
      trust: 'verified', status: 'open', sample: false, real: true, lastVerified: CHECKED,
      languageNames: [], regions: [], countries: [], statusQuote: null, amountQuote: null, holdReason: null, applicationFee: null
    };
    for (var k in o) base[k] = o[k];
    base.applyLink = base.applyLink || base.sourceLink;
    base.languages = base.languageNames.map(function (n) { return LANG[n] || n; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    base.office = { name: base.fieldPartner || base.provider, address: null, phone: null, hours: null };
    return base;
  }

  // ---------- Official pages ----------
  var U = {
    vandal: 'https://www.sf.gov/get-grant-vandalism-related-costs-your-small-business-storefront',
    ada: 'https://www.sf.gov/apply-for-a-grant-to-make-your-business-accessible',
    fire: 'https://www.sf.gov/get-help-your-business-after-fire',
    vib: 'https://mainstreetlaunch.org/sf-downtown-vibrancy/',
    sfl: 'https://mainstreetlaunch.org/san-francisco-launch/',
    msl: 'https://mainstreetlaunch.org/about-us/loan-inquiry-main/',
    kiva: 'https://www.kiva.org/borrow', kivaE: 'https://www.kiva.org/borrow/eligibility',
    meda: 'https://medasf.org/small-business/',
    ws: 'https://www.workingsolutions.org/loan-program', wsT: 'https://www.workingsolutions.org/terms',
    pcv: 'https://www.pacificcommunityventures.org/get-a-loan/',
    seacc: 'https://www.seaccusa.org/microloan-program',
    maf: 'https://www.missionassetfund.org/business-loans/',
    pfl: 'https://www.californiapfl.com/', pflE: 'https://www.californiapfl.com/eligibility',
    ibank: 'https://www.ibank.ca.gov/small-business/loan-guarantees/', clm: 'https://www.caloanmatch.org/',
    ibankManual: 'https://ibank.ca.gov/wp-content/uploads/2023/12/SBLGP-Policy-Manual-12.11.23.pdf',
    calcap: 'https://www.treasurer.ca.gov/cpcfa/calcap/sb/general_info',
    gogreen: 'https://www.treasurer.ca.gov/caeatfa/cheef/sblp', gogreenApply: 'https://www.gogreenfinancing.com/energy-efficiency-business-loans-california/',
    amber: 'https://ambergrantsforwomen.com/get-an-amber-grant/', amberFaq: 'https://ambergrantsforwomen.com/faq/', amberApply: 'https://ambergrantsforwomen.com/get-an-amber-grant/apply-now/',
    hoh: 'https://www.hiringourheroes.org/small-business-grant/rules/', hohApply: 'https://www.hiringourheroes.org/small-business-award',
    freed: 'https://www.freedfellowship.com/',
    nase: 'https://www.nase.org/become-a-member/member-benefits/business-resources/growth-grants', naseFees: 'https://www.nase.org/become-a-member/membership-options',
    aof: 'https://aofund.org/small-business-loans', aofTruck: 'https://aofund.org/business-loans/food-truck-financing/',
    sflends: 'https://sftreasurer.org/community/sf-lends',
    grameen: 'https://www.grameenamerica.org/request-a-loan', grameenFaq: 'https://www.grameenamerica.org/faq',
    verizon: 'https://www.lisc.org/our-initiatives/small-business/our-work/verizon-small-business-digital-ready/grant-program/'
  };
  var SF_LANGS = ['English', 'Spanish', 'Traditional Chinese', 'Filipino', 'Vietnamese'];
  var OEWD = 'City and County of San Francisco, Office of Economic and Workforce Development (OEWD) / Office of Small Business';
  var HOLD_FEE = ' MicroFind does not show programs that ask for a payment before you get money (guardrail 6). Held for the operator to review.';

  MF.PROGRAMS = [
    // ----- Grants (money that is not repaid) -----
    REAL({ name: 'Vandalism Relief Grant', provider: OEWD, type: 'grant', amountMax: 2000,
      story: 'The City pays you back up to $2,000 per incident, per location, for fixing vandalism damage to your storefront, such as broken windows, locks or graffiti. You can get this up to three times a year. You need a commercially zoned storefront.',
      sourceLink: U.vandal, applyLink: 'https://digital.forms.sf.gov/t/aM7BQYeBqFus', regions: ['San Francisco, CA'],
      amountQuote: 'reimburses the actual cost of eligible repairs, up to $2,000 per incident, per business location',
      statusQuote: 'Applications are accepted on a rolling basis and reviewed on a first-come, first-served basis until all available funding has been awarded or until June 11, 2027, at 5 p.m., whichever comes first.',
      deadline: '2027-06-11',
      rules: [
        R('town', 'eq', SF, 'City of San Francisco grant for San Francisco storefronts', U.vandal),
        MAN('The damage must have happened on or after January 1, 2026', U.vandal, 'Your business must have been damaged on or after January 1, 2026, and meet all the following requirements:'),
        MAN('You need a commercially zoned storefront that serves the public', U.vandal, 'Have a commercially zoned storefront that provides goods and services to the public'),
        R('monthlySales', 'lte', REV_5M_MONTH, 'Gross revenue under $5M on your latest tax return', U.vandal, 'Have less than $5M in gross revenue on your most recent tax return'),
        MAN('Must be in good standing with the California Secretary of State and not suspended by the Franchise Tax Board', U.vandal, 'Be in good standing with the California Secretary of State; If you are suspended from the Franchise Tax Board (FTB), you are not eligible.'),
        MAN('No open City Notice of Violation, unless it is directly related to the vandalism', U.vandal, 'Not have an open Notice of Violation with any City department (unless directly related to the vandalism)'),
        MAN('Chain (formula retail) stores are not eligible, except independently owned franchises under $5M in gross revenue. Religious institutions are not eligible.', U.vandal, 'Formula retail businesses: Except for independently owned franchises with less than $5M in gross revenue.'),
        INFO('Up to three grants per calendar year per location, each for a separate incident on a different date', U.vandal, 'Businesses may receive up to three grants per calendar year, per location, provided each grant is for a separate vandalism incident occurring on a different date.')
      ],
      requiredDocuments: [
        'Receipts or invoices showing the cost of eligible repairs',
        'Proof of payment (bank statement, credit card statement, or cashed check; cash payments are not accepted)',
        'Photos clearly showing the damage and the storefront where it occurred',
        'Optional: police report number (damage other than graffiti) or 311 service request number (graffiti only). Per the page, filing a report does not count toward the funding decision.'
      ],
      languageNames: SF_LANGS }),

    REAL({ name: 'Accessible Business Grant (ADA barrier removal)', provider: OEWD, type: 'grant', amountMax: 10000,
      story: 'The City gives up to $10,000 per business location to remove barriers so people with disabilities can use your business. It can pay for work you have not started yet or work you already finished. Your business must be open to the public. Home-based businesses and businesses inside shopping malls cannot apply.',
      sourceLink: U.ada, applyLink: 'https://digital.forms.sf.gov/t/vDbovRw6Xeus', regions: ['San Francisco, CA'],
      amountQuote: 'Up to $10,000 per business location.',
      statusQuote: 'Applications are accepted on a rolling basis and will be accepted until all available funding has been awarded or until June 11th, 2027, at 5 pm, whichever comes first.',
      deadline: '2027-06-11',
      rules: [
        R('town', 'eq', SF, 'City and County of San Francisco grant for San Francisco businesses', U.ada),
        R('registered', 'eq', true, 'Registered SF business with an active Business Account Number', U.ada, 'Be a registered business with the City and County of San Francisco with an active Business Account Number (BAN)'),
        R('monthlySales', 'lte', REV_5M_MONTH, 'Under $5 million annual gross revenue for a single location (under $8 million if one business has several locations)', U.ada, 'Have less than $5 million in annual gross revenue for a single location; Have less than $8 million in gross revenue for a single business with multiple locations'),
        R('workers', 'lte', 100, 'Average of 100 or fewer employees', U.ada, 'Have an average of 100 or fewer employees'),
        MAN('Must be open to the public (a place of public accommodation under the ADA)', U.ada, 'Be a place of public accommodation (open to the public as defined by the Federal ADA)'),
        MAN('No open notices of violation with any City department', U.ada, 'Not have any open notices of violation with any City Department'),
        MAN('Must be in good standing with the California Secretary of State and not suspended by the Franchise Tax Board', U.ada, 'Be in good standing with the California Secretary of State; If you are suspended from the Franchise Tax Board (FTB), you are not eligible'),
        MAN('Not eligible: home-based businesses, businesses in Shared Spaces, businesses inside shopping malls, religious organizations, private clubs, residential short-term rentals', U.ada, 'Home-based businesses; Businesses operating in Shared Spaces; Businesses located inside shopping malls')
      ],
      requiredDocuments: [
        'Business information: Business Account Number (BAN), ownership information, gross annual revenue, average number of employees',
        'For projects not yet done: quotes or estimates dated within the last six months',
        'For finished projects: paid invoices, proof of payment, photos of the completed work, and permit and CASp report information if applicable',
        'For labor reimbursement: contractor prevailing wage attestation and itemized invoices separating labor from materials'
      ],
      languageNames: SF_LANGS }),

    REAL({ name: 'Disaster Relief Grant (fire or vehicle accident)', provider: OEWD, type: 'grant', amountMax: 10000,
      story: 'If a fire or a vehicle crash that was not your fault damaged your permanent San Francisco business location in the past 12 months, the City can give up to $10,000 to help you reopen or relocate in San Francisco. Mobile and home-based businesses are not eligible. Email the City to ask for the application.',
      sourceLink: U.fire, applyLink: 'mailto:oewd.grants@sfgov.org', regions: ['San Francisco, CA'],
      amountQuote: 'Up to $10,000',
      statusQuote: 'Applications are accepted on a rolling basis while funds are available.',
      deadlineNote: 'No program deadline is stated. Grants go to eligible businesses within a year of the incident: "Grants to eligible businesses within a year of the incident."',
      rules: [
        R('town', 'eq', SF, 'The damage must be at a permanent, physical business location in San Francisco', U.fire, 'Have suffered the damage at a permanent, physical business location in San Francisco'),
        R('registered', 'eq', true, 'Active SF Business Account Number at the time of the incident', U.fire, 'with an active Business Account Number (BAN) at the time of the fire or vehicular accident'),
        MAN('Physical damage from a fire or vehicle accident in the past 12 months', U.fire, 'Have suffered physical damage from a fire or vehicular accident within the past 12 months'),
        MAN('You must plan to reopen or relocate in San Francisco', U.fire, 'Intend to reopen or relocate in San Francisco'),
        MAN('The business must not have caused the incident', U.fire, 'The incident must not have been caused by or be the fault of the business'),
        R('monthlySales', 'lte', REV_5M_MONTH, '$5 million or less in annual gross revenue', U.fire, 'Have $5 million or less in annual gross revenue'),
        R('workers', 'lte', 100, 'Average of 100 or fewer employees', U.fire, 'Have an average of 100 or fewer employees'),
        MAN('Must be in good standing with the California Secretary of State and not suspended by the Franchise Tax Board', U.fire, 'Be in good standing with the California Secretary of State; If you are suspended by the Franchise Tax Board (FTB), you are not eligible'),
        MAN('Not eligible: mobile businesses (such as food trucks), home-based businesses, businesses that manage residential rental properties', U.fire, 'Mobile businesses; Home-based businesses; Businesses that manage residential rental properties')
      ],
      requiredDocuments: [
        'Contact information', 'Business Account Number (BAN)', 'Date of the incident', 'Financial losses and recovery costs',
        'Insurance status and recovery plans', 'Photos or other documentation',
        'Fire Investigation Report (fires) or Police Report (vehicle accidents), uploaded or requested by the City'
      ],
      languageNames: SF_LANGS }),

    REAL({ name: 'California Paid Family Leave Small Business Grant', provider: 'State of California Paid Family Leave Small Business Grant program, applied for at CaliforniaPFL.com', type: 'grant', amountMax: 2000,
      fundedBy: 'Funded by the state Employment Training Panel (ETP) through PFL SB 4 grantees. ETP\'s Notice of Intent to Award lists San Joaquin County Economic Development Association, Greater San Fernando Valley Chamber of Commerce and Santa Maria Valley Chamber of Commerce. The apply site does not name which organization runs it.',
      story: 'If one of your workers takes California Paid Family Leave, you can get up to $2,000 for each such worker. It helps pay for cross-training other staff, hiring or training temporary help, or recruiting while they are out. You do not repay it. You must have at least one employee who used PFL on or after June 30, 2026.',
      sourceLink: U.pfl, applyLink: 'https://www.californiapfl.com/apply-now', regions: ['California'],
      statusQuote: 'The grant period is June 30, 2026, through May 31, 2028, or until funds are exhausted. Businesses may apply for employees who use California Paid Family Leave during this period.',
      deadline: '2028-05-31',
      rules: [
        R('region', 'eq', CA, 'Small business in California', U.pflE, 'Small businesses in California who have 1-100 employees'),
        R('workers', 'gte', 1, 'At least 1 employee', U.pflE, 'Small businesses in California who have 1-100 employees'),
        R('workers', 'lte', 100, '100 or fewer employees', U.pflE, 'Small businesses in California who have 1-100 employees'),
        MAN('At least one employee used California Paid Family Leave on or after June 30, 2026', U.pflE, 'at least one employee who used California\'s Paid Family Leave program (PFL) on or after June 30, 2026'),
        R('registered', 'eq', true, 'The business must be registered to do business in California and in active status with the California Secretary of State', U.pflE, 'be in active status with the California Secretary of State\'s Office'),
        MAN('The business must run payroll under its own California employer account number (CEAN). Businesses that file under a PEO\'s account do not qualify.', U.pflE, 'You must have an active CEAN under which your employees are listed for payroll. ... Businesses that utilize a PEO and file under the PEO\'s CEAN do not qualify.'),
        INFO('Award size: up to $2,000 per PFL employee for 1 to 50 employees, up to $1,000 per PFL employee for 51 to 100 employees', U.pflE, 'Businesses with 1-50 employees may receive up to $2,000 per employee utilizing Paid Family Leave. ... Businesses with 51-100 employees may receive up to $1,000 per employee utilizing Paid Family Leave.')
      ],
      requiredDocuments: [
        'Employee\'s EDD Customer Account Number (a unique 10-digit number EDD gives the employee)',
        'Your California Employer Account Number (CEAN), found on your DE-9'
      ],
      languageNames: ['English'] }),

    // ----- Microloans and crowdfunded loans (repaid) -----
    REAL({ name: 'San Francisco Downtown Vibrancy Loan Fund', provider: 'Main Street Launch with the City and County of San Francisco', type: 'microloan', amountMin: 25000, amountMax: 100000,
      story: 'A low-interest loan of $25,000 to $100,000 (fixed 4%, up to 5 years to repay) for a new or growing business opening in an empty ground-floor storefront downtown. This is a loan and must be repaid. Closing fees come out of the loan money; nothing is paid upfront.',
      sourceLink: U.vib, applyLink: U.msl, regions: ['Downtown San Francisco, CA'],
      eligibilityMapUrl: 'https://sfgov.maps.arcgis.com/apps/webappviewer/index.html?id=a9a270899891450fa879a7ce88ebfa86',
      statusQuote: 'Loan amounts are between $25,000-$100,000 with a 4% interest rate for qualifying businesses. (From sf.gov\'s current loans page, which links the lender page as \'Program and application\'. Neither page gives a deadline or says whether applications are open.)',
      rules: [
        R('town', 'eq', SF, 'San Francisco program for designated downtown areas', U.vib),
        MAN('You must be moving or expanding into an empty ground-floor storefront in the designated downtown area (see the eligibility map)', U.vib, 'Business must be moving or expanding into a ground floor, public-facing vacancy within designated downtown areas'),
        R('registered', 'eq', true, 'New or expanding for-profit business with a valid SF business license', U.vib, 'New or expanding for-profit business with a valid San Francisco business license'),
        MAN('Chains and franchises are not eligible', U.vib, 'May not be a chain or franchise business'),
        MAN('Must have a signed lease or letter of intent for the space', U.vib, 'Must have signed lease or LOI for the space'),
        MAN('Must show you can make loan payments from past or projected revenue', U.vib, 'Business must demonstrate current or future debt service based on historical and/or projected revenues'),
        MAN('At least 51% owned by a US citizen or permanent resident', U.vib, 'At least 51% owned by a US citizen or permanent resident'),
        INFO('No minimum credit score. The loan is secured by business assets and a personal guaranty.', U.vib, 'Collateral: Business assets & personal guaranty')
      ],
      requiredDocuments: ['Valid San Francisco business license', 'Signed lease or LOI for the space'],
      languageNames: ['English'],
      loan: LOAN({ rate: 4, ratePer: 'year', months: 60, upfrontFee: null, earlyRepay: 'No prepayment penalties',
        rateText: 'Fixed at 4%', termText: 'Flexible, up to 5 years to repay',
        feesText: 'Closing fees (flat loan fee, state guaranty fee, due diligence fees; amounts not stated) are covered with loan proceeds; no prepayment penalties',
        quote: 'Loan Amount: $25,000 to $100,000; Interest Rate: Fixed at 4%; Terms: Flexible, with up to 5 years to repay', sourceLink: U.vib,
        estimateNote: 'Estimate uses the longest stated term (60 months) and monthly payments. Closing fee amounts are not stated, so they are not counted.' }) }),

    REAL({ name: 'San Francisco Launch small business loans (Emerging Business Loan Fund)', provider: 'City of San Francisco Emerging Business Loan Fund, managed by Main Street Launch', type: 'microloan', amountMin: 10000, amountMax: 350000,
      story: 'A loan of $10,000 to $350,000 for equipment, inventory, payroll, rent, or starting or buying a business, from the nonprofit that runs the City\'s Emerging Business Loan Fund. No application fee, no prepayment penalty and no minimum credit score. The rate and term are not posted; call 415.930.7870. This is a loan and must be repaid.',
      sourceLink: U.sfl, applyLink: U.msl, applyRoute: 'field_partner', fieldPartner: 'Main Street Launch', regions: ['San Francisco, CA'],
      statusQuote: 'Small business loans from $10,000 to $350,000 with: No application fees; No prepayment penalties. (The page has a \'Start Your Application\' inquiry form; no deadline or open/closed status is stated.)',
      rules: [
        R('town', 'eq', SF, 'Loan fund of the City of San Francisco (Emerging Business Loan Fund), for San Francisco businesses', U.sfl, 'Main Street Launch is proud to manage the City of San Francisco\'s Emerging Business Loan Fund.'),
        INFO('No minimum credit score requirement', U.sfl, 'No minimum credit score requirement'),
        INFO('Loans can pay for equipment, inventory, payroll, operating costs, or starting or buying a business. Other eligibility rules are not stated.', U.sfl, 'Use a loan to: Buy furniture, fixtures, and equipment; Purchase inventory and supplies; Hire employees and cover payroll costs; Pay rent, utilities, and other operating expenses; Start or acquire a business')
      ],
      requiredDocuments: [],
      languageNames: ['English'],
      loan: LOAN({ upfrontFee: 0, earlyRepay: 'No prepayment penalties', rateText: 'Not stated (call 415.930.7870)',
        feesText: 'No application fees; no prepayment penalties',
        quote: 'Small business loans from $10,000 to $350,000 with: No application fees, No prepayment penalties, No minimum credit score requirement', sourceLink: U.sfl }) }),

    REAL({ name: 'Kiva U.S. 0% Crowdfunded Small Business Loan', provider: 'Kiva', type: 'crowdfunded_loan', amountMin: 1000, amountMax: 15000,
      story: 'A crowdfunded loan of $1,000 to $15,000 at 0% interest with no fees, which you pay back over about 1 to 3 years after friends, family and Kiva lenders fund it.',
      sourceLink: U.kiva, applyLink: U.kiva, countries: [US],
      statusQuote: 'At Kiva, you can qualify for a no-interest, no-fee, and no-collateral loan between $1,000-$15,000. (page shows \'Apply now\'; no deadline stated)',
      rules: [
        R('country', 'eq', US, 'You must live in the U.S. and run your business there (San Francisco qualifies).', U.kiva, 'You must reside and operate your business in the United States.'),
        MAN('You must be at least 18 years old.', U.kiva, 'You must be at least 18 years of age.'),
        INFO('No minimum credit score or collateral is required.', U.kiva, 'Furthermore, final loan qualification decisions will never be based on your credit score nor credit history'),
        MAN('You must invite friends, family or contacts to lend to you during a private fundraising period. You need 5 to 40 lenders, depending on the loan amount.', U.kiva, 'Here you\'ll be asked to rally the support of between 5-40 (# depends on your loan amount)'),
        MAN('You need a PayPal account to receive and repay the loan.', U.kivaE, 'You must have a PayPal account (that\'s how you will receive as well as repay your Kiva loan!)'),
        MAN('You cannot be in foreclosure or bankruptcy, or have liens on your property. Ineligible business types include gambling, tobacco, pawn shops, weapons, multi-level marketing, cryptocurrency, and contract work for large platforms such as rideshare and delivery.', U.kivaE, 'businesses related to tobacco, pawn-shops, weapons, multi-level marketing, direct selling')
      ],
      requiredDocuments: [
        'Proof of business: incorporation documents, a government registration, a DBA or fictitious name filing, permits, a tax ID/EIN, or business tax returns',
        'Without official documents: a bill addressed to the business name at the business address (this limits the loan to $1,000 to $3,000)',
        'PayPal account'
      ],
      loan: LOAN({ rate: 0, ratePer: 'year', months: 36, upfrontFee: 0, rateText: '0% interest', termText: 'Usually 12 to 36 months', feesText: 'No fees',
        quote: 'At Kiva, you can qualify for a no-interest, no-fee, and no-collateral loan between $1,000-$15,000 ... USUALLY TAKES 12-36 MONTHS', sourceLink: U.kiva,
        estimateNote: 'Estimate uses the longest usual term (36 months) and monthly payments.' }) }),

    REAL({ name: 'Fondo Adelante Community Loan', provider: 'Mission Economic Development Agency (MEDA) / Mission Community Loan Fund dba Fondo Adelante', type: 'microloan', amountMin: 5000, amountMax: 10000,
      story: 'A $5,000 to $10,000 loan at 11% fixed interest for Bay Area owners regardless of credit history or immigration status, with free business coaching in English and Spanish.',
      sourceLink: U.meda, applyLink: U.meda, regions: ['Bay Area, CA'],
      statusQuote: 'Please send an inquiry email to loans@medasf.org, we will get back to you with the next steps to start your loan application.',
      rules: [
        R('town', 'eq', SF, 'Businesses in any of the nine Bay Area counties, including San Francisco.', U.meda, 'Serving all nine Bay Area counties, our lending program goes beyond financing.'),
        INFO('Credit history and immigration status do not rule you out, and there is no minimum credit score.', U.meda, 'regardless of credit history or immigration status ... Credit Considerations: No minimum credit score required'),
        INFO('Loans can pay for startups, inventory, equipment, lease improvements, vehicles, buying a business, debt consolidation and working capital.', U.meda, 'Startups, inventory, equipment, lease improvements, vehicles, business acquisition, debt consolidation, and working capital')
      ],
      requiredDocuments: [],
      languageNames: ['English', 'Spanish'],
      loan: LOAN({ rate: 11, ratePer: 'year', months: 72, upfrontFee: 0, earlyRepay: 'No prepayment penalty', rateText: '11% fixed', termText: '4 to 6 years',
        feesText: 'Application Fee: None. Other fees are not stated.',
        quote: 'Loan Amounts: $5,000 – $10,000 ... Interest Rates: 11% fixed ... Terms: 4 to 6 years, no prepayment penalty ... Application Fee: None', sourceLink: U.meda,
        estimateNote: 'Estimate uses the longest stated term (6 years) and monthly payments.' }) }),

    REAL({ name: 'Working Solutions Microloan', provider: 'Working Solutions', type: 'microloan', amountMin: 5000, amountMax: 100000,
      story: 'A $5,000 to $100,000 loan at 11% fixed interest, repaid over 3 or 5 years, with no minimum revenue or credit score; open to ITIN holders. Note: $50 non-refundable application fee.',
      sourceLink: U.ws, applyLink: 'https://www.tfaforms.com/5173438', regions: ['California'],
      status: 'pending_review', trust: 'unverified',
      holdReason: 'Charges a $50 non-refundable application fee when you apply.' + HOLD_FEE,
      applicationFee: { amount: 50, text: '$50 non-refundable application fee (charged upfront when you apply)', sourceLink: U.ws },
      statusQuote: 'Application link https://www.tfaforms.com/5173438; applicants can be funded in \'as little as 2-6 weeks\' (no deadline stated)',
      rules: [
        R('region', 'eq', CA, 'The business must be in California, or plan to locate there if it is a start-up.', U.wsT, 'Business must be located in California (or plan to locate in California, if the business is a start-up).'),
        INFO('There is no minimum revenue or credit score, and no collateral is required.', U.ws, 'No minimum revenue or credit score, & no collateral required'),
        MAN('Applicants must be 18 or older and have an SSN or ITIN. They need no past-due accounts, active tax liens or civil judgments, and no bankruptcy in the last 12 months.', U.wsT, 'Have no past due accounts, active tax liens, or civil judgements ... Have no bankruptcy (either active or discharged) within the last 12 months'),
        MAN('At least one owner with 20% or more must live in California and have at least one year of experience in the same industry. Start-up owners also need a second source of income.', U.wsT, 'at least 1 year of demonstrated same-industry experience'),
        MAN('Ineligible: nonprofits, cannabis, passive real estate investment, gambling, lending or banking, and sexually suggestive services. Smoke shops, liquor stores and weapons businesses get additional review.', U.wsT, 'Nonprofits, cannabis, passive real estate investment, gambling, lending or banking')
      ],
      requiredDocuments: [
        'ID or driver\'s license',
        '3 months of recent personal bank statements (all pages of all active accounts)',
        'Most recent paystub',
        '3 months of recent business bank statements, or POS sales records (for operating businesses)',
        'Lease agreement, if you have a commercial lease',
        'Formation document(s) for your entity type',
        'Business plan and financial projections (start-ups only)',
        'Loans over $10,000 also need tax returns and a year-to-date profit and loss statement; over $25,000 also a year-to-date balance sheet; over $50,000 two years of tax returns and a personal financial statement',
        'ITIN holders may be asked for additional documents'
      ],
      loan: LOAN({ rate: 11, ratePer: 'year', months: 60, upfrontFee: 55, feePct: 5, rateText: '11% fixed rate', termText: '3 or 5 years',
        feesText: '$50 non-refundable application fee (charged upfront when you apply); $5 UCC filing fee and 5% closing fee due at loan signing',
        quote: '$50 non-refundable application fee ... $5 UCC filing fee due at loan signing ... 5% closing fee due at loan signing', sourceLink: U.ws,
        estimateNote: 'Estimate uses the longest stated term (5 years), monthly payments, and counts the $50 application fee, $5 UCC fee and 5% closing fee as money you do not keep.' }) }),

    REAL({ name: 'Small Business Community Loan', provider: 'Pacific Community Ventures', type: 'microloan', amountMin: 10000, amountMax: 500000,
      story: 'A $10,000 to $500,000 loan at 8.75% fixed interest over 1 to 7 years for California businesses that have been open and earning revenue for at least 12 months.',
      sourceLink: U.pcv, applyLink: 'https://pcv.formstack.com/forms/pacificcommunityventures_pre_app', regions: ['California'],
      statusQuote: 'Apply Now (pre-application form); credit decisions 2-4 weeks after a complete application; no deadline stated',
      rules: [
        R('region', 'eq', CA, 'The business must be based in California.', U.pcv, 'Business based in California'),
        R('yearsOperating', 'gte', 1, 'The business must have been operating and earning revenue for at least 12 months.', U.pcv, 'Business in operation and generating revenue for at least 12 months'),
        MAN('There is no minimum credit score, but the business needs enough cash flow to cover the loan payments. Every owner with more than 20% must sign a personal guarantee.', U.pcv, 'Personal guarantee from every owner of more than 20%'),
        MAN('Ineligible industries: rideshare, real estate, transportation, cannabis and nonprofits.', U.pcv, 'You do not operate in the following excluded industries: Rideshare, real estate, transportation, cannabis, non-profit.')
      ],
      requiredDocuments: [
        'Loan application (via Lenderfit)', 'Business tax returns for the last 3 years', 'Year-to-date profit and loss statement',
        'Business debt schedule', '3 most recent business bank statements', 'Previous year\'s personal tax return', 'Credit authorization form'
      ],
      loan: LOAN({ rate: 8.75, ratePer: 'year', months: 84, upfrontFee: 0, feePct: 3.5, earlyRepay: 'No prepayment penalty', rateText: '8.75% fixed', termText: '1 to 7 years (1 month interest only)',
        feesText: '3.5% closing fee; no application fees; no prepayment penalty',
        quote: '$10,000 – $500,000 ... 8.75%, fixed rate ... 1- 7 year term ... 1-month interest only ... 3.5% closing fee', sourceLink: U.pcv,
        estimateNote: 'Estimate uses the longest stated term (7 years), monthly payments, and counts the 3.5% closing fee. The 1 month of interest-only payments is not modeled.' }) }),

    REAL({ name: 'SBA 7(m) Microloan Program', provider: 'Southeast Asian Community Center (SEACC)', type: 'microloan', amountMin: 5000, amountMax: 50000,
      story: 'A $5,000 to $50,000 SBA microloan, usually over 4 years, for Bay Area businesses that could not get a bank loan, with help in Cantonese, Mandarin, Vietnamese and English.',
      sourceLink: U.seacc, applyLink: U.seacc, regions: ['Bay Area, CA'],
      fundedBy: 'U.S. Small Business Administration (7(m) Microloan intermediary)',
      status: 'pending_review', trust: 'unverified',
      holdReason: 'Charges $40 per applicant for a required credit report, and the page does not say whether it is paid before the loan.' + HOLD_FEE,
      applicationFee: { amount: 40, text: '$40 per person for required credit reports; when it is charged is not stated', sourceLink: U.seacc },
      statusQuote: 'Apply by calling 415-885-2743 (M-F, 8:30AM to 5:00PM); no deadline stated',
      rules: [
        R('town', 'eq', SF, 'The service area covers the Greater San Francisco Bay Area and nearby counties.', U.seacc, 'The Greater San Francisco Bay Area region and immediate surrounding counties including the Sacramento and Stockton areas.'),
        MAN('For businesses that could not get a conventional bank loan.', U.seacc, 'have been unable to secure conventional bank loans')
      ],
      requiredDocuments: ['Credit reports for all applicants'],
      languageNames: ['Cantonese', 'Mandarin', 'Vietnamese', 'English'],
      loan: LOAN({ months: 72, upfrontFee: null, rateText: 'Interest rates are competitive and subject to periodic change. Call for current rates.', termText: '4 year term, fully amortized; 2 to 6 years as needed',
        feesText: 'No loan fees. Credit reports cost $40 per person and notary fees are typically $10 per document per signer; government filing fees may apply if other collateral is required. The page does not say when the credit report fee is charged, so it may be due upfront.',
        quote: 'We do not charge loan fees ... We also charge $40/person to run credit reports which are required for all loan applicants ... 4 year term, fully amortized. Terms can be from 2-6 years as needed.', sourceLink: U.seacc }) }),

    REAL({ name: 'MAF Business Loan', provider: 'Mission Asset Fund (MAF)', type: 'microloan', amountMax: 2500,
      story: 'A small loan of up to $2,500 at 10% interest for early-stage or operating Bay Area businesses, to cover any business expense. On-time payments are reported to the credit bureaus.',
      sourceLink: U.maf, applyLink: 'https://www.missionassetfund.org/business-loans/#prescreening', regions: ['Bay Area, CA'],
      statusQuote: 'PRE-APPLY NOW (prescreening on the page); no deadline stated',
      rules: [
        R('town', 'eq', SF, 'Only for entrepreneurs in the Bay Area.', U.maf, 'Currently only available to entrepreneurs in the Bay Area'),
        MAN('The business must be early-stage or currently operating.', U.maf, 'Confirm your business is based in the Bay Area and is either early-stage or currently operating.'),
        MAN('You need proof of income and proof that you can repay. You also take a free financial education course and a one-on-one coaching intake.', U.maf, 'Complete the online application and submit proof of income and ability to repay.')
      ],
      requiredDocuments: ['Proof of income', 'Proof of ability to repay'],
      loan: LOAN({ rate: 10, ratePer: 'year', upfrontFee: null, rateText: '10% interest rate', termText: 'Not stated',
        quote: 'GET UP TO $2,500 TO COVER ANY BUSINESS EXPENSE ... This loan carries a 10% interest rate.', sourceLink: U.maf }) }),

    REAL({ name: 'Small Business Loan Guarantee Program (via CA Small Business Loan Match)', provider: 'California Infrastructure and Economic Development Bank (IBank), Small Business Finance Center', type: 'microloan', amountMax: 20000000,
      story: 'This is a loan you repay, not a grant. The state guarantees part of a loan from a participating lender, so a small business that might be turned down elsewhere can borrow. You start with a free online Loan Match questionnaire, with no credit check, that connects you to lenders.',
      sourceLink: U.ibank, applyLink: U.clm, applyRoute: 'field_partner', fieldPartner: 'Participating lenders, found through CA Small Business Loan Match', regions: ['California'],
      fundedBy: 'Participating lenders and Financial Development Corporations. IBank\'s Participating Lender List includes Mission Community Loan Fund LLC dba Fondo Adelante, which serves San Francisco County. Nor-Cal Financial Development Corporation (Oakland) is one of IBank\'s FDCs.',
      statusQuote: 'The Small Business Loan Guarantee program is available to small businesses throughout the state of California and serves hundreds of small businesses each year.',
      rules: [
        R('region', 'eq', CA, 'The business must operate in California and be in an eligible industry by 2022 NAICS code', U.clm, 'Operate in the state of California'),
        R('workers', 'lte', 750, 'Small businesses with 1 to 750 employees. Credit approval is based on the lender\'s criteria.', U.ibank, 'Eligible applicants include small businesses with 1-750 employees. Credit qualifications are based on lender criteria.'),
        MAN('The borrower must be a business entity (sole proprietor, LLC, cooperative, corporation, partnership, S-corporation or nonprofit), not an individual', U.ibank, 'We will not accept an individual as the borrower.'),
        INFO('Uses include start-up costs, inventory, working capital, expansion and lines of credit', U.ibank, 'start-up costs, construction, inventory, working capital, business expansion, agriculture, lines of credit and more')
      ],
      requiredDocuments: [],
      languageNames: ['English', 'Spanish', 'Chinese'],
      loan: LOAN({ upfrontFee: null, rateText: 'Not stated. The lender sets the rate. Loans can be fixed or variable.', termText: 'Guarantees may be for a maximum of seven years',
        feesText: 'The program charges a guarantee fee of 2.5% of the guaranteed amount (for guarantees up to $2.5M) plus a $250 loan documentation fee. The manual does not say how much of this the borrower pays. The Loan Match step is free.',
        quote: 'Guarantees up to $2.5M: 2.5% of the guarantee amount ... $250 loan documentation fee ... Guarantees may be for a maximum of seven years. ... $20M max loan amount', sourceLink: U.ibankManual }) }),

    REAL({ name: 'CalCAP for Small Business', provider: 'California State Treasurer, Capital Programs & Climate Financing Authority (CPCFA)', type: 'microloan', amountMax: 5000000,
      story: 'This is a loan you repay, not a grant. A state loss-reserve program lets participating banks and community lenders make small business loans and lines of credit, including microloans, that they might otherwise decline. You apply to one of those lenders, and the lender enrolls your loan after it pays it out.',
      sourceLink: U.calcap, applyLink: 'https://www.treasurer.ca.gov/sites/default/files/cpcfa/PFI_lenders.pdf', applyRoute: 'field_partner', fieldPartner: 'Participating CalCAP lenders (list from the State Treasurer)', regions: ['California'],
      fundedBy: 'Participating lenders. The CalCAP lender contact list dated June 12, 2026 includes Accion Opportunity Fund (serves all counties) and AmPac Business Capital (serves all counties).',
      statusQuote: 'It is available to participating financial institutions for loans and lines of credit up to $5 million, for a wide range of business needs.',
      rules: [
        R('region', 'eq', CA, 'The business activity the loan pays for must be in California', U.calcap, 'Business activity funded by the loan must be created and retained in California'),
        R('workers', 'lte', 500, 'Businesses with 1 to 500 employees that count as small under SBA rules', U.calcap, 'Employee Count is 1 to 500 and the SBB is classified as a small business by the U.S. Small Business Administration'),
        MAN('You apply to a participating lender, which enrolls your loan in the program', U.calcap, 'A participating financial institution (PFI) can enroll a loan, or a line of credit, made to a small business borrower (SBB).')
      ],
      requiredDocuments: [],
      languageNames: ['English'],
      loan: LOAN({ upfrontFee: null, rateText: 'Not stated. The lender sets the rate.',
        feesText: 'The lender picks a reserve contribution of 2% to 3.5% of the enrolled amount (up to $2.5 million enrolled), and the borrower pays the same percentage.',
        quote: 'PFI selects contribution percentage between 2 and 3.5% ... PFI and SBB each contribute the selected percentage of the enrolled loan amount', sourceLink: U.calcap }) }),

    REAL({ name: 'GoGreen Business Energy Financing', provider: 'California State Treasurer, CAEATFA / California Hub for Energy Efficiency Financing (CHEEF)', type: 'microloan',
      story: 'This is a loan you repay, not a grant. It is state-backed financing for energy-saving upgrades such as efficient refrigeration, LED lighting, heat pumps or HVAC. It can cover the whole project with no money down, and there is a simpler path for loans under $10,000. Renters can apply too.',
      sourceLink: U.gogreen, applyLink: U.gogreenApply, applyRoute: 'field_partner', fieldPartner: 'Participating GoGreen Business finance companies', regions: ['California'],
      fundedBy: 'Participating finance companies named on the State Treasurer\'s page: Ascentium Capital, DLL, Prime Capital Funding, Renew Energy Partners, Travis Credit Union and Verdant Commercial Capital. Contractors are found on GoGreenFinancing.com.',
      statusQuote: 'GoGreen Business financing is currently offered directly to eligible businesses statewide through the following finance companies',
      rules: [
        R('region', 'eq', CA, 'Offered to eligible businesses statewide in California', U.gogreen, 'GoGreen Business financing is currently offered directly to eligible businesses statewide through the following finance companies'),
        INFO('Small businesses and nonprofits, both owners and tenants', U.gogreen, 'GoGreen Business is available to businesses and nonprofits, lessors and lessees (tenants)'),
        MAN('Must meet one size test: 100 or fewer employees, under $16 million in annual revenue, or SBA size rules', U.gogreen, '100 or fewer employees, less than $16 million in annual revenue, or conformity with Small Business Administration size guidelines for their industry'),
        MAN('The business must get energy from an investor-owned utility such as PG&E or from a Community Choice Aggregator. San Francisco is served by PG&E and CleanPowerSF, though the source does not name the city.', U.gogreen, 'receive energy from an investor-owned utility (IOU) such as PG&E, SCE, SCG and/or SDG&E or a Community Choice Aggregator')
      ],
      requiredDocuments: ['Estimate from a participating contractor for the energy upgrade (the site\'s step 2 before comparing lenders)'],
      languageNames: ['English', 'Spanish'],
      loan: LOAN({ upfrontFee: null, rateText: 'Not stated. Each finance company sets its own rate and term (see the GoGreen Business lender chart).',
        feesText: 'Not stated', quote: '100% of energy-saving project costs financed with no money down', sourceLink: U.gogreenApply }) }),

    // ----- Grants with an application fee or paid membership (held for review, guardrail 6) -----
    REAL({ name: 'Amber Grant for Women', provider: 'WomensNet', type: 'grant', amountMin: 15000, amountMax: 75000,
      story: 'A women-owned business can apply for one of three $15,000 grants awarded each month. Monthly winners are then considered for one of three $75,000 year-end grants. It costs $15 to apply, and one application covers every Amber Grant you are eligible for.',
      sourceLink: U.amber, applyLink: U.amberApply, countries: [US],
      status: 'pending_review', trust: 'unverified',
      holdReason: 'Charges a $15 application fee.' + HOLD_FEE,
      applicationFee: { amount: 15, text: 'Apply page: "There is a standard $15 application fee payable via secure checkout." FAQ: "The nominal $15 application fee is the only fee we charge." The FAQ also says WomensNet never asks for money to pay out its grants.', sourceLink: U.amberApply },
      statusQuote: 'The deadline is the last day of each month at 11:59:59 pm Eastern Time.',
      deadline: '2026-12-31',
      rules: [
        R('womanOwned', 'eq', true, 'The owner is a woman aged 18 or older and the business is at least 50% women-owned', U.amberFaq, 'As long as you\'re a woman who is 18 years or older, your business is 50% women-owned,'),
        R('country', 'eq', US, 'The business is based in the United States or Canada', U.amberFaq, 'and is based in the United States or Canada — you\'re eligible to apply.')
      ],
      requiredDocuments: [
        'Online form: full name, email (entered twice), a description of the business or business idea, and how you would use the grant money. Business name and website or Facebook page are optional.',
        'Payment of the $15 application fee (card via Stripe for the U.S. and Canada, or PayPal for the U.S. only)'
      ],
      languageNames: ['English'] }),

    REAL({ name: 'Freed Fellowship Grant', provider: 'Freed Fellowship', type: 'grant', amountMin: 500, amountMax: 2500,
      story: 'Each month, one U.S. micro or small business owner wins a $500 no-strings grant and is considered for a $2,500 year-end grant. Applications are accepted on a rolling basis, and it costs $19 to apply.',
      sourceLink: U.freed, applyLink: U.freed, countries: [US],
      status: 'pending_review', trust: 'unverified',
      holdReason: 'Charges a $19 application fee.' + HOLD_FEE,
      applicationFee: { amount: 19, text: 'Applicants "can submit along with the $19 application fee".', sourceLink: U.freed },
      statusQuote: 'We accept applications on a rolling basis. ... applications must be received by midnight Eastern US time on the last day of that month',
      deadline: '2026-12-31',
      rules: [
        R('country', 'eq', US, 'Any micro or small business owner in the U.S.', U.freed, 'Any micro or small business owner in the US is eligible.'),
        INFO('Women, minority and other underrepresented owners are especially encouraged to apply', U.freed, 'We especially encourage women, minorities and others considered underrepresented or overlooked to apply.')
      ],
      requiredDocuments: ['Online application (the source page does not list specific documents)', '$19 application fee'],
      languageNames: ['English'] }),

    REAL({ name: 'NASE Growth Grants', provider: 'National Association for the Self-Employed (NASE)', type: 'grant', amountMax: 4000,
      story: 'Paid NASE members can apply for a grant of up to $4,000 to grow their business. There is no single yearly deadline; applications are reviewed every quarter (for example, October to December applications are reviewed in January).',
      sourceLink: U.nase, applyLink: U.nase,
      status: 'pending_review', trust: 'unverified',
      holdReason: 'Only paid NASE members can apply ($120 a year, $11.95 a month, $99 a year for veterans, or $45 a month Gold).' + HOLD_FEE,
      applicationFee: { amount: null, text: 'Paid NASE membership is required to apply: $120 Annually, $11.95 Monthly, $99 Annually (Veteran), $45 Monthly (Gold).', sourceLink: U.naseFees },
      statusQuote: 'There is no single annual deadline for NASE Growth Grant applications. ... your application must be completed and submitted during the corresponding three-month period.',
      rules: [
        MAN('You must be an NASE member in good standing when you apply. Annual, Veteran and Gold members can apply right away; Monthly members after 90 days; other levels are not eligible. Membership costs $120 a year (Annual), $11.95 a month (Monthly), $99 a year (Veteran) or $45 a month (Gold).', U.nase, 'must be a member in good standing at the time of application'),
        INFO('Grant funds cannot be used for existing debt or for rent or mortgage payments', U.nase, 'Funds can\'t go toward existing debt or rent/mortgage payments')
      ],
      requiredDocuments: ['Statement of how the grant will be used', 'Business plan', 'Recent tax return or profit/loss statement', 'Photo of you or your business'],
      languageNames: ['English'] }),

    // ----- Competitions and prizes -----
    REAL({ name: 'Heroes Small Business Grant Program (2027)', provider: 'U.S. Chamber of Commerce Foundation, Hiring Our Heroes', type: 'competition', amountMin: 10000, amountMax: 25000,
      story: 'A small business owned by a veteran or military spouse, with 3 to 20 workers, can enter to win one of four $10,000 grants or the $25,000 grand prize. Entries close December 15, 2026 at 11:59 pm EDT, and winners are told by March 29, 2027.',
      sourceLink: U.hoh, applyLink: U.hohApply, countries: [US],
      statusQuote: 'Award program applications must be submitted by December 15, 2026.',
      deadline: '2026-12-15',
      rules: [
        MAN('The applicant owns 51% or more of a for-profit business owned by an honorably discharged veteran or a military spouse', U.hoh, '51% or more owner of a for-profit business owned by an honorably-discharged veteran or military spouse'),
        R('country', 'eq', US, 'The owner is a legal resident of, and lives in, the contiguous 48 states, Alaska or Hawaii (California is included)', U.hoh, 'legal resident of and currently reside in the contiguous 48 states, Alaska and/or Hawaii'),
        MAN('3 to 20 workers, counting owners, full- and part-time employees and 1099 contractors', U.hohApply, '3 to 20 employees, including owners, full or part-time employees, and independent (1099) contractors'),
        R('monthlySales', 'lte', REV_5M_MONTH, 'Annual revenue is under $5 million', U.hohApply, 'Eligible small businesses must have less than $5 million in annual revenue.'),
        MAN('The business is in an economically vulnerable zip code (a Distressed Communities Index stress score of 40 or more), or it shows financial need from hardship beyond the owner\'s control', U.hoh, 'economically vulnerable community or show financial need from hardship beyond the owner\'s control')
      ],
      requiredDocuments: ['Online entry form at hiringourheroes.org/small-business-award (only online entries are accepted). The source does not list required documents.'],
      languageNames: ['English'] }),

    // ----- Added from the second scan (r20..r24), checked 2026-12-04 -----
    REAL({ name: 'Accion Opportunity Fund Small Business Term Loan', provider: 'Accion Opportunity Fund (nonprofit CDFI)', type: 'microloan', amountMax: 250000,
      story: 'A term loan from a nonprofit lender for established small businesses. It goes up to $250k, is repaid over up to 36 months, and has no prepayment penalty. California loans are made under a California Financing Law license. Applicants need 2+ years in business and $300k+ in annual sales, so it suits a busier shop or truck rather than a startup. The online application site was down for maintenance on 2026-12-04, so start from the loan page.',
      sourceLink: U.aof, applyLink: U.aof, countries: [US],
      statusQuote: 'No deadline is published. The loan page links to an online application at apply.aofund.org. On 2026-12-04 that site showed "Our site is currently down for routine maintenance."',
      rules: [
        R('yearsOperating', 'gte', 2, 'At least 2 years in business', U.aof, 'Minimum 2 years in business'),
        R('monthlySales', 'gte', 25000, 'At least $300,000 in annual sales (about $25,000 a month)', U.aof, '$300,000+ in annual sales'),
        MAN('Applicant owns at least 20% of the business', U.aof, '20% ownership of business'),
        MAN('Applicant is 18 or older', U.aof, 'Must be at least 18 years or older'),
        MAN('All shareholders must be US citizens or permanent residents', U.aof, 'All shareholders must be either a US citizen or permanent resident')
      ],
      requiredDocuments: [
        'Basic information about you and your business',
        'Securely connected business bank account',
        'Business tax returns (may be requested)',
        'Voided check from primary bank account (may be requested)',
        'Personal tax returns (after approval, before funding)'
      ],
      languageNames: ['English', 'Spanish'],
      loan: LOAN({ months: 36, upfrontFee: null, earlyRepay: 'No prepayment penalties', rateText: 'Not stated ("Competitive market rates")', termText: 'Up to 36 months',
        feesText: 'No specific rate or fees are listed. The rate is described only as "Competitive market rates". The page states "Accion Opportunity Fund does not charge prepayment penalties."',
        quote: 'Loans up to $250k ... Repayment terms up to 36 months', sourceLink: U.aof }) }),

    REAL({ name: 'Accion Opportunity Fund Food Truck Financing', provider: 'Accion Opportunity Fund (nonprofit CDFI)', type: 'microloan', amountMax: 350000,
      story: 'Financing to buy or build a food truck, set up as an equipment finance agreement or a lease. It goes up to $350k over 36 to 60 months. Startups with food-service experience can qualify with a 10-20% down payment. Existing operators need 2 years of experience and $150k+ in revenue. California loans are made under a California Financing Law license. No rates or fees are published.',
      sourceLink: U.aofTruck, applyLink: 'https://aofund.org/food-truck-financing-contact/', countries: [US],
      statusQuote: 'Contact Us to Get Started',
      rules: [
        MAN('Startups: must have food service experience, FICO 680+ (650-679 reviewed case by case), and put 10-20% down', U.aofTruck, 'Food service experience required'),
        MAN('Existing operators: 2 years of food truck, restaurant or catering experience, FICO 660+, and $150k+ annual revenue', U.aofTruck, '2 years experience in food truck, restaurant, or catering operations'),
        MAN('Must be a US citizen or permanent resident', U.aofTruck, 'Must be a US citizen or Permanent Resident'),
        MAN('No recent bankruptcies or serious delinquencies', U.aofTruck, 'No recent bankruptcies or serious delinquencies')
      ],
      requiredDocuments: [
        'Startups: personal financial statement, 2-3 years personal tax returns, resume, business plan, equipment quote/build sheet, proof of liquidity, 4 months personal bank statements',
        'Existing operators: business financials (P&L, bank statements), 2 years business tax returns, debt schedule, personal financial statement, equipment invoice/quote, 4 months business bank statements'
      ],
      languageNames: ['English'],
      loan: LOAN({ months: 60, upfrontFee: null, rateText: 'Not stated', termText: '36 to 60 months',
        feesText: 'The page lists no rates or fees. Startups need a 10-20% down payment. The deal is structured as an "Equipment Finance Agreement or Lease".',
        quote: 'Financing up to $350k ... 36–60 month terms', sourceLink: U.aofTruck }) }),

    REAL({ name: 'SF Lends (Small Business Microloan Program and partner bank loans)', provider: 'San Francisco Office of the Treasurer & Tax Collector and City Administrator\'s Office', type: 'microloan', amountMin: 5000, amountMax: 250000,
      story: 'A City initiative that refers small businesses to partner-bank loans and lines of credit for day-to-day cash flow. It lists three products: the Heritage Bank of Commerce Small Business Microloan Program ($10k-$150k, loan or line of credit), the U.S. Bank Quick Loan ($5k-$250k) and the U.S. Bank Business Cash Flow Manager ($10k-$250k line of credit). Anyone may apply. Extra referral help is for certified SF Local Business Enterprises with City contracts. Each bank sets its own rates and terms, and the bank decides approval.',
      sourceLink: U.sflends, applyLink: U.sflends, applyRoute: 'field_partner', fieldPartner: 'Heritage Bank of Commerce (Small Business Microloan Program); U.S. Bank (Quick Loan, Business Cash Flow Manager)', regions: ['San Francisco, CA'],
      statusQuote: 'For a smooth application process, let the bank know you are referred by SF Lends. (The page lists no deadline. Last updated May 26, 2026.)',
      rules: [
        INFO('The products are publicly available, so any small business may apply directly to the lender', U.sflends, 'The financial products are publicly available, so anyone may apply.'),
        MAN('Not eligible if the business or any owner is in bankruptcy or filed for bankruptcy in the last 7-10 years', U.sflends, 'Your business or any of the owners are in bankruptcy or have filed for bankruptcy protection in the last 7-10 years'),
        MAN('Not eligible with a history of conviction or pending legal action for a financial crime', U.sflends, 'You have a history of conviction or pending legal action for any financial crime'),
        INFO('The bank alone decides approval', U.sflends, 'Approval for a loan, line of credit, and any other financial product is at the sole discretion of the financial institution providing the financial product.')
      ],
      requiredDocuments: [
        'ID (SSN or EIN and government-issued photo ID)',
        'Profit and Loss statement',
        'Tax returns',
        'Business and personal financial statements',
        'LBE certification letter and City contracts (for LBE referral support)',
        'Stated purpose for the funds',
        'Business credit check'
      ],
      languageNames: ['English'],
      loan: LOAN({ upfrontFee: null, rateText: 'Not stated. Each bank sets its own rate and terms.',
        feesText: 'The SF Lends page does not state rates, terms or fees. Confirm them with each bank.',
        quote: 'Small Business Microloan Program: Loan and Line of Credit, $10,000 - $150,000; Quick Loan: Loan, $5,000 - $250,000; Business Cash Flow Manager: Line of Credit, $10,000 - $250,000', sourceLink: U.sflends }) }),

    REAL({ name: 'Grameen America Microloan (Oakland branch)', provider: 'Grameen America', type: 'microloan', amountMin: 500, amountMax: 2500,
      story: 'A nonprofit microloan for low-income women entrepreneurs. The first loan is $500 to $2,500, and every loan is on a six-month term with weekly repayment. Members in good standing can get larger loans every six months. There are no application, origination, late or monthly fees, and you need no credit score, collateral or business income. Interest is 15% to 18% on a declining balance, and the loan page states an 18% APR, so this is low-barrier credit, not 0% money. The nearest branch to San Francisco is in Oakland. You must live within 15 miles of a branch, form a group with four other entrepreneurs, do a week of training, and attend weekly 30-minute meetings. San Francisco is not on the branch city list, so email Grameen to confirm your address qualifies before you count on it.',
      sourceLink: U.grameen, applyLink: U.grameen, regions: ['Oakland, CA branch (within 15 miles)'],
      statusQuote: 'Please email info@grameenamerica.org to inquire about a loan. If you meet the eligibility requirements, a team member will reach out with next steps.',
      rules: [
        R('womanOwned', 'eq', true, 'Serves low-income women entrepreneurs who want to start or grow a small business', U.grameenFaq, 'provide financial services to low-income women entrepreneurs looking to start or expand a small business.'),
        MAN('Aimed at entrepreneurs living below the federal poverty line', U.grameenFaq, 'Grameen America targets entrepreneurs living below the federal poverty line.'),
        MAN('You must be within 15 miles of a branch. Oakland, CA is listed and San Francisco is not, so confirm with Grameen.', U.grameen, 'Our program requires all members to be near our branch location within a 15-mile radius.'),
        MAN('You must form a group with four other entrepreneurs you know and trust', U.grameen, 'Form a group of four other entrepreneurs in your community that you know and trust.'),
        INFO('No credit score, collateral or business income needed', U.grameen, 'No credit score, collateral, or business income is required to receive a microloan from Grameen America.'),
        MAN('You must do a week of training, then attend a 30-minute meeting every week to make repayments', U.grameen, 'Attend weekly meetings once a week at a specified 30-minute time to make loan repayments.')
      ],
      requiredDocuments: [],
      languageNames: ['English', 'Spanish'],
      loan: LOAN({ rate: 18, ratePer: 'year', months: 6, freq: 'week', upfrontFee: 0, lateFee: 'No late fees',
        rateText: '18% APR on a declining balance (FAQ: 15% to 18%)', termText: 'Six-month term, repaid weekly',
        feesText: 'No application fees. No origination, late or monthly fees.',
        quote: 'Annual percentage rate of 18% on a declining balance. (FAQ: "Our interest rate ranges from 15%-18% on a declining balance." "There are no additional charges such as origination, late or monthly fees." Term: "All loans are on a six-month term." Amount: "Our first-time loan is between $500 and $2,500")', sourceLink: U.grameen,
        estimateNote: 'Estimate uses the stated 18% APR, the six-month term and weekly payments.' }) }),

    REAL({ name: 'Verizon Small Business Digital Ready $10,000 Grant (2026)', provider: 'Verizon, with LISC as grant administrator', type: 'grant', amountMin: 10000, amountMax: 10000,
      story: 'A $10,000 grant for for-profit U.S. small businesses. LISC is giving out 70 grants in 2026. To unlock the application, you open a free Verizon Digital Ready account and finish two eligible courses or events. LISC reviews applications monthly through December 2026, so December is the last review month. Every applicant gets a final decision by January 12, 2027. Apply this month. Priority goes to businesses in under-resourced, low-to-moderate income communities.',
      sourceLink: U.verizon, applyLink: 'https://digitalready.verizonwireless.com/', countries: [US], fundedBy: 'LISC (grant administrator)',
      statusQuote: 'Applications will be reviewed monthly from June through December 2026.',
      deadlineNote: 'No exact deadline is stated. Applications are reviewed monthly from June through December 2026, so December 2026 is the last review month.',
      rules: [
        MAN('Applicant must be at least 18 years old', U.verizon, 'Be 18 years of age or older.'),
        MAN('For-profit businesses only. Nonprofits cannot apply.', U.verizon, 'Non profits are not eligible to apply.'),
        MAN('You must first finish two eligible courses or events on the free Digital Ready platform', U.verizon, 'Complete two eligible courses, virtual events, or in-person events'),
        R('country', 'eq', US, 'Your primary business address must be in the U.S., Puerto Rico or the USVI, so San Francisco qualifies', U.verizon, 'United States of America, Puerto Rico, or the USVI'),
        INFO('Priority goes to businesses in under-resourced, low-to-moderate income (LMI) communities', U.verizon, 'Priority will be given to businesses located in under-resourced LMI communities.')
      ],
      requiredDocuments: [
        'Free Verizon Small Business Digital Ready account ("Any small business can register for free. No Verizon commitment required.")',
        'Proof of completing two eligible courses or events on the platform',
        'If selected as a finalist: business and financial verification documents (W-9, ACH information)'
      ],
      languageNames: ['English', 'Spanish'] }),

    // ----- FICTIONAL warning examples (held for review, never shown to owners) -----
    { id: 'p23', name: 'Sample Federal Small Business Grant Release', provider: 'Sample Grant Release Office', type: 'grant', amountMin: 15000, amountMax: 15000,
      currency: 'USD', sourceLink: 'https://example.org/sample/program-23', lastVerified: '2026-11-15', deadline: null,
      story: 'Claims a federal grant is already approved and asks for a processing fee to release it.',
      rules: [R('country', 'eq', US, 'Business is in the United States'), R('town', 'eq', SF, 'Business is in San Francisco')],
      trust: 'suspicious', status: 'pending_review', sample: true, real: false,
      requiredDocuments: ['Photo ID', 'Processing fee of $250 paid upfront by gift card or Zelle'],
      applyRoute: 'direct', fieldPartner: null, loan: null, fundedPct: 0,
      office: { name: 'Sample Grant Release Office', address: 'Sample Address, Mission District, San Francisco, CA', phone: '+1 415 555 0123', hours: 'Mon-Fri 9:00-17:00' } },
    { id: 'p24', name: 'Sample Fast Cash Advance', provider: 'Sample Quick Capital', type: 'microloan', amountMin: 5000, amountMax: 50000,
      currency: 'USD', sourceLink: 'https://example.org/sample/program-24', lastVerified: '2026-11-16', deadline: null,
      story: 'A merchant cash advance: sold as an advance, repaid like a loan by daily debits from your bank account. We are still checking it.',
      rules: [R('country', 'eq', US, 'Business is in the United States'), R('town', 'eq', SF, 'Business is in San Francisco')],
      trust: 'suspicious', status: 'pending_review', sample: true, real: false,
      requiredDocuments: ['Photo ID', 'Business bank statements (3 months)'],
      applyRoute: 'direct', fieldPartner: null, fundedPct: 0,
      office: { name: 'Sample Quick Capital Office', address: 'Sample Address, Mission District, San Francisco, CA', phone: '+1 415 555 0124', hours: 'Mon-Fri 9:00-17:00' },
      // Factor rate 1.40 over 8 months is the same total as 5% a month flat for 8 months.
      loan: { rate: 5, ratePer: 'month', flat: true, factor: 1.40, upfrontFee: 0, months: 8, freq: 'day', stated: true,
        lateFee: 'Not stated', earlyRepay: 'Not stated; the full factor amount is still owed' } }
  ];

  // ---------- Program helpers (shared by every page) ----------
  // Amount as text: never shows "$0" for an amount the program does not state.
  MF.amountText = function (p) {
    if (!p) return '';
    var lo = typeof p.amountMin === 'number' && p.amountMin > 0 ? p.amountMin : null;
    var hi = typeof p.amountMax === 'number' && p.amountMax > 0 ? p.amountMax : null;
    if (lo != null && hi != null) return lo === hi ? money(hi) : money(lo) + ' - ' + money(hi);
    if (hi != null) return 'Up to ' + money(hi);
    if (lo != null) return 'From ' + money(lo);
    return 'Amount not stated';
  };
  // True only when a loan states both a rate and a term, so its cost can be worked out without guessing.
  MF.loanKnown = function (p) {
    var l = p && p.loan;
    return !!(l && typeof l.rate === 'number' && isFinite(l.rate) && typeof l.months === 'number' && l.months > 0);
  };
  // Input for MF.loan.analyze from a program's stated terms, or null when the terms are not stated.
  MF.loanInput = function (p, principal, weeklySales) {
    if (!MF.loanKnown(p)) return null;
    var l = p.loan, P0 = +principal || p.amountMax || p.amountMin || 0;
    return { principal: P0, upfrontFee: (+l.upfrontFee || 0) + (l.feePct ? P0 * l.feePct / 100 : 0), rate: l.rate, ratePer: l.ratePer || 'year',
      flat: !!l.flat, factor: l.factor, months: l.months, freq: l.freq || 'month', weeklySales: weeklySales };
  };

  MF.SAMPLE_OWNERS = [
    { id: 'o1', name: 'Maria Lopez', phone: '+1 415 555 0101', profile: {
      businessName: 'La Palma Taqueria', businessType: 'food', country: 'US', region: 'California', town: 'San Francisco', neighborhood: 'Mission District',
      currency: 'USD', languages: ['en', 'es'],
      yearsOperating: 4, registered: true, monthlySales: 28000, workers: 2, amountNeeded: 25000,
      purpose: 'A commercial kitchen fridge and equipment for a second food truck',
      hasMobileMoney: true, hasBank: true, womanOwned: true,
      memberships: [{ groupType: 'association', name: 'Mission Merchants Association', borrowsThroughIt: false }],
      goals: 'Open a second food truck', uncertain: [] } },
    { id: 'o2', name: 'Kevin Tran', phone: '+1 415 555 0102', profile: {
      businessName: 'Sunset Spokes', businessType: 'repair', country: 'US', region: 'California', town: 'San Francisco', neighborhood: 'Outer Sunset',
      currency: 'USD', languages: ['en', 'vi'],
      yearsOperating: 1.5, registered: true, monthlySales: 9000, workers: 1, amountNeeded: 8000, purpose: 'Tools and parts inventory',
      hasMobileMoney: true, hasBank: true, womanOwned: false, memberships: [], goals: 'Fix more bikes each week and stock parts', uncertain: [] } },
    { id: 'o3', name: 'Grace Chen', phone: '+1 415 555 0103', profile: {
      businessName: 'Golden Thread Alterations', businessType: 'tailoring', country: 'US', region: 'California', town: 'San Francisco', neighborhood: 'Chinatown',
      currency: 'USD', languages: ['en', 'zh'],
      yearsOperating: 12, registered: null, monthlySales: 6500, workers: 0, amountNeeded: 5000, purpose: 'Two industrial sewing machines',
      hasMobileMoney: false, hasBank: true, womanOwned: true,
      memberships: [{ groupType: 'savings_group', name: 'Chinatown Lending Circle', borrowsThroughIt: true }],
      goals: 'Take on more alteration orders', uncertain: ['registered'] } }
  ];

  // ---------- Money format ----------
  function money(n) {
    var v = Math.round((+n || 0) * 100) / 100, whole = Math.abs(v - Math.round(v)) < 0.005;
    var s = Math.abs(v).toLocaleString('en-US', whole ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (v < 0 ? '-' : '') + '$' + s;
  }

  // ---------- Loan math ----------
  // Payments per year: daily debits happen on business days (about 21 a month, 252 a year).
  var PPY = { day: 252, week: 52, month: 12 };
  function perMonth(rate, per) { return per === 'year' ? rate / 12 : per === 'week' ? rate * 52 / 12 : per === 'day' ? rate * 365 / 12 : rate; }
  function irr(cf) {
    function npv(r) { var s = 0; for (var i = 0; i < cf.length; i++) s += cf[i] / Math.pow(1 + r, i); return s; }
    var lo = -0.99, hi = 10;
    if (npv(0) >= 0) return 0;
    // cf0 > 0, later cf < 0: npv rises with r, so npv(mid) > 0 means rate too high
    for (var k = 0; k < 200; k++) { var mid = (lo + hi) / 2; if (npv(mid) > 0) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  }
  MF.loan = {
    // Inputs: principal, upfrontFee, rate, ratePer (day|week|month|year), flat, months, freq (day|week|month), weeklySales.
    // Optional: factor (total repaid = principal x factor), payment (amount each time), payments (count).
    analyze: function (o) {
      var P0 = +o.principal || 0, fee = +o.upfrontFee || 0, months = +o.months || 1;
      var freq = o.freq === 'week' || o.freq === 'day' ? o.freq : 'month';
      var ppy = PPY[freq], factor = +o.factor || 0;
      var mRate = perMonth(+o.rate || 0, o.ratePer || 'month') / 100;
      var givenCount = +o.payments > 0, givenPay = +o.payment > 0;
      var n = givenCount ? Math.round(+o.payments) : Math.max(1, Math.round(months * ppy / 12));
      var payment, totalRepaid, quoted;
      if (factor > 0) {
        totalRepaid = P0 * factor;
        if (givenPay && !givenCount) n = Math.max(1, Math.round(totalRepaid / +o.payment));
        payment = totalRepaid / n;
        quoted = (factor - 1) * 100; // what a factor rate "sounds like" as a percent
      } else if (givenPay && givenCount) {
        payment = +o.payment; totalRepaid = payment * n;
        quoted = P0 > 0 ? (totalRepaid / P0 - 1) * 100 * ppy / n : 0;
      } else {
        if (o.flat) payment = (P0 + P0 * mRate * months) / n;
        else {
          var r = mRate * 12 / ppy;
          payment = r === 0 ? P0 / n : P0 * r / (1 - Math.pow(1 + r, -n));
        }
        totalRepaid = payment * n;
        quoted = mRate * 1200;
      }
      var moneyInHand = P0 - fee;
      var cf = [moneyInHand]; for (var i = 0; i < n; i++) cf.push(-payment);
      var pr = irr(cf), real = (Math.pow(1 + pr, ppy) - 1) * 100;
      var weeklyEq = freq === 'week' ? payment : freq === 'day' ? payment * 5 : payment * 12 / 52;
      var ws = +o.weeklySales || 0, share = ws > 0 ? weeklyEq / ws * 100 : null;
      var level = share == null ? 'yellow' : share <= 20 ? 'green' : share <= 35 ? 'yellow' : 'red';
      var flags = [];
      if (fee > 0) flags.push('A fee of ' + money(fee) + ' is taken before you get the money.');
      if (factor > 0) flags.push('Factor rate hides the real yearly cost: the charge is fixed on the full amount, so paying it down does not lower it.');
      else if (o.flat) flags.push('Interest is flat: you pay interest on the full amount even after paying some back.');
      if (freq === 'day') flags.push('Payments are taken every business day.');
      if (freq === 'week') flags.push('Payments are every week.');
      if (real > quoted * 1.3) flags.push('The real yearly cost is much higher than the quoted rate.');
      if (real > 50) flags.push('The real yearly cost is above 50 percent.');
      if (level === 'red') flags.push('Payments would take more than 35 percent of your weekly sales.');
      return { moneyInHand: Math.round(moneyInHand), totalRepaid: Math.round(totalRepaid), extraCost: Math.round(totalRepaid - moneyInHand),
        quotedYearlyPct: +quoted.toFixed(1), realYearlyPct: +real.toFixed(1), payment: Math.round(payment), paymentsCount: n, freq: freq,
        weeklyEquivalent: Math.round(weeklyEq), shareOfWeeklySales: share == null ? null : +share.toFixed(1), level: level, flags: flags };
    }
  };
  // Real yearly cost of a loan at its largest amount, or null when the program does not state its terms.
  function realCost(p) {
    var inp = MF.loanInput(p, p.amountMax);
    return inp ? MF.loan.analyze(inp).realYearlyPct : null;
  }

  // ---------- Matching ----------
  // Places: an owner may type a neighborhood, "SF" or "CA"; these all mean the same place.
  var SF_PLACES = ['san francisco', 'sf', 'san francisco, ca', 'san francisco ca', 'city of san francisco', 'mission', 'mission district', 'chinatown',
    'bayview', 'bayview-hunters point', 'tenderloin', 'outer sunset', 'inner sunset', 'sunset', 'richmond', 'outer richmond', 'inner richmond', 'soma',
    'south of market', 'north beach', 'castro', 'haight-ashbury', 'haight', 'nob hill', 'russian hill', 'excelsior', 'financial district', 'downtown',
    'union square', 'marina', 'noe valley', 'potrero hill', 'dogpatch', 'hayes valley', 'japantown', 'western addition', 'fillmore', 'bernal heights',
    'visitacion valley', 'portola', 'glen park', 'ingleside', 'outer mission', 'lower haight', 'pacific heights', 'presidio', 'twin peaks', 'west portal'];
  var COUNTRY_ALIASES = { us: 'US', usa: 'US', 'u.s.': 'US', 'u.s.a.': 'US', 'united states': 'US', 'united states of america': 'US' };
  var REGION_ALIASES = { ca: 'California', calif: 'California', 'calif.': 'California', california: 'California' };
  function isSF(v) { return typeof v === 'string' && SF_PLACES.indexOf(v.trim().toLowerCase()) >= 0; }
  function blank(v) { return v === null || v === undefined || v === ''; }
  function profileValue(profile, key) {
    var v = profile[key], town = profile.town, hood = profile.neighborhood;
    var inSF = isSF(town) || (blank(town) && isSF(hood));
    if (key === 'town') return inSF ? 'San Francisco' : v;
    if (key === 'country') {
      if (typeof v === 'string' && COUNTRY_ALIASES[v.trim().toLowerCase()]) return COUNTRY_ALIASES[v.trim().toLowerCase()];
      return blank(v) && inSF ? 'US' : v;
    }
    if (key === 'region') {
      if (typeof v === 'string' && REGION_ALIASES[v.trim().toLowerCase()]) return REGION_ALIASES[v.trim().toLowerCase()];
      return blank(v) && inSF ? 'California' : v;
    }
    return v;
  }
  function same(a, b) { return typeof a === 'string' && typeof b === 'string' ? a.trim().toLowerCase() === b.trim().toLowerCase() : a === b; }
  var PLACE_KEYS = ['country', 'region', 'town', 'neighborhood'];

  MF.match = function (profile) {
    if (!profile) return [];
    var unc = profile.uncertain || [], out = [];
    MF.PROGRAMS.forEach(function (p) {
      if (p.status !== 'open' || p.trust !== 'verified') return;
      var unsure = false, toConfirm = 0, ok = true, used = [], fit = [], place = [];
      (p.rules || []).forEach(function (r) {
        if (!ok) return;
        if (r.key === 'info' || r.op === 'info') return; // a fact about the program, not a requirement
        used.push(r.text);
        // A rule MicroFind cannot check from the profile: the owner confirms it on the official page.
        if (r.key === 'manual') { toConfirm++; return; }
        if (r.op === 'has') {
          var ms = profile.memberships || [];
          if (unc.indexOf('memberships') >= 0) { unsure = true; return; }
          if (!ms.some(function (m) { return m.groupType === r.value; })) ok = false;
          else fit.push(r.text);
          return;
        }
        var v = profileValue(profile, r.key);
        if (blank(v) || unc.indexOf(r.key) >= 0) { unsure = true; return; }
        var pass = r.op === 'eq' ? same(v, r.value) : r.op === 'gte' ? +v >= r.value : r.op === 'lte' ? +v <= r.value :
          r.op === 'in' ? r.value.some(function (x) { return same(v, x); }) : true;
        if (!pass) ok = false;
        else if (PLACE_KEYS.indexOf(r.key) < 0) fit.push(r.text);
        else place.push(r.text);
      });
      if (!ok) return;
      // Short form of a rule for a reason line: its first sentence, lower-case start, no end stop.
      function brief(t) { t = String(t).split(/\.\s/)[0].replace(/\s*\([^)]*\)/g, ''); return t.charAt(0).toLowerCase() + t.slice(1).replace(/[.\s]+$/, ''); }
      var reasons = fit.map(brief);
      var reason, status = 'qualifies';
      if (unsure) {
        status = 'likely';
        reason = 'You may qualify: most rules fit, but please confirm the details you were unsure about' +
          (toConfirm ? ' and ' + toConfirm + ' more ' + (toConfirm === 1 ? 'rule' : 'rules') + ' on the official page' : '') + '.';
      } else if (toConfirm) {
        status = 'likely';
        reason = 'You may qualify: every rule your agent could check fits you' + (reasons.length ? ' (' + reasons.slice(0, 2).join('; ') + ')' : '') +
          '. Please confirm ' + toConfirm + ' more ' + (toConfirm === 1 ? 'rule' : 'rules') + ' on the official page.';
      } else {
        reason = 'You qualify because ' + (reasons.length ? reasons.join(' and ') :
          'your business is in an area this program serves' + (place.length ? ' (' + brief(place[0]) + ')' : '')) + '.';
      }
      out.push({ program: p, status: status, reason: reason, rulesUsed: used, toConfirm: toConfirm });
    });
    var order = { grant: 0, microloan: 1, crowdfunded_loan: 1, competition: 2 };
    var cost = {};
    function c(p) { if (!(p.id in cost)) cost[p.id] = realCost(p); return cost[p.id]; }
    out.sort(function (a, b) {
      var d = order[a.program.type] - order[b.program.type];
      if (d) return d;
      if (order[a.program.type] === 1) {
        // Lowest real cost first; loans that do not state their terms come after the ones that do.
        var x = c(a.program), y = c(b.program);
        if (x == null && y == null) return 0;
        if (x == null) return 1;
        if (y == null) return -1;
        return x - y;
      }
      return 0;
    });
    return out;
  };

  // ---------- Fine print ----------
  var ITEMS = ['Money in your hand', 'Total you pay back', 'Extra cost of borrowing', 'Interest rate made comparable', 'How interest is counted',
    'Every fee', 'Payment plan', 'Late payment', 'Paying early', 'What you put at risk', 'Automatic deductions', 'Your phone and data',
    'Can the terms change', 'Renewal or rollover', 'Currency', 'Way out'];
  function num(s) { return +String(s).replace(/,/g, ''); }
  function splitSentences(text) {
    return text.split(/(?<=[.!?])\s+|\s*\n\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function sentence(text, re) {
    var parts = splitSentences(text);
    for (var i = 0; i < parts.length; i++) if (re.test(parts[i])) return parts[i];
    return '';
  }
  function amounts(s) {
    var out = [], re = /(?:\$|\bUSD\s*)\s*(\d[\d,]*(?:\.\d+)?)/gi, m;
    while ((m = re.exec(s))) out.push(num(m[1]));
    return out;
  }
  var NOT_PRINCIPAL = /fee|charge|debit|payment|instal|repa|late|penalt|renew|roll ?over|total/i;
  MF.fineprint = function (text, defaults) {
    text = String(text || ''); defaults = defaults || {};
    var t = text.toLowerCase(), L = [], S = splitSentences(text);
    function add(i, fact, src, trap) {
      var q = typeof src === 'string' ? src : src ? sentence(text, src) : '';
      var stated = !!fact;
      L.push({ n: i + 1, item: ITEMS[i], fact: stated ? fact : 'Not stated', quote: q, stated: stated, trap: trap || null });
    }

    // Amount borrowed
    var principalS = S.filter(function (s) { return amounts(s).length && /advance|loan|borrow|approved for|financing|credit/i.test(s) && !NOT_PRINCIPAL.test(s); })[0] ||
      S.filter(function (s) { return amounts(s).length && !NOT_PRINCIPAL.test(s); })[0] || '';
    var principal = principalS ? amounts(principalS)[0] : (+defaults.principal || 0);

    // Price: factor rate or interest rate
    var factorM = t.match(/factor(?:\s+rate)?\s*(?:of|is|:)?\s*(\d+(?:\.\d+)?)/);
    var factor = factorM && +factorM[1] > 1 && +factorM[1] < 3 ? +factorM[1] : 0;
    var rateM = t.match(/([\d.]+)\s*%\s*(?:interest\s*)?(?:per|a|each|every|\/)\s*(day|week|month|year|annum)/) ||
      t.match(/([\d.]+)\s*%\s*(apr|annual|yearly)/);
    var per = rateM ? (/annum|apr|annual|yearly/.test(rateM[2]) ? 'year' : rateM[2]) : null;
    var rate = rateM ? +rateM[1] : null;
    var quotedPer = per;
    if (per === 'day') { rate = rate * 365 / 12; per = 'month'; }

    // Fees taken at the start (renewal and late charges are counted separately)
    var fee = 0, deducted = false, feeList = [];
    S.forEach(function (s) {
      if (!/\bfee|\bcharge/i.test(s) || /\bno (?:fee|charge)|without (?:a )?(?:fee|charge)/i.test(s)) return;
      var nameM = s.match(/([a-z]+)\s+(?:fee|charge)\b/i), name = nameM ? nameM[1].toLowerCase() : 'fee';
      if (/^(?:a|an|the|this|any|of)$/.test(name)) name = 'other';
      var amt = amounts(s)[0], pctM = s.match(/([\d.]+)\s*%/);
      var later = /late|penalt|renew|roll ?over|extend|extension/i.test(s);
      var value = amt != null ? amt : pctM && principal ? principal * (+pctM[1]) / 100 : null;
      feeList.push(name + ' fee ' + (value != null ? money(value) + (later ? ' (only if it applies)' : '') : '(amount not stated' + (later ? ', only if it applies)' : ')')));
      if (later || value == null) return;
      fee += value;
      if (/deduct|taken (?:out|from)|withheld|before (?:you|disburs|funding)|from the (?:advance|loan)/i.test(s)) deducted = true;
    });

    // Payment schedule
    var payS = S.filter(function (s) { return /repa|payment|instal|debit|withdraw/i.test(s) && !/late|penalt|renew|roll ?over/i.test(s); });
    var payText = payS.join(' ').toLowerCase();
    var freq = /daily|every (?:business |working )?day|each (?:business |working )?day|per (?:business )?day/.test(payText) ? 'day' :
      /week|monday|tuesday|wednesday|thursday|friday/.test(payText) ? 'week' : 'month';
    var payStated = payS.length > 0 && (/daily|week|month|day|monday|tuesday|wednesday|thursday|friday/.test(payText));
    var paymentAmt = 0;
    payS.forEach(function (s) {
      if (paymentAmt || /total/i.test(s)) return;
      var v = amounts(s).filter(function (x) { return x !== principal; })[0];
      if (v) paymentAmt = v;
    });
    var countM = payText.match(/(\d+)\s*(?:daily |weekly |monthly |business[- ]day )?(?:payments|instal|debits)/);
    var count = countM ? +countM[1] : 0;
    var termM = t.match(/(?:for|over|term of|within)\s*(\d+)\s*(month|week|day)s?\b/) || t.match(/(\d+)\s*(month|week)s?\b(?! ?ly)/);
    var months = termM ? (termM[2] === 'week' ? +termM[1] * 12 / 52 : termM[2] === 'day' ? +termM[1] * 12 / 365 : +termM[1]) : (+defaults.months || 0);

    var upfront = deducted ? fee : 0, inHand = principal - upfront, a = null, totalOnly = 0;
    if (principal && factor) {
      if (paymentAmt || count || months) {
        a = MF.loan.analyze({ principal: principal, upfrontFee: upfront, factor: factor, payment: paymentAmt, payments: count,
          months: months, freq: freq, weeklySales: defaults.weeklySales });
      } else totalOnly = principal * factor;
    } else if (principal && rate != null && months) {
      a = MF.loan.analyze({ principal: principal, upfrontFee: upfront, rate: rate, ratePer: per, flat: /\bflat\b/.test(t) || !/reducing|declining/.test(t),
        months: months, freq: freq, weeklySales: defaults.weeklySales });
    } else if (principal && paymentAmt && (count || months)) {
      a = MF.loan.analyze({ principal: principal, upfrontFee: upfront, payment: paymentAmt,
        payments: count || Math.max(1, Math.round(months * PPY[freq] / 12)), freq: freq, weeklySales: defaults.weeklySales });
    }
    var flat = /\bflat\b/.test(t), reducing = /reducing|declining/.test(t);

    // 1-3: money in hand, total, extra cost
    add(0, principal ? money(inHand) + (deducted ? ' after the fee is taken out (you borrow ' + money(principal) + ')' : '') : '', principalS || null,
      deducted ? 'You get less than the amount on the offer because a fee is taken first.' : null);
    add(1, a ? money(a.totalRepaid) : totalOnly ? money(totalOnly) : '', /repa|pay back|total|factor/i);
    add(2, a ? money(a.extraCost) : totalOnly ? money(totalOnly - inHand) : '', null);

    // 4: comparable yearly rate
    var rateTrap = [];
    if (factor) rateTrap.push('Factor rate hides the real yearly cost.');
    else if (a && !rateM) rateTrap.push('No yearly rate is stated.');
    else if (rateM && quotedPer !== 'year') rateTrap.push('The rate is quoted per ' + quotedPer + ', not per year.');
    if (a && a.realYearlyPct > 50) rateTrap.push('The real yearly cost is very high.');
    var rateFact = a ? 'About ' + a.realYearlyPct + '% per year' +
      (factor ? ' (the offer only gives a factor rate of ' + factor + ', which sounds like ' + a.quotedYearlyPct + '%)' :
        rateM ? ' (quoted ' + rateM[0] + ')' : ' (worked out from the payments; no rate was quoted)') : '';
    add(3, rateFact, /%|factor|apr/i, rateTrap.length ? rateTrap.join(' ') : null);

    // 5: how interest is counted
    add(4, factor ? 'Factor rate: a fixed charge on the full amount for the whole time' : flat ? 'Flat: on the full amount the whole time' : reducing ? 'On the balance that is left' : '',
      /factor|flat|reducing|declining/i,
      factor ? 'A factor rate works like flat interest: paying it down, or paying early, does not lower the charge.' :
        flat ? 'Flat interest makes the loan cost much more than it sounds.' : null);

    // 6: fees
    add(5, feeList.join('; '), /fee|charge/i, fee && deducted ? 'Fee is deducted upfront.' : null);

    // 7: payment plan
    var every = freq === 'day' ? 'business day' : freq;
    add(6, a ? a.paymentsCount + ' payments of ' + money(a.payment) + ' every ' + every :
      payStated ? (freq === 'day' ? 'Daily payments' : freq === 'week' ? 'Weekly payments' : 'Monthly payments') : '',
      /debit|week|month|daily|instal|repa/i,
      payStated && freq === 'day' ? 'Money is taken every business day, even on slow sales days.' :
        payStated && freq === 'week' ? 'Weekly payments start fast; check your sales can cover them.' : null);

    // 8: late payment
    var lateS = sentence(text, /late|penalt|default/i), late = !!lateS;
    add(7, late ? 'Penalty for late payment' : '', lateS, late && /per day|daily|each day|every day/i.test(lateS) ? 'Late charges grow every day.' : null);

    // 9: paying early
    var earlyRe = /(?:pay(?:ing)?|repay(?:ing|ment)?|pay ?off)[^.\n]*\bearly|\bearly (?:re)?pay|prepay/i, earlyS = sentence(text, earlyRe);
    add(8, earlyS ? (/no (?:fee|charge|penalty)|without (?:a )?(?:fee|charge|penalty)|free of charge/i.test(earlyS) ? 'Allowed with no charge' : 'Mentioned, check for a charge') : '', earlyS);

    // 10: what is at risk
    var risk = [];
    if (/personal guarant|guarantor/.test(t)) risk.push('Personal guarantee: you are personally responsible, not only the business');
    if (/confession of judg/.test(t)) risk.push('Confession of judgment: you agree in advance not to defend yourself in court');
    if (/collateral|security interest|\blien\b|\bucc\b|seize|title/.test(t)) risk.push('Business or personal property can be claimed');
    var riskTrap = risk.length ? ((/confession of judg/.test(t) ? 'A confession of judgment lets the lender ask a court for a judgment against you without you getting to defend yourself first. ' : '') +
      'You could lose personal savings or property if you cannot pay. Have a trusted advisor read this.') : null;
    add(9, risk.join('; '), /guarant|confession|collateral|security interest|lien|ucc|seize|title/i, riskTrap);

    // 11: automatic deductions
    var auto = /\bach\b|auto(?:matic(?:ally)?)?[- ]?(?:deduct|debit|withdraw)|debit(?:ed)? from your|deduct(?:ed)? from your (?:bank|business|checking|account)|withdrawn from your|holdback/.test(t);
    add(10, auto ? 'Money is taken from your bank account automatically' + (freq === 'day' ? ' every business day' : '') : '',
      /\bach\b|automatic|auto|debit|withdrawn/i, auto ? 'Money can leave your account without asking, even when the balance is low.' : null);

    // 12: phone and data
    var phone = /contacts|phone book|call log|\bsms\b|messages|location/.test(t), login = /bank login|banking password|online banking|bank password/.test(t);
    add(11, phone || login ? (login ? 'The lender wants your online banking login' : 'The lender wants access to your phone data') : '',
      /contacts|phone book|call log|sms|messages|location|login|password/i,
      login ? 'Never share your banking login; it gives full access to your account.' : phone ? 'Contacts access can be used to shame you to friends and family.' : null);

    // 13: can terms change
    var change = /(?:may|can|reserve)[^.\n]*(?:change|vary|amend)/.test(t);
    add(12, change ? 'Lender can change the terms' : '', /change|vary|amend/i, change ? 'Terms can change after you sign.' : null);

    // 14: renewal or rollover
    var roll = /roll ?over|renew|extend|extension/.test(t);
    add(13, roll ? 'Renewal or rollover is offered' + (/renew[^.\n]*fee|fee[^.\n]*renew|roll ?over fee/.test(t) ? ', with a fee' : '') : '',
      /roll ?over|renew|extend|extension/i, roll ? 'Renewal or rollover adds new fees and can trap you in debt.' : null);

    // 15: currency
    var foreign = /€|£|\beur\b|\bgbp\b|\bmxn\b|peso|yuan|\brmb\b/.test(t), usd = /\$|\busd\b|dollar/.test(t);
    add(14, foreign ? 'A currency other than US dollars' : usd ? 'US dollars (USD)' : '', /\$|usd|dollar|€|£|eur|peso|yuan/i,
      foreign ? 'Repayments can rise if the exchange rate changes.' : null);

    // 16: way out
    var wayout = /cancel|cooling[- ]off|right to (?:withdraw|rescind)|complain|dispute|regulat/.test(t);
    add(15, wayout ? 'A way to cancel or complain is described' : '', /cancel|cooling|right to|complain|dispute|regulat/i);

    var questions = [];
    L.forEach(function (l) {
      if (!l.stated) questions.push('Please tell me in writing: ' + l.item.toLowerCase() + '?');
      if (l.trap) questions.push('About "' + l.item + '": ' + l.trap + ' Can you explain or remove this?');
    });
    return { lines: L, questions: questions };
  };

  // ---------- Scam check ----------
  MF.scam = function (text) {
    var t = String(text || '').toLowerCase(), reasons = [], bad = 0;
    var feeWord = /(?:upfront|release|processing|registration|activation|clearance|transfer|unlock)\s*(?:fee|charge|payment)/.test(t) ||
      /pay[^.\n]*(?:fee|charge)[^.\n]*(?:before|to receive|to release|to unlock|release)/.test(t);
    if (feeWord && /grant|prize|award|won|winner|funds/.test(t)) { bad += 2; reasons.push('Asks for a fee to release a grant, prize or funds. Real grants do not charge to release money.'); }
    else if (feeWord) { bad++; reasons.push('Asks for a fee before you receive money.'); }
    if (/gift ?cards?|\bzelle\b|wire (?:transfer|the|it|money|funds)|\bwire\b[^.\n]*\$|western union|moneygram|bitcoin|crypto|cash ?app|venmo|prepaid (?:debit )?card/.test(t)) {
      bad += 2; reasons.push('Asks for payment by gift card, Zelle, wire, payment app or crypto. These are common in scams because the money is hard to get back.');
    }
    if (/(?:sba|federal|government|governor|city|state|irs|treasury)[^.\n]*grant|grant[^.\n]*(?:is |has been )?(?:approved|awarded|guaranteed)/.test(t) &&
      /approved|awarded|won|selected|congratulations|guaranteed/.test(t)) {
      bad++; reasons.push('Says a government grant is already approved without an application. Check with the agency through its official website or office, not the contact in this message.');
    }
    if (/you (?:have )?won|congratulations|winner|selected/.test(t)) { bad++; reasons.push('Says you won or were selected without applying.'); }
    if (/urgent|today only|within 24 hours|act now|immediately|expires? (?:today|soon)|last chance|(?:pay|send)[^.\n]*\btoday\b/.test(t)) { bad++; reasons.push('Pushes you to act fast.'); }
    if (/\bpin\b|password|\botp\b|secret code|verification code|bank login|online banking login/.test(t)) { bad += 2; reasons.push('Asks for your PIN, password, login or code. Never share these.'); }
    if (/social security number|\bssn\b/.test(t)) { bad++; reasons.push('Asks for your Social Security number by message.'); }
    if (/guaranteed|no checks|no credit check|everyone qualifies/.test(t)) { bad++; reasons.push('Promises money to everyone with no checks.'); }
    if (/whatsapp only|text only|personal number|send to this number|text this number/.test(t)) { bad++; reasons.push('Asks you to pay or talk through a personal number.'); }
    var rating = bad >= 2 ? 'suspicious' : bad === 1 ? 'unverified' : 'looks_ok';
    if (!reasons.length) reasons.push('No common scam signs found. Still check the provider through an official office.');
    return { rating: rating, reasons: reasons };
  };

  MF.SAMPLE_OFFER = 'SAMPLE OFFER - Sample Quick Capital\n' +
    'You are approved for a $20,000 advance.\n' +
    'Factor rate 1.38.\n' +
    'Repaid by daily ACH debit of $230 from your business account.\n' +
    'A 3% origination fee is deducted from the advance.\n' +
    'A personal guarantee is required.\n' +
    'You agree to a confession of judgment.\n' +
    'A renewal fee applies if you renew early.';

  // ---------- Self checks ----------
  try {
    var a1 = MF.loan.analyze({ principal: 12000, upfrontFee: 0, rate: 12, ratePer: 'year', flat: false, months: 12, freq: 'month', weeklySales: 1500 });
    console.assert(Math.abs(a1.realYearlyPct - 12.68) < 0.2, 'APR declining 12% nominal ~12.68 effective', a1);
    var a2 = MF.loan.analyze({ principal: 20000, upfrontFee: 600, factor: 1.38, payment: 230, freq: 'day', weeklySales: 6500 });
    console.assert(a2.realYearlyPct > a2.quotedYearlyPct * 3, 'factor rate real >> quoted', a2);
    console.assert(MF.PROGRAMS.length === 26, '26 programs (24 real, 2 fictional warning examples)');
    console.assert(MF.PROGRAMS.every(function (p) { return p.sample || /^https:\/\//.test(p.sourceLink); }), 'real programs link to an official https page');
    console.assert(MF.match(MF.SAMPLE_OWNERS[0].profile).length > 0, 'Maria has matches');
    console.assert(MF.match(MF.SAMPLE_OWNERS[2].profile).some(function (m) { return m.status === 'likely'; }), 'Grace has likely');
    console.assert(MF.fineprint(MF.SAMPLE_OFFER).lines.length === 16, '16 fineprint lines');
    console.assert(MF.scam('Pay the release fee to get your grant').rating === 'suspicious', 'scam check');
  } catch (e) { console.warn('MicroFind data self-check error', e); }
})(window.MF);
