-- SOUS SOL member password login. Idempotent; run once in production.
begin;

-- scrypt hash (see lib/password.ts); null = member still logs in with the mailed code only.
alter table members add column if not exists password_hash text;
-- null = permanent code (invite); set = one-time recovery code that dies after use or expiry.
alter table members add column if not exists access_token_expires_at timestamptz;
-- Part of the signed sous_pass cookie; bumping it logs out every other device.
alter table members add column if not exists session_version integer not null default 1;

commit;
