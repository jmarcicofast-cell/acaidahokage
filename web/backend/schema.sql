create table public.hokage_simulation (
  id int primary key check (id = 1),
  owner_id uuid references auth.users(id) on delete restrict,
  owner_email text not null,
  revision bigint not null default 0,
  data jsonb
);
alter table public.hokage_simulation enable row level security;
revoke all on public.hokage_simulation from public, anon, authenticated;
grant select, update on public.hokage_simulation to service_role;
