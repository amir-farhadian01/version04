// Fails when a password, key or token is written in a tracked file. Prints places, never values.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { findSecrets, isScanned } from './lib/secret-patterns.mjs';

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0').filter(isScanned);
let found = 0;
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') continue; // deleted, not committed yet
    throw error;
  }
  for (const { line, rule } of findSecrets(text, file)) {
    found += 1;
    console.error(`${file}:${line} ${rule}`);
  }
}
if (found) {
  console.error(`${found} possible secrets. Read them from the environment instead.`);
  process.exit(1);
}
console.log(`No secrets in ${files.length} files.`);
