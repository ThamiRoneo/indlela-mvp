-- Idempotent seeding from external job APIs (e.g. YubHub).
alter table public.job_listings
  add column if not exists external_id text;

-- Unique external id for upsert. Postgres unique indexes allow multiple NULLs.
create unique index if not exists idx_job_listings_external_id
  on public.job_listings (external_id);
