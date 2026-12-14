import dotenv from 'dotenv';
import path from 'node:path';
import { PROJECT_ROOT } from './paths';

let loaded = false;

/** Loads .env.local / .env from the project root regardless of cwd. */
export function loadDeepWorksEnv(): void {
  if (loaded) return;
  loaded = true;
  dotenv.config({
    path: [path.join(PROJECT_ROOT, '.env.local'), path.join(PROJECT_ROOT, '.env')],
    quiet: true,
  });
}

export function getGeminiApiKey(): string | null {
  loadDeepWorksEnv();
  const key = process.env.GEMINI_API_KEY;
  if (!key || !key.trim() || key.startsWith('MY_')) return null;
  return key.trim();
}

export function isGeminiKeyConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}
