function pgErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const code = (error as { code?: string }).code;
  if (code) return code;
  // Drizzle wraps driver errors in DrizzleQueryError, with the original
  // NeonDbError (which carries `.code`) stored on `.cause`.
  return pgErrorCode((error as { cause?: unknown }).cause);
}

/** Postgres unique_violation (23505) — thrown by @neondatabase/serverless as `NeonDbError.code`. */
export function isUniqueViolation(error: unknown): boolean {
  return pgErrorCode(error) === '23505';
}
