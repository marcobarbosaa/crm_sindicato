// Regras puras das contas remetentes (sem imports, para serem testadas sem banco).
export const MAX_SENDER_ACCOUNTS = 5;

export type SenderAccountLite = { id: number; email: string; isDefault: boolean };
export type ConnectDecision = { action: "update"; id: number } | { action: "insert"; isDefault: boolean } | { action: "limit" };

export function maxSenderAccounts(env?: { MAX_SENDER_ACCOUNTS?: string }): number {
  const raw = env?.MAX_SENDER_ACCOUNTS;
  return typeof raw === "string" && /^\d+$/.test(raw) && Number(raw) >= 1 ? Number(raw) : MAX_SENDER_ACCOUNTS;
}

export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

export function decideConnect(existing: SenderAccountLite[], email: string, max: number): ConnectDecision {
  const found = existing.find(account => normalizeEmail(account.email) === normalizeEmail(email));
  if (found) return { action: "update", id: found.id };
  if (existing.length >= max) return { action: "limit" };
  return { action: "insert", isDefault: existing.length === 0 };
}

export function pickSenderAccount<T extends { id: number; isDefault: boolean }>(accounts: T[], requestedId?: number | null): T | undefined {
  if (requestedId != null) return accounts.find(account => account.id === requestedId);
  return accounts.find(account => account.isDefault) ?? [...accounts].sort((a, b) => a.id - b.id)[0];
}

export function nextDefaultAfterRemoval(accounts: SenderAccountLite[], removedId: number): number | null {
  const removed = accounts.find(account => account.id === removedId);
  if (!removed?.isDefault) return null;
  const remaining = accounts.filter(account => account.id !== removedId).sort((a, b) => a.id - b.id);
  return remaining[0]?.id ?? null;
}
