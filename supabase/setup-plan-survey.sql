-- "Help Us Plan" survey for the Katie & Freddie wedding site.
-- Run this once in the Supabase SQL Editor as the project owner.
-- It only adds a new table (public.plan_survey) and two functions. It does not
-- change public.households, public.guests, public.rsvp or the RSVP functions.
-- Safe to run again: it won't delete any answers already saved.
--
-- One answer per invitation: a household answers once (household_id), and a
-- guest invited on their own (no household) answers once (guest_id).
-- Guests can come back and update their answers until you take the page down.

create table if not exists public.plan_survey (
  survey_id bigint generated always as identity primary key,
  household_id bigint,
  guest_id bigint,
  attending text not null check (attending in ('yes', 'unsure', 'no')),
  stay_overnight text check (stay_overnight in ('yes', 'maybe', 'no')),
  coach_bus text check (coach_bus in ('yes', 'maybe', 'no')),
  notes text check (char_length(notes) <= 1000),
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plan_survey_one_invitation check ((household_id is null) <> (guest_id is null))
);

create unique index if not exists plan_survey_household_unique
  on public.plan_survey (household_id)
  where household_id is not null;

create unique index if not exists plan_survey_guest_unique
  on public.plan_survey (guest_id)
  where guest_id is not null;

-- The browser never reads or writes the table directly, only through the
-- two functions below.
alter table public.plan_survey enable row level security;
revoke all privileges on table public.plan_survey from anon, authenticated;

-- Find an invitation by first and last name, with any survey answers already given.
drop function if exists public.lookup_plan_survey(text, text);

create or replace function public.lookup_plan_survey(
  p_first_name text,
  p_last_name text
)
returns table (
  match_key text,
  household_id bigint,
  guest_id bigint,
  first_name character varying,
  middle_name character varying,
  last_name character varying,
  prefix character varying,
  suffix character varying,
  household_nickname character varying,
  household_last_name character varying,
  attending text,
  stay_overnight text,
  coach_bus text,
  notes text
)
language sql
stable
security definer
set search_path = ''
as $function$
  with matching_guests as (
    select distinct g.household_id, g.guest_id
    from public.guests as g
    where nullif(btrim(p_first_name), '') is not null
      and nullif(btrim(p_last_name), '') is not null
      and lower(btrim(g.first_name)) = lower(btrim(p_first_name))
      and lower(btrim(g.last_name)) = lower(btrim(p_last_name))
  )
  select distinct
    case
      when matched.household_id is null then 'guest:' || matched.guest_id::text
      else 'household:' || matched.household_id::text
    end as match_key,
    matched.household_id,
    member.guest_id,
    member.first_name,
    member.middle_name,
    member.last_name,
    member.prefix,
    member.suffix,
    home.household_nickname,
    home.household_last_name,
    answer.attending,
    answer.stay_overnight,
    answer.coach_bus,
    answer.notes
  from matching_guests as matched
  join public.guests as member
    on (
      matched.household_id is not null
      and member.household_id = matched.household_id
    ) or (
      matched.household_id is null
      and member.guest_id = matched.guest_id
    )
  left join public.households as home
    on home.household_id = matched.household_id
  left join public.plan_survey as answer
    on (matched.household_id is not null and answer.household_id = matched.household_id)
    or (matched.household_id is null and answer.guest_id = matched.guest_id)
  order by match_key, member.guest_id;
$function$;

-- Save (or update) one invitation's answers. The name typed into the lookup
-- must belong to that invitation, so a guest can only answer for their own.
create or replace function public.submit_plan_survey(
  p_first_name text,
  p_last_name text,
  p_household_id bigint,
  p_guest_id bigint,
  p_attending text,
  p_stay_overnight text,
  p_coach_bus text,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  clean_notes text := nullif(btrim(coalesce(p_notes, '')), '');
  stay text := p_stay_overnight;
  bus text := p_coach_bus;
begin
  if (p_household_id is null) = (p_guest_id is null) then
    raise exception 'Send either a household or a single guest, not both.';
  end if;

  if p_attending is null or p_attending not in ('yes', 'unsure', 'no') then
    raise exception 'Please answer whether you are planning to come.';
  end if;

  -- Rooms and the bus only matter for people who might come.
  if p_attending = 'no' then
    stay := null;
    bus := null;
  else
    if stay is null or stay not in ('yes', 'maybe', 'no') then
      raise exception 'Please answer the overnight question.';
    end if;
    if bus is null or bus not in ('yes', 'maybe', 'no') then
      raise exception 'Please answer the coach bus question.';
    end if;
  end if;

  if char_length(coalesce(clean_notes, '')) > 1000 then
    raise exception 'Notes must be 1000 characters or fewer.';
  end if;

  if not exists (
    select 1
    from public.guests as g
    where lower(btrim(g.first_name)) = lower(btrim(coalesce(p_first_name, '')))
      and lower(btrim(g.last_name)) = lower(btrim(coalesce(p_last_name, '')))
      and (
        (p_household_id is not null and g.household_id = p_household_id)
        or (p_guest_id is not null and g.guest_id = p_guest_id and g.household_id is null)
      )
  ) then
    raise exception 'That invitation was not found.';
  end if;

  if p_household_id is not null then
    insert into public.plan_survey (household_id, attending, stay_overnight, coach_bus, notes)
    values (p_household_id, p_attending, stay, bus, clean_notes)
    on conflict (household_id) where household_id is not null
    do update set
      attending = excluded.attending,
      stay_overnight = excluded.stay_overnight,
      coach_bus = excluded.coach_bus,
      notes = excluded.notes,
      updated_at = now();
  else
    insert into public.plan_survey (guest_id, attending, stay_overnight, coach_bus, notes)
    values (p_guest_id, p_attending, stay, bus, clean_notes)
    on conflict (guest_id) where guest_id is not null
    do update set
      attending = excluded.attending,
      stay_overnight = excluded.stay_overnight,
      coach_bus = excluded.coach_bus,
      notes = excluded.notes,
      updated_at = now();
  end if;
end;
$function$;

revoke all on function public.lookup_plan_survey(text, text) from public, anon, authenticated;
revoke all on function public.submit_plan_survey(text, text, bigint, bigint, text, text, text, text) from public, anon, authenticated;
grant execute on function public.lookup_plan_survey(text, text) to anon;
grant execute on function public.submit_plan_survey(text, text, bigint, bigint, text, text, text, text) to anon;

-- Handy for reading the answers in Supabase (run on its own, any time):
--
-- select coalesce(h.household_nickname, h.household_last_name, g.first_name || ' ' || g.last_name) as invitation,
--        s.attending, s.stay_overnight, s.coach_bus, s.notes, s.updated_at
-- from public.plan_survey s
-- left join public.households h on h.household_id = s.household_id
-- left join public.guests g on g.guest_id = s.guest_id
-- order by s.updated_at desc;
