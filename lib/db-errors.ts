// Drizzle wraps the driver error: its message is the failed SQL and the
// PostgreSQL error, with the SQLSTATE code, is in `cause`.
export function isUniqueViolation(error: unknown) {
  for (let current = error; current instanceof Object; current = (current as { cause?: unknown }).cause)
    if ((current as { code?: unknown }).code === "23505") return true;
  return false;
}
