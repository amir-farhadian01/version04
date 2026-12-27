/** The form in which sign-up stores an address, so one person cannot register it twice. */
export function normalizeEmail(email: string): string {
  const [local, domain] = email.toLowerCase().trim().split('@');
  if (!domain) return email.toLowerCase().trim();
  // Gmail: strip dots and +alias
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return local.replace(/\./g, '').split('+')[0] + '@' + domain;
  }
  return local + '@' + domain;
}
