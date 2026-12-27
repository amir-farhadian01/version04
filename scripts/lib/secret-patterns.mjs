/**
 * Finds passwords, keys and tokens that are written in a file. A finding has the
 * line and the rule, never the value, so the output is safe in a public log.
 */
const NAME = String.raw`(?:password|passwd|pwd|secret|api_?key|token|private_?key|access_?key)`;

const RULES = [
  // password = 'x', "password": "x", password: `x`, \"password\": \"x\", const PASSWORD: string = 'x'
  { rule: 'assigned value', pattern: new RegExp(String.raw`${NAME}\\?["'\x60]?\s*(?::\s*string\s*)?[:=]\s*\\?(["'\x60])((?:(?!\1|\\).){8,})`, 'gi') },
  // process.env.PASSWORD ?? 'x'
  { rule: 'default value', pattern: new RegExp(String.raw`${NAME}["'\x60]?\]?\)?\s*(?:\?\?|\|\|)\s*(["'\x60])((?:(?!\1|\\).){8,})`, 'gi') },
  // bcrypt.hash('x', 10)
  { rule: 'hashed value', pattern: /\bhash(?:Sync)?\(\s*(["'`])((?:(?!\1).){6,})\1\s*,\s*\d/gi },
  // sample@example.com / x
  { rule: 'account with a password', pattern: /[\w.+-]+@[\w-]+\.[\w.-]+(["'`]?)\s+\/\s+["'`]?((?=[^\s"'`]*\d)[^\s"'`|]{6,})/g },
];
// PASSWORD=x in documents and shell scripts
const UNQUOTED = { rule: 'assigned value', pattern: new RegExp(String.raw`${NAME}()=((?=[^\s"'\x60]*\d)[^\s"'\x60$<{(,;&)]{8,})`, 'gi') };

const SCANNED = /(?:\.(?:[cm]?[jt]sx?|dart|sh|py|ps1|json|ya?ml|toml|sql|md|mdx|txt|html)|Dockerfile[^/]*)$/;
/** Unit tests use made-up values and reach no real account. Scripts and e2e tests do sign in, so they are scanned. */
const SKIPPED = /(?:^|\/)(?:node_modules|dist|build|__tests__)\/|\.test\.[cm]?[jt]sx?$|_test\.dart$|package-lock\.json$/;

const isPlaceholder = (value) =>
  /\s/.test(value) || // a label or a sentence
  /^(?:[$<{%]|\[redacted)/.test(value) || // ${VALUE}, <value>, {{value}}, [redacted]
  /^(?:synthetic|fake|mock|fixture|example|placeholder|change[_-]?me|your[_-]|my[_-])/i.test(value);

export const isScanned = (path) => SCANNED.test(path) && !SKIPPED.test(path);

export function findSecrets(text, path = '') {
  const rules = /\.(?:md|mdx|txt|sh)$/.test(path) ? [...RULES, UNQUOTED] : RULES;
  return text.split('\n').flatMap((line, index) => {
    const hit = rules.find(({ pattern }) => [...line.matchAll(pattern)].some((match) => !isPlaceholder(match[2])));
    return hit ? [{ line: index + 1, rule: hit.rule }] : [];
  });
}
