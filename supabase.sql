-- Run once in Supabase Dashboard -> SQL Editor.
create table if not exists public.golub_state (
  id text primary key check (id = 'main'),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.golub_state enable row level security;
grant select, insert, update, delete on public.golub_state to service_role;

create or replace function public.golub_state_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists golub_state_updated_at on public.golub_state;
create trigger golub_state_updated_at
before update on public.golub_state
for each row execute function public.golub_state_touch_updated_at();
