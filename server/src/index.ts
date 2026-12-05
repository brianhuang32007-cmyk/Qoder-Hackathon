/**
 * Server entry point. Loads the repo-root .env (if present), then listens on PORT.
 *   npm run dev -w server     (watch mode)
 *   npm run start -w server
 */
import './env';
import { createApp } from './app';
import { modelConfig, prewarmModel } from './lib/model';
import { startScheduler } from './scheduler';

// 8791 by default: 8787 is often taken by other local apps on this machine.
const port = Number(process.env.PORT ?? 8791);
createApp().listen(port, () => {
  startScheduler();
  prewarmModel();
  const cfg = modelConfig();
  console.log(`[server] MicroFind agent API on http://localhost:${port}`);
  console.log(cfg.mock ? '[server] Mock mode: no model configured (set MODEL_PROVIDER=qoder, or MODEL_BASE_URL and MODEL_NAME, in .env)' : `[server] Live mode: ${cfg.model} ${cfg.provider === 'qoder' ? 'via Qoder CLI' : `at ${cfg.baseUrl}`}`);
});

// MicroFind stops this server with SIGTERM. Exit through process.exit so the
// warm qodercli processes (lib/model.ts) are stopped too.
for (const sig of ['SIGTERM', 'SIGINT'] as const) process.on(sig, () => process.exit(0));
