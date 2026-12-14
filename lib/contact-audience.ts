export type ContactAudienceRow = {
  companyId: number; companyName: string; contactId: number; contactName: string | null;
  email: string | null; invalidEmail: string | null;
};

// Ponto antes do @ e pontos duplicados são rejeitados pelo Gmail.
const VALID = /^[^\s@.]+(\.[^\s@.]+)*@[^\s@.]+(\.[^\s@.]+)+$/;

// Um envio por endereço: sócios e contadores se repetem entre empresas do mesmo grupo.
export function contactRecipients(rows: ContactAudienceRow[]) {
  const seen = new Set<string>();
  const recipients: (ContactAudienceRow & { recipient: string })[] = [];
  let withoutEmail = 0, invalidEmail = 0, repeated = 0;
  for (const row of rows) {
    const recipient = row.email?.trim().toLowerCase() || "";
    if (!recipient) withoutEmail++;
    else if (!VALID.test(recipient) || recipient === row.invalidEmail?.trim().toLowerCase()) invalidEmail++;
    else if (seen.has(recipient)) repeated++;
    else { seen.add(recipient); recipients.push({ ...row, recipient }); }
  }
  return { recipients, withoutEmail, invalidEmail, repeated };
}
