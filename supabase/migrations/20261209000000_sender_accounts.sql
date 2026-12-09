-- Várias contas Gmail remetentes por CRM. Aditiva; aplicar ANTES do deploy.
-- O backfill de email_campaigns.account_id precisa rodar antes do novo runner subir.
begin;
set local lock_timeout = '5s';

alter table public.email_accounts add column if not exists is_default boolean not null default false;
-- Hoje há no máximo uma conta por dono: ela vira a padrão.
update public.email_accounts set is_default = true
 where owner_id in (select owner_id from public.email_accounts group by owner_id having count(*) = 1);

alter table public.email_accounts drop constraint if exists uq_email_accounts_owner_provider;
drop index if exists public.uq_email_accounts_owner_provider;
create unique index if not exists uq_email_accounts_owner_email on public.email_accounts (owner_id, lower(email));
create unique index if not exists uq_email_accounts_one_default on public.email_accounts (owner_id) where is_default;

alter table public.email_campaigns add column if not exists account_id bigint references public.email_accounts(id) on delete set null;
update public.email_campaigns c set account_id = a.id
  from public.email_accounts a
 where c.account_id is null and a.owner_id = c.owner_id and a.is_default;
commit;
