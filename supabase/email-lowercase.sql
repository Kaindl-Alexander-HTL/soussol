-- One spelling per email address: "Ryan@Gmail.com" and "ryan@gmail.com" are the same person.
-- Idempotent; run once in production. Fails loudly (and changes nothing) if two members differ only in case.
begin;

update members set email = lower(trim(email)) where email <> lower(trim(email));
update applications set email = lower(trim(email)) where email <> lower(trim(email));
update registrations set email = lower(trim(email)) where email <> lower(trim(email));

create unique index if not exists members_email_lower_key on members (lower(email));

commit;
