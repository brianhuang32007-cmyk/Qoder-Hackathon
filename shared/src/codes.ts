/**
 * Fixed code lists. UI text for every code lives in web/src/i18n/*.json
 * (keys shown next to each list), never in components. Warnings are fixed,
 * human-checked text per AGENTS.md, so agents return codes, not prose.
 */

/**
 * The 16-line fine print checklist (AGENTS.md, Terms Agent, "Fine print check"),
 * in display order. i18n key: "fineprint.item.<code>.label" and ".help".
 */
export const CHECKLIST_ITEM_CODES = [
  'money_in_hand', //          1. Money in your hand
  'total_repaid', //           2. Total you pay back
  'extra_cost', //             3. Extra cost of borrowing
  'yearly_rate', //            4. Interest rate, made comparable (yearly)
  'interest_method', //        5. How interest is counted (flat or declining)
  'fees', //                   6. Every fee, by name and amount
  'payment_plan', //           7. Payment plan
  'late_payment', //           8. Late payment
  'early_repayment', //        9. Paying early
  'collateral_risk', //       10. What you put at risk
  'automatic_deductions', //  11. Automatic deductions
  'phone_data_access', //     12. Your phone and data
  'rate_changes', //          13. Can the terms change
  'renewal_rollover', //      14. Renewal or rollover
  'currency', //              15. Currency
  'way_out', //               16. Way out (cooling-off, complaints, regulator)
] as const;
export type ChecklistItemCode = (typeof CHECKLIST_ITEM_CODES)[number];

/** Known traps (AGENTS.md "Known traps to flag"). i18n key: "fineprint.trap.<code>". */
export const TRAP_FLAG_CODES = [
  'fees_deducted_upfront',
  'rate_without_yearly',
  'flat_rate_presented_as_normal',
  'required_savings_or_insurance',
  'payments_start_immediately',
  'unlimited_penalties',
  'excessive_collateral',
  'contacts_access',
  'auto_rollover_fees',
  'important_not_stated',
] as const;
export type TrapFlagCode = (typeof TRAP_FLAG_CODES)[number];

/** TermsReport warning flags (AGENTS.md Terms Agent "Flag:"). i18n key: "terms.flag.<code>". */
export const WARNING_FLAG_CODES = [
  'very_high_interest',
  'hidden_fees',
  'payments_exceed_income',
  'early_repayment_penalty',
  'multiple_lenders',
  'foreign_currency',
] as const;
export type WarningFlagCode = (typeof WARNING_FLAG_CODES)[number];

/** TrustReport reason codes (AGENTS.md Trust Agent "Checks"). i18n key: "trust.reason.<code>". */
export const TRUST_REASON_CODES = [
  'recognized_provider',
  'listed_on_official_site',
  'unknown_provider',
  'not_on_official_site',
  'upfront_fee_requested',
  'bank_login_requested',
  'payment_to_release_funds',
  'guaranteed_approval',
  'pressure_or_urgency',
  'needs_operator_review',
] as const;
export type TrustReasonCode = (typeof TRUST_REASON_CODES)[number];

/** Business types used in the demo. i18n key: "business_type.<code>". */
export const BUSINESS_TYPES = [
  'vegetable_seller',
  'fruit_seller',
  'fish_seller',
  'food_stall',
  'small_shop',
  'tailor',
  'hair_salon',
  'repair_shop',
  'farm',
  'other',
] as const;
export type BusinessTypeCode = (typeof BUSINESS_TYPES)[number];

/** Languages with UI files in the demo. Others are listed on the picker as "coming soon". */
export const SUPPORTED_LANGUAGES = ['en', 'sw'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/**
 * Fixed DEMO exchange rates: local currency units per 1 USD. Round
 * approximations for the demo only, not live rates. Any screen that shows a
 * converted amount must say "approximate, demo rate". Used by
 * server/src/lib/loanMath.ts (foreign-currency loans) and metrics.
 */
export const DEMO_UNITS_PER_USD: Record<string, number> = {
  USD: 1,
  KES: 130,
  INR: 85,
  MXN: 18,
};

/** Fallback demo currency display locale per currency (Intl.NumberFormat). */
export const CURRENCY_LOCALES: Record<string, string> = {
  KES: 'en-KE',
  INR: 'en-IN',
  MXN: 'es-MX',
  USD: 'en-US',
};
