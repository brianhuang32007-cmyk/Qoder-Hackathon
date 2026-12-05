/**
 * Server entry point. Loads the repo-root .env (if present), then listens on PORT.
 *   npm run dev -w server     (watch mode)
 *   npm run start -w server
 */
import './env';
import { createApp } from './app';
import { modelConfig } from './lib/model';
import { startScheduler } from './scheduler';

// 8791 by default: 8787 is often taken by other local apps on this machine.
const port = Number(process.env.PORT ?? 8791);
createApp().listen(port, () => {
  startScheduler();
  const cfg = modelConfig();
  console.log(`[server] MicroFind agent API on http://localhost:${port}`);
  console.log(cfg.mock ? '[server] Mock mode: no model configured (set MODEL_BASE_URL and MODEL_NAME in .env)' : `[server] Live mode: ${cfg.model} at ${cfg.baseUrl}`);
});
