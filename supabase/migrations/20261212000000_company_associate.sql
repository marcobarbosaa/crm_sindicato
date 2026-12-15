-- Marcação de empresa associada ao sindicato (origem: e-Sind).
alter table public.companies
  add column if not exists is_associate boolean not null default false;
