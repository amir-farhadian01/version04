// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { requiredEnv, samplePassword } from './lib/required-env.mjs';
import { findSecrets, isScanned } from './lib/secret-patterns.mjs';

const VALUE = 'Made-up-4711'; // not used anywhere

describe('the secret scan', () => {
  it.each([
    ['single quotes', `const password = '${VALUE}'`],
    ['double quotes', `const PASSWORD = "${VALUE}";`],
    ['backticks', `const password = \`${VALUE}\``],
    ['a typed constant', `const PASSWORD: string = '${VALUE}';`],
    ['an object in single quotes', `customer: { email: 'a@example.com', password: '${VALUE}', role: 'customer' },`],
    ['JSON', `{ "password": "${VALUE}" }`],
    ['JSON in a string', `curl -d "{\\"password\\":\\"${VALUE}\\"}"`],
    ['a default value', `const p = process.env.DB_PASSWORD ?? '${VALUE}'`],
    ['a default value of a key in brackets', `const p = process.env['API_KEY'] || "${VALUE}"`],
    ['a hashed value', `await bcrypt.hash("${VALUE}", 10)`],
    ['an account in a text', `console.log("Owner: owner@example.com / ${VALUE}")`],
    ['an account in a table', `| login | \`owner@example.com\` / \`${VALUE}\` |`],
    ['a token', `const accessToken = '${VALUE}'`],
    ['a longer name', `STRIPE_SECRET_KEY: '${VALUE}'`],
    ['words after an equals sign', `const password = 'correct horse battery'`],
    ['a value that only starts like a placeholder', `password: 'example-${VALUE}'`],
    ['a value around a variable', 'password: `${prefix}' + VALUE + '`'],
    ['an escaped character', `password: 'a\\'${VALUE}'`],
    ['a default in a shell', `POSTGRES_PASSWORD: "\${DB_PASSWORD:-${VALUE}}"`],
    ['a hash with a named cost', `bcrypt.hash('${VALUE}', ROUNDS)`],
    ['an address', `const url = 'postgresql://app:${VALUE}@localhost:5432/app'`],
    ['a sign-in call', `await signIn(page, 'a@example.com', '${VALUE}')`],
    ['a typed password', `await page.getByLabel('Password').fill('${VALUE}')`],
  ])('finds %s', (_name, line) => {
    expect(findSecrets(`first line\n${line}`, 'scripts/x.ts')).toMatchObject([{ line: 2 }]);
  });

  it('finds a value without quotes in documents and shell scripts', () => {
    expect(findSecrets(`login: password=${VALUE}`, 'docs/x.md')).toHaveLength(1);
    expect(findSecrets(`ADMIN_PASSWORD=${VALUE}`, 'scripts/x.sh')).toHaveLength(1);
  });

  it.each(['.github/workflows/a.yml', 'config/a.yaml', '.env.example', 'Dockerfile.api'])('finds a setting without quotes in %s', (path) => {
    const setting = path.startsWith('Dockerfile') ? 'ENV DB_PASSWORD=made-up' : '  DB_PASSWORD: made-up';
    expect(isScanned(path)).toBe(true);
    expect(findSecrets(setting, path)).toHaveLength(1);
    expect(findSecrets('DB_PASSWORD=CHANGE_ME\nJWT_SECRET=\n  TOKEN: ${{ secrets.TOKEN }}', path)).toEqual([]);
  });

  it('finds the known forms of real keys everywhere, also in unit tests', () => {
    // In parts, so that this file does not look like a leak itself.
    for (const key of [['-----BEGIN RSA', 'PRIVATE KEY-----'].join(' '), ['sk', 'live', 'a'.repeat(24)].join('_'), 'AKIA' + 'A1'.repeat(8)]) {
      expect(findSecrets(`use(${key})`, 'routes/a.test.ts')).toMatchObject([{ rule: 'key' }]);
    }
  });

  it('never returns the value', () => {
    expect(JSON.stringify(findSecrets(`password: '${VALUE}'`))).not.toContain(VALUE);
  });

  it.each([
    'const password = samplePassword()',
    'password: crypto.randomUUID()',
    "const MOCK_TOKEN = 'mock-token'",
    'POSTGRES_PASSWORD: "${DB_PASSWORD}"',
    'const token = "<your token>"',
    "password: 'synthetic-password'",
    "tooltip: hidden ? 'Show password' : 'Hide password'",
    "PASSWORD_ACCOUNT_EXISTS: 'Sign in with your password first.'",
    'see https://example.com/a / b',
    'postgresql://user:pass@host:5432/db',
    'postgresql://${DB_USER:-postgres}:${DB_PASSWORD:-CHANGE_ME}@postgres:5432/db',
    'const stateToken = `state_${crypto.randomUUID()}_${id}`',
  ])('accepts %s', (line) => {
    expect(findSecrets(line, 'docs/x.md')).toEqual([]);
  });

  it('reads scripts, e2e tests, seeds and documents, and allows made-up values in unit tests', () => {
    for (const path of ['scripts/p1.1-api-test.ts', 'frontend/e2e/utils/auth.ts', 'frontend/e2e/a.spec.ts', 'prisma/seed.ts', 'docs/TESTING.md', '.github/workflows/ci.yml', 'routes/auth.test.ts']) {
      expect(isScanned(path), path).toBe(true);
    }
    for (const path of ['package-lock.json', 'a.png']) {
      expect(isScanned(path), path).toBe(false);
    }
    for (const path of ['routes/auth.test.ts', 'routes/__tests__/a.ts', 'flutter_project/test/a_test.dart']) {
      expect(findSecrets(`password: '${VALUE}'`, path), path).toEqual([]);
    }
  });
});

describe('values from the environment', () => {
  it('names the missing variable', () => {
    expect(() => requiredEnv('VERIFY_PASSWORD', {})).toThrow('VERIFY_PASSWORD is missing');
    expect(() => samplePassword({ SAMPLE_PASSWORD: ' ' })).toThrow('SAMPLE_PASSWORD is missing');
  });

  it('refuses a short one without showing it', () => {
    expect(() => samplePassword({ SAMPLE_PASSWORD: 'abc' })).toThrow(/^SAMPLE_PASSWORD is too short(?!.*abc)/);
    expect(samplePassword({ SAMPLE_PASSWORD: VALUE })).toBe(VALUE);
  });
});
