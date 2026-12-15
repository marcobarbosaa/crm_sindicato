-- Marcação de associada inadimplente (controle manual do sindicato).
alter table public.companies
  add column if not exists is_delinquent boolean not null default false;
