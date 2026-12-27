/**
 * Finds passwords, keys and tokens that are written in a file. A finding has the
 * line and the rule, never the value, so the output is safe in a public log.
 */
const NAME = String.raw`(?:password|passwd|pwd|secret(?:_?key)?|api_?key|token|private_?key|access_?key)`;
const re = (source, flags = 'gi') => new RegExp(source, flags);
const Q = String.raw`(["'\x60])`;
const VALUE = String.raw`((?:\\.|(?!\1).){8,})\1`;

// The last group of each pattern is the value.
const RULES = [
  // password = 'x', "password": "x", PASSWORD: string = `x`
  { rule: 'assigned value', pattern: re(String.raw`${NAME}["'\x60]?\s*(?::\s*string\s*)?[:=]\s*${Q}${VALUE}`) },
  // \"password\": \"x\" inside another string
  { rule: 'assigned value', pattern: re(String.raw`${NAME}\\["']\s*[:=]\s*\\["']([^"'\\]{8,})`) },
  // process.env.PASSWORD ?? 'x'
  { rule: 'default value', pattern: re(String.raw`${NAME}["'\x60]?\]?\)?\s*(?:\?\?|\|\|)\s*${Q}${VALUE}`) },
  // ${PASSWORD:-x}
  { rule: 'default value', pattern: re(String.raw`\$\{\w*${NAME}:?[-=]([^}]{6,})\}`) },
  // hash('x', 10)
  { rule: 'hashed value', pattern: re(String.raw`\bhash(?:Sync)?\(\s*${Q}((?:(?!\1).){6,})\1\s*,\s*[\w.]+\s*\)`) },
  // name@example.com / x
  { rule: 'account with a password', pattern: /[\w.+-]+@[\w-]+\.[\w.-]+["'`]?\s+\/\s+["'`]?((?=[^\s"'`]*\d)[^\s"'`|]{6,})/g },
  // signIn('name@example.com', 'x')
  { rule: 'account with a password', pattern: /@[\w-]+\.[\w.-]+["'`]\s*,\s*(["'`])((?=[^"'`]*\d)[^\s"'`]{6,})\1/g },
  // page.getByLabel('Password').fill('x')
  { rule: 'typed value', pattern: re(String.raw`password.{0,40}\.(?:fill|type)\(\s*${Q}((?:(?!\1).){6,})\1`) },
  // postgresql://name:x@host, also with ${NAME} parts
  { rule: 'address with a password', pattern: /\b[a-z][a-z+]*:\/\/(?:\$\{[^}]*\}|[^\s:/@"'`$])+:([^\s@/"'`]{3,})@/gi },
];
// PASSWORD=x in documents, shell scripts and settings
const UNQUOTED = { rule: 'assigned value', pattern: re(String.raw`${NAME}=((?=[^\s"'\x60]*\d)[^\s"'\x60$<{(,;&)]{8,})`) };
// PASSWORD: x and PASSWORD=x, also without a digit
const SETTING = { rule: 'assigned value', pattern: re(String.raw`^[\s-]*(?:ENV\s+|ARG\s+)?\w*${NAME}\s*[:=]\s*([^\s"'#$][^\s"'#]{5,})\s*(?:#.*)?$`) };
// Real keys have a known form. These are looked for in every text file, unit tests included.
const KEYS = {
  rule: 'key',
  pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:[sr]k_live_|whsec_|sk-ant-|github_pat_|gh[pousr]_|xox[abprs]-)[\w-]{16,}|\bsk_test_\w{20,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[\w-]{35}/,
};

const TEXT = /(?:\.(?:[cm]?[jt]sx?|dart|sh|py|ps1|json|ya?ml|toml|sql|mdx?|txt|html|xml|plist|properties|gradle|kts?|swift|patch|example)|Dockerfile[^/]*)$/;
const SKIPPED = /(?:^|\/)(?:node_modules|dist|build)\/|package-lock\.json$/;
/** Unit tests use made-up values and reach no real account. Scripts and e2e tests do sign in. */
const UNIT_TEST = /(?:^|\/)__tests__\/|\.test\.[cm]?[jt]sx?$|_test\.dart$/;
const SETTINGS = /\.(?:ya?ml|properties|example)$|Dockerfile[^/]*$/;

/** Values that say themselves that they are none. Each form must match as a whole. */
const PLACEHOLDER = new RegExp(
  [
    String.raw`change[_-]?me`,
    String.raw`pass|password|postgres`, // examples, and the disposable database of CI
    String.raw`(?:synthetic|fake|mock|fixture|example|wrong)(?:-[a-z]+)*-?(?:password|secret|token|key|value)`,
    String.raw`[A-Z]+(?:_[A-Z]+)+`, // the name of a variable
    String.raw`\[redacted[\w-]*\]`,
  ].map((form) => `^${form}$`).join('|'),
);
const isLabel = (value) => /^[\p{L}][\p{L}’',.!?()-]*(?: [\p{L}’',.!?()–-]+)+$/u.test(value);
/** What is left of a value without ${x}, <x> and {{x}}. */
const literal = (value) => value.replace(/\$\{\{.*?\}\}|\$\{[^}]*\}|<[^>]*>|\{\{.*?\}\}|\$[A-Z_]+/g, '');

function isWritten(match) {
  const value = match[match.length - 1];
  if (PLACEHOLDER.test(value)) return false;
  // A sentence is a label in an object or a list of texts, not after a "=".
  if (isLabel(value) && !/=\s*\\?["'`]/.test(match[0])) return false;
  const rest = literal(value);
  return rest === value || (rest.length >= 8 && /\d/.test(rest));
}

export const isScanned = (path) => TEXT.test(path) && !SKIPPED.test(path);

export function findSecrets(text, path = '') {
  const rules = UNIT_TEST.test(path) ? [] : [...RULES];
  if (/\.(?:mdx?|txt|sh)$/.test(path)) rules.push(UNQUOTED);
  if (SETTINGS.test(path)) rules.push(SETTING);
  return text.split('\n').flatMap((line, index) => {
    if (KEYS.pattern.test(line)) return [{ line: index + 1, rule: KEYS.rule }];
    const hit = rules.find(({ pattern }) => [...line.matchAll(pattern)].some(isWritten));
    return hit ? [{ line: index + 1, rule: hit.rule }] : [];
  });
}
