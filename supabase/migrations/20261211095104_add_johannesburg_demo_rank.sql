-- Johannesburg Gap 7 demo target
-- Seed one deterministic rank and route for the Johannesburg demo.
-- This migration intentionally creates no fare_reports; demo transport remains UI-only.

insert into public.ranks (name, city, province)
values ('Johannesburg Park Station Taxi Rank', 'Johannesburg', 'Gauteng')
on conflict (name) do update
set city = excluded.city,
    province = excluded.province;

insert into public.routes (rank_id, destination)
select id, 'Johannesburg CBD'
from public.ranks
where name = 'Johannesburg Park Station Taxi Rank'
on conflict do nothing;

-- Attach the live YubHub Johannesburg listing when already seeded.
-- Keep its salary null if YubHub did not provide one.
update public.job_listings jl
set rank_id = r.id,
    route_id = rt.id
from public.ranks r
join public.routes rt on rt.rank_id = r.id
where r.name = 'Johannesburg Park Station Taxi Rank'
  and rt.destination = 'Johannesburg CBD'
  and (
    jl.location ilike '%Johannesburg%'
    or jl.title ilike '%Johannesburg%'
  );
