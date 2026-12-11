-- Task 7A: FR-19 observation source tracking (paper fallback, NFR-04) and
-- per-session configurable observation slot times within the fixed
-- 12:40-13:00 window (defaults 12:44/12:49/12:54/12:59 seeded by trigger).

alter table public.observations
  add column if not exists source public.submission_source not null default 'online'::public.submission_source;
alter table public.observations
  add constraint observations_source_check
  check (source in ('online'::public.submission_source, 'paper'::public.submission_source));

grant select, insert, update on public.observations to authenticated;

do $$
declare
  r record;
begin
  for r in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.observation_slots'::regclass
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%12:44%'
  loop
    execute format('alter table public.observation_slots drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.observation_slots
  add constraint observation_slots_slot_time_check
  check (slot_time >= time '12:40' and slot_time <= time '13:00');
