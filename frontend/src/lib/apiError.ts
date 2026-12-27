export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    const candidate = error as { message?: unknown; response?: { data?: { error?: unknown; message?: unknown } } };
    const apiMessage = candidate.response?.data?.error ?? candidate.response?.data?.message ?? candidate.message;
    if (typeof apiMessage === 'string' && apiMessage.trim()) return apiMessage;
  }
  return fallback;
}

/** The stable `code` of an answer of the server, for texts of our own. */
export function apiErrorCode(error: unknown): string | undefined {
  const code = (error as { response?: { data?: { code?: unknown } } } | null)?.response?.data?.code;
  return typeof code === 'string' ? code : undefined;
}
