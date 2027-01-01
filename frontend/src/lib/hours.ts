/** The same rule as the server's: a day closes after it opens, or past midnight up to 06:00. */
export const closesAfter = (open: string, close: string) =>
  Boolean(open && close) && (open < close || (close < open && close <= '06:00'))
