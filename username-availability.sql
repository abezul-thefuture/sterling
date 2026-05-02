-- Run this in Supabase SQL Editor to make username checks reliable with RLS enabled.

-- 1) Keep usernames case-insensitive unique.
create unique index if not exists profiles_username_unique_lower
on public.profiles (lower(username))
where username is not null;

-- 2) Server-side availability function (bypasses RLS safely).
create or replace function public.is_username_available(candidate_username text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select not exists (
    select 1
    from public.profiles p
    where lower(p.username) = lower(trim(candidate_username))
  );
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;
