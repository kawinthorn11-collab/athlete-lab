-- Accounts, synced logs and Pro. Every table is closed until a policy opens it.
-- A signed-in person reaches only rows carrying their own user_id. Nobody but the payment webhook writes subscriptions.

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000),
  updated_at timestamptz not null default now()
);

-- One row per finished workout or cardio session, as the app stores it. `deleted` tells other devices to drop it too.
create table public.workout_logs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[a-z]:[0-9A-Za-z-]{1,40}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.nutrition_logs (like public.workout_logs including all);
create table public.body_metrics (like public.workout_logs including all);
-- LIKE copies checks and keys but not foreign keys.
alter table public.nutrition_logs add foreign key (user_id) references auth.users (id) on delete cascade;
alter table public.body_metrics add foreign key (user_id) references auth.users (id) on delete cascade;

create table public.subscriptions (
  provider text not null,
  provider_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null check (plan in ('monthly', 'yearly', 'lifetime')),
  status text not null,
  renews_at timestamptz,
  ends_at timestamptz,
  event_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (provider, provider_id)
);

create index on public.workout_logs (user_id, updated_at);
create index on public.nutrition_logs (user_id, updated_at);
create index on public.body_metrics (user_id, updated_at);
create index on public.subscriptions (user_id);

-- The server's clock decides the order of changes, whatever a device claims.
create function public.touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger touch before insert or update on public.profiles for each row execute function public.touch();
create trigger touch before insert or update on public.workout_logs for each row execute function public.touch();
create trigger touch before insert or update on public.nutrition_logs for each row execute function public.touch();
create trigger touch before insert or update on public.body_metrics for each row execute function public.touch();
create trigger touch before insert or update on public.subscriptions for each row execute function public.touch();

-- The same rule as src/plan.js. Takes no argument, so nobody can ask about somebody else.
create function public.is_pro() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = auth.uid()
      and (s.status in ('active', 'on_trial', 'past_due')
        or (s.status = 'cancelled' and s.ends_at > now())
        or (s.plan = 'lifetime' and s.status = 'paid'))
  );
$$;
revoke all on function public.is_pro() from public, anon;
grant execute on function public.is_pro() to authenticated;

alter table public.profiles enable row level security;
alter table public.workout_logs enable row level security;
alter table public.nutrition_logs enable row level security;
alter table public.body_metrics enable row level security;
alter table public.subscriptions enable row level security;

-- Supabase grants new tables to the browser roles by default. Take that back, then give only what is used.
revoke all on public.profiles, public.workout_logs, public.nutrition_logs, public.body_metrics, public.subscriptions from anon, authenticated;
grant select, insert, update, delete on public.profiles, public.workout_logs, public.nutrition_logs, public.body_metrics to authenticated;
grant select on public.subscriptions to authenticated;

-- Reading and deleting your own rows always works, so nobody's log is held back when Pro ends. Writing is Cloud Sync, a Pro feature.
do $$
declare t text;
begin
  foreach t in array array['profiles', 'workout_logs', 'nutrition_logs', 'body_metrics'] loop
    execute format('create policy "read own" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "delete own" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "add own" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id and (select public.is_pro()))', t);
    execute format('create policy "change own" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and (select public.is_pro()))', t);
  end loop;
end $$;
create policy "read own" on public.subscriptions for select to authenticated using ((select auth.uid()) = user_id);

-- Payment events can arrive twice or out of order. Only a newer one changes a row, and a purchase never moves to another account.
create function public.apply_subscription(
  p_provider text, p_provider_id text, p_user_id uuid, p_plan text, p_status text,
  p_renews_at timestamptz, p_ends_at timestamptz, p_event_at timestamptz
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from auth.users where id = p_user_id) then
    return false; -- The account was deleted. Nothing to unlock.
  end if;
  insert into public.subscriptions as s (provider, provider_id, user_id, plan, status, renews_at, ends_at, event_at)
  values (p_provider, p_provider_id, p_user_id, p_plan, p_status, p_renews_at, p_ends_at, p_event_at)
  on conflict (provider, provider_id) do update
    set plan = excluded.plan, status = excluded.status, renews_at = excluded.renews_at, ends_at = excluded.ends_at, event_at = excluded.event_at
    where s.user_id = excluded.user_id and s.event_at <= excluded.event_at;
  return found;
end $$;
revoke all on function public.apply_subscription(text, text, uuid, text, text, timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_subscription(text, text, uuid, text, text, timestamptz, timestamptz, timestamptz) to service_role;
