-- RSVP browser access for the Katie & Freddie wedding site.
-- Run this in the Supabase SQL Editor as the project owner.
-- The browser only gets EXECUTE access to these narrow functions; it does not
-- get direct table access to the household, guest, or RSVP tables.

do $check$
begin
  if exists (
    select 1
    from public.rsvp
    where guest_id is not null
    group by guest_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate RSVP rows exist for a guest. Resolve them before applying this setup.';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'rsvp'
      and column_name = 'rsvp_id'
      and (column_default is not null or is_identity = 'YES')
  ) then
    raise exception 'public.rsvp.rsvp_id needs an identity or sequence default before RSVP submissions can be saved.';
  end if;
end;
$check$;

create unique index if not exists rsvp_guest_id_unique
  on public.rsvp (guest_id)
  where guest_id is not null;

alter table public.households enable row level security;
alter table public.guests enable row level security;
alter table public.rsvp enable row level security;

revoke all privileges on table public.households from anon, authenticated;
revoke all privileges on table public.guests from anon, authenticated;
revoke all privileges on table public.rsvp from anon, authenticated;

-- PostgreSQL does not allow CREATE OR REPLACE to change a table-returning
-- function's output columns, so remove the previous lookup signature first.
drop function if exists public.lookup_wedding_household(text, text);

create or replace function public.lookup_wedding_household(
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
  rehearsal_invite boolean,
  household_nickname character varying,
  household_last_name character varying,
  rsvp_id bigint,
  wedding_rsvp boolean,
  rehearsal_rsvp boolean,
  dietary_restriction character varying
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
    member.rehearsal_invite,
    home.household_nickname,
    home.household_last_name,
    response.rsvp_id,
    response.wedding_rsvp,
    response.rehearsal_rsvp,
    response.dietary_restriction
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
  left join public.rsvp as response
    on response.guest_id = member.guest_id
  order by match_key, member.last_name, member.first_name, member.guest_id;
$function$;

create or replace function public.submit_household_rsvp(
  p_household_id bigint,
  p_answers jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  answer_count integer;
  distinct_guest_count integer;
  inserted_count integer;
begin
  if p_answers is null or jsonb_typeof(p_answers) is distinct from 'array' then
    raise exception 'RSVP answers must be a JSON array.';
  end if;

  answer_count := jsonb_array_length(p_answers);
  if answer_count < 1 or answer_count > 30 then
    raise exception 'RSVP must include between 1 and 30 guests.';
  end if;

  select count(distinct (answer.value ->> 'guest_id')::bigint)
  into distinct_guest_count
  from jsonb_array_elements(p_answers) as answer(value);

  if distinct_guest_count <> answer_count then
    raise exception 'Each guest must appear exactly once in the RSVP.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_answers) as answer(value)
    where jsonb_typeof(answer.value -> 'wedding_rsvp') is distinct from 'boolean'
       or (
         jsonb_typeof(answer.value -> 'rehearsal_rsvp') is distinct from 'boolean'
         and jsonb_typeof(answer.value -> 'rehearsal_rsvp') is distinct from 'null'
       )
       or length(coalesce(answer.value ->> 'dietary_restriction', '')) > 500
  ) then
    raise exception 'RSVP answers have invalid attendance or dietary information.';
  end if;

  if p_household_id is null then
    if answer_count <> 1 then
      raise exception 'An individual invitation can only submit one guest.';
    end if;
  elsif not exists (
    select 1
    from public.guests as guest
    where guest.household_id = p_household_id
  ) then
    raise exception 'Household invitation was not found.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_answers) as answer(value)
    join public.rsvp as response
      on response.guest_id = (answer.value ->> 'guest_id')::bigint
  ) then
    raise exception 'One or more guests have already submitted. Contact Katie & Freddie at katiefreddiewedding@gmail.com to request a change.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_answers) as answer(value)
    where not exists (
      select 1
      from public.guests as guest
      where guest.guest_id = (answer.value ->> 'guest_id')::bigint
        and (
          (p_household_id is null and guest.household_id is null)
          or guest.household_id = p_household_id
        )
    )
  ) then
    raise exception 'One or more guests do not belong to this invitation.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_answers) as answer(value)
    join public.guests as guest
      on guest.guest_id = (answer.value ->> 'guest_id')::bigint
    where (guest.rehearsal_invite is true
           and jsonb_typeof(answer.value -> 'rehearsal_rsvp') is distinct from 'boolean')
       or (guest.rehearsal_invite is not true
           and jsonb_typeof(answer.value -> 'rehearsal_rsvp') is distinct from 'null')
  ) then
    raise exception 'Rehearsal responses must match each guest invitation.';
  end if;

  insert into public.rsvp (
    guest_id,
    household_id,
    wedding_rsvp,
    rehearsal_rsvp,
    dietary_restriction
  )
  select
    answer.guest_id,
    p_household_id,
    answer.wedding_rsvp,
    answer.rehearsal_rsvp,
    nullif(btrim(answer.dietary_restriction), '')
  from jsonb_to_recordset(p_answers) as answer(
    guest_id bigint,
    wedding_rsvp boolean,
    rehearsal_rsvp boolean,
    dietary_restriction text
  )
  on conflict (guest_id) where guest_id is not null
  do nothing;

  get diagnostics inserted_count = row_count;
  if inserted_count <> answer_count then
    raise exception 'One or more guests have already submitted. Contact Katie & Freddie at katiefreddiewedding@gmail.com to request a change.';
  end if;
end;
$function$;

revoke all on function public.lookup_wedding_household(text, text) from public, anon, authenticated;
revoke all on function public.submit_household_rsvp(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.lookup_wedding_household(text, text) to anon;
grant execute on function public.submit_household_rsvp(bigint, jsonb) to anon;
