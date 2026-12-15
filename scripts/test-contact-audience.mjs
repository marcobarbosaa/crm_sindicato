import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contactRecipients } from '../lib/contact-audience.ts';

const row = (over) => ({ companyId: 1, companyName: 'A', contactId: 1, contactName: 'x', email: 'a@x.com', invalidEmail: null, ...over });

test('um envio por endereço, ignorando caixa e repetidos', () => {
  const r = contactRecipients([row(), row({ companyId: 2, contactId: 2, email: ' A@X.com ' }), row({ contactId: 3, email: 'b@x.com' })]);
  assert.deepEqual(r.recipients.map(x => x.recipient), ['a@x.com', 'b@x.com']);
});

test('descarta sem e-mail, formato inválido e inválido conhecido', () => {
  const r = contactRecipients([row({ email: null }), row({ email: 'i3.@gmail.com' }), row({ email: 'ruim@x.com', invalidEmail: 'RUIM@x.com' })]);
  assert.equal(r.recipients.length, 0);
  assert.equal(r.withoutEmail, 1);
  assert.equal(r.invalidEmail, 2);
});
