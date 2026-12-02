-- Preserve the existing Outer + Inner audience until an admin explicitly changes it.
begin;
alter table public.mementos add column if not exists visibility text not null default 'outer'
  check (visibility in ('public', 'outer', 'inner'));
-- Media stays in private storage; the application checks audience before serving it.
commit;
