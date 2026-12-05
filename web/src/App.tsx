/**
 * PLACEHOLDER by the architect. Owned by the frontend-design agent, who
 * replaces this with the router (ROUTES from @gff/shared) and AppShell.
 * Text here is temporary; real UI text must come from web/src/i18n/*.json.
 */
import { ROUTES } from '@gff/shared';

export default function App() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 24 }}>
      <p>Global Funding Finder (Demo) placeholder. Routes defined: {Object.keys(ROUTES).length}</p>
    </main>
  );
}
