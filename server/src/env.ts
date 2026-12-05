/** Loads the repo-root .env (if any) before anything reads process.env. Import first. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const rootEnv = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env');
try {
  process.loadEnvFile(rootEnv);
} catch {
  // No .env file: fine. Agents run in mock mode until a model is configured.
}
