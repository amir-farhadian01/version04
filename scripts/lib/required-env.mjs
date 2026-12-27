/** Reads a value that must never be written in the code. The error names the variable, never a value. */
export function requiredEnv(name, env = process.env) {
  const value = env[name];
  if (!value?.trim()) throw new Error(`${name} is missing. Set it in your shell or in .env (see .env.example).`);
  return value;
}

/** The one password of all sample accounts of the seed. */
export function samplePassword(env = process.env) {
  const value = requiredEnv('SAMPLE_PASSWORD', env);
  if (value.length < 8) throw new Error('SAMPLE_PASSWORD is too short. Use at least 8 characters.');
  return value;
}
