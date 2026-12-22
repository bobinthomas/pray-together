-- Prayer and language choices on the profile

alter table public.profiles
  add column if not exists languages text[] not null default '{en}',
  add column if not exists prayers text[] not null default '{rosary}';
