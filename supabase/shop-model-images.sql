-- Model photos per product (the piece being worn), shown after the product shots.
alter table public.products add column if not exists model_images text[] not null default '{}';
