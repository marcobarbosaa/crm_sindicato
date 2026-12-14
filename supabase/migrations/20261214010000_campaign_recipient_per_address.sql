-- Campanhas por contatos podem ter mais de um endereço por empresa.
-- A unicidade existe como constraint (schema.sql) ou como índice (drizzle).
alter table public.email_campaign_recipients
  drop constraint if exists uq_campaign_recipient_company;
drop index if exists public.uq_campaign_recipient_company;
create unique index uq_campaign_recipient_company
  on public.email_campaign_recipients (campaign_id, company_id, recipient);
