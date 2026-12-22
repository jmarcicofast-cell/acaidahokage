-- DO NOT RUN before staging/validation and before hokage-store understands state.production.
-- Retain a restricted rollback snapshot (never public). Remove only order/test financial
-- activity from the live row; retain menu, accounts, team, supplier/stock configuration.
begin;
create table if not exists public.hokage_cutover_backup (
  id int primary key check(id=1),
  saved_at timestamptz not null default now(),
  revision bigint not null,
  data jsonb not null
);
alter table public.hokage_cutover_backup enable row level security;
revoke all on public.hokage_cutover_backup from public,anon,authenticated,service_role;
do $$
declare
  current_row public.hokage_simulation%rowtype;
  s jsonb;
  next_stock jsonb;
  test_keys text[];
begin
  select * into current_row from public.hokage_simulation where id=1 for update;
  if not found or current_row.data is null then raise exception 'Store not initialized'; end if;
  s:=current_row.data->'state';
  if coalesce((s->>'production')::boolean,false) then raise exception 'Already in production; do not reset'; end if;
  if current_row.owner_id is null then raise exception 'Owner has not claimed the store'; end if;
  if jsonb_typeof(s->'stock') is distinct from 'array' or jsonb_typeof(s->'orders') is distinct from 'array' then
    raise exception 'Unexpected state; inspect before migrating';
  end if;
  if exists(select 1 from jsonb_array_elements(s->'orders') o where o->>'key' like 'hokage-real:%' or o ? 'payment') then
    raise exception 'Real orders detected; refuse to delete';
  end if;
  insert into public.hokage_cutover_backup(id,revision,data) values(1,current_row.revision,current_row.data);
  -- Undo only test order debit/return records. Keep manually configured stock and purchases.
  select coalesce(array_agg(prefix || (o->>'id')),array[]::text[]) into test_keys
    from jsonb_array_elements(s->'orders') o cross join unnest(array['start','return']) prefix;
  select coalesce(jsonb_agg(to_jsonb(v) order by ix),'[]'::jsonb) into next_stock
  from (
    select ix,(x::text::numeric-coalesce((select sum(coalesce((m->'delta'->((ix-1)::int))::text::numeric,0))
      from jsonb_array_elements(coalesce(s->'moves','[]'::jsonb)) m where (m->>'key')=any(test_keys)),0)) v
    from jsonb_array_elements(s->'stock') with ordinality as x(x,ix)
  ) vals;
  if exists(select 1 from jsonb_array_elements(next_stock) x where x::text::numeric<0)
    then raise exception 'Stock reconciliation requires manual review'; end if;
  s:=s||jsonb_build_object('orders','[]'::jsonb,'cash','[]'::jsonb,'closed','[]'::jsonb,'trip',0,'production',true,'stock',next_stock,
    'moves',(select coalesce(jsonb_agg(m order by ord),'[]'::jsonb) from jsonb_array_elements(coalesce(s->'moves','[]'::jsonb)) with ordinality as a(m,ord)
      where not coalesce(m->>'key'=any(test_keys),false)),
    'deliverySettings',jsonb_build_object('enabled',false,'version',coalesce((s->'deliverySettings'->>'version')::int,0)+1));
  -- Keep 'next' increasing to prevent reusing order IDs and confusing stale links.
  update public.hokage_simulation set data=current_row.data||jsonb_build_object('state',s,'customers','{}'::jsonb,'destinations','{}'::jsonb),revision=revision+1 where id=1;
end $$;
commit;
