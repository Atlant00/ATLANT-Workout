-- Выполнить в SQL Editor собственного проекта Supabase.
create table if not exists public.atlant_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
alter table public.atlant_state enable row level security;
revoke all on public.atlant_state from anon, authenticated;
grant select, insert, update on public.atlant_state to authenticated;
drop policy if exists own_read on public.atlant_state;
create policy own_read on public.atlant_state for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists own_insert on public.atlant_state;
create policy own_insert on public.atlant_state for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists own_update on public.atlant_state;
create policy own_update on public.atlant_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
