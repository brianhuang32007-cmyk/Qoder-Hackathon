/**
 * Web route paths. Single source of truth for:
 *  - web/src/App.tsx (react-router routes)
 *  - server/src/lib/nextStep.ts (NextStep.target_screen)
 *  - links between screens.
 * Full screen-to-file map: docs/ARCHITECTURE.md.
 */
export const ROUTES = {
  // Owner view
  welcome: '/',
  signIn: '/sign-in',
  gettingStarted: '/start',
  home: '/home',
  agentsAtWork: '/agents',
  matches: '/matches',
  programDetail: '/programs/:id',
  applyStepByStep: '/apply/:programId',
  compare: '/compare',
  finePrint: '/fine-print',
  scamCheck: '/scam-check',
  myPapers: '/papers',
  mySales: '/sales',
  reminders: '/reminders',
  profile: '/profile',
  settings: '/settings',
  help: '/help',
  about: '/about',
  // Advisor view
  advisorHome: '/advisor',
  // Operator view
  operatorDashboard: '/operator',
} as const;

export type RouteName = keyof typeof ROUTES;
export type RoutePath = (typeof ROUTES)[RouteName];

/**
 * Fill ":param" segments. Query strings are appended from `query`.
 * Example: buildPath(ROUTES.programDetail, { id: 'ke-001' }) -> "/programs/ke-001"
 * Example: buildPath(ROUTES.compare, {}, { ids: 'a,b' }) -> "/compare?ids=a%2Cb"
 */
export function buildPath(
  path: string,
  params: Record<string, string> = {},
  query: Record<string, string> = {},
): string {
  const filled = path.replace(/:([A-Za-z]+)/g, (_m, key: string) => encodeURIComponent(params[key] ?? ''));
  const qs = Object.entries(query)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  return qs ? `${filled}?${qs}` : filled;
}
