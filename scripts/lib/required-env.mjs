import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

// The .env of the repository, also for e2e tests that run in frontend/.
config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

/** Reads a value that must never be written in the code. The error names the variable, never a value. */
export function requiredEnv(name, env = process.env) {
  const value = env[name];
  if (!value?.trim()) throw new Error(`${name} is missing. Set it in your shell or in .env (see .env.example).`);
  return value;
}

/** The password of the sample owner and support, who can open the admin panel. Same as the others unless set. */
export function sampleAdminPassword(env = process.env) {
  return env.SAMPLE_ADMIN_PASSWORD?.trim() ? samplePassword({ SAMPLE_PASSWORD: env.SAMPLE_ADMIN_PASSWORD }) : samplePassword(env);
}

/** The one password of all other sample accounts of the seed. */
export function samplePassword(env = process.env) {
  const value = requiredEnv('SAMPLE_PASSWORD', env);
  if (value.length < 8) throw new Error('SAMPLE_PASSWORD is too short. Use at least 8 characters.');
  return value;
}
