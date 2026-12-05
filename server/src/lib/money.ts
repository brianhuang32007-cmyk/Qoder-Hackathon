/** Money as owners read it: "$12,000" for dollars, "KES 12,000" for other codes. */
export function fmtMoney(n: number | null | undefined, cur = 'USD'): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'Not stated';
  const c = (cur || 'USD').toUpperCase();
  const neg = n < 0 ? '-' : '';
  const v = Math.abs(Math.round(n)).toLocaleString('en-US');
  return c === 'USD' ? `${neg}$${v}` : `${neg}${c} ${v}`;
}
