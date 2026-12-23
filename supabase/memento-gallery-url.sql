-- Optional external photo gallery link (e.g. Picdrop) per archive memento.
-- Idempotent; run once in production.
alter table mementos add column if not exists gallery_url text;
