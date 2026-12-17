-- The store remains private. Only active store deliveries with a linked
-- courier get a GPS slot. The random primary key is all a DELETE broadcasts.
create table public.hokage_tracking (
  id uuid primary key default gen_random_uuid(),
  order_id integer not null unique,
  picked_at timestamptz,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  accuracy double precision check (accuracy >= 0 and accuracy < 'Infinity'::float8),
  captured_at timestamptz,
  reported_at timestamptz
);
create table public.hokage_tracking_access (
  viewer uuid not null,
  tracking_id uuid not null references public.hokage_tracking(id) on delete cascade,
  can_send boolean not null default false,
  primary key (viewer,tracking_id)
);
create index hokage_tracking_access_slot on public.hokage_tracking_access(tracking_id);

alter table public.hokage_tracking enable row level security;
alter table public.hokage_tracking_access enable row level security;
revoke all on public.hokage_tracking, public.hokage_tracking_access from public, anon, authenticated;
grant select,insert,delete on public.hokage_tracking, public.hokage_tracking_access to service_role;
grant select on public.hokage_tracking, public.hokage_tracking_access to authenticated;
grant update (picked_at,latitude,longitude,accuracy,captured_at) on public.hokage_tracking to authenticated;

create policy own_tracking_access on public.hokage_tracking_access for select to authenticated
  using (viewer = (select auth.uid()));
create policy read_delivery on public.hokage_tracking for select to authenticated
  using (id in (select tracking_id from public.hokage_tracking_access where viewer = (select auth.uid())));
create policy send_delivery on public.hokage_tracking for update to authenticated
  using (id in (select tracking_id from public.hokage_tracking_access where viewer = (select auth.uid()) and can_send))
  with check (id in (select tracking_id from public.hokage_tracking_access where viewer = (select auth.uid()) and can_send));

-- An explicit pickup precedes the first fix. Never trust the phone for the
-- pickup or receipt time. Reject late uploads and out-of-order measurements.
create function public.hokage_validate_fix() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.picked_at is null then
    if new.picked_at is null or num_nonnulls(new.latitude,new.longitude,new.accuracy,new.captured_at) > 0 then
      raise exception 'Confirme a retirada antes de enviar a posição.';
    end if;
    new.picked_at := statement_timestamp();
  else
    new.picked_at := old.picked_at;
    if num_nonnulls(new.latitude,new.longitude,new.accuracy,new.captured_at) <> 4
      or new.captured_at <= old.captured_at
      or new.captured_at < statement_timestamp() - interval '45 seconds'
      or new.captured_at > statement_timestamp() + interval '15 seconds' then
      raise exception 'Posição ausente ou desatualizada.';
    end if;
    new.reported_at := statement_timestamp();
  end if;
  return new;
end $$;
revoke execute on function public.hokage_validate_fix() from public,anon,authenticated;
create trigger validate_delivery_fix before update on public.hokage_tracking
  for each row execute function public.hokage_validate_fix();

-- Runs in the same transaction as dispatch, cancellation, completion or
-- role changes. A replacement courier must confirm a new pickup.
create function public.hokage_sync_tracking(store jsonb, owner_uid uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  delivery jsonb;
  courier uuid;
  slot uuid;
  active uuid[] := '{}';
begin
  for delivery in select value from jsonb_array_elements(store->'state'->'orders')
      where value->>'status' = '3' and value->>'delivery' is distinct from 'ifood'
  loop
    select key::uuid into courier from jsonb_each(store->'team')
      where value->>'role' = 'entregador' and value->>'driver' = delivery->>'driver';
    if courier is null then continue; end if;
    select t.id into slot from public.hokage_tracking t
      join public.hokage_tracking_access a on a.tracking_id=t.id and a.can_send
      where t.order_id=(delivery->>'id')::integer and a.viewer=courier;
    if slot is null then
      delete from public.hokage_tracking where order_id=(delivery->>'id')::integer;
      insert into public.hokage_tracking(order_id) values ((delivery->>'id')::integer) returning id into slot;
      insert into public.hokage_tracking_access(viewer,tracking_id,can_send) values (courier,slot,true);
    end if;
    active := array_append(active,slot);
    delete from public.hokage_tracking_access where tracking_id=slot and not can_send;
    insert into public.hokage_tracking_access(viewer,tracking_id)
      select owner_uid,slot where owner_uid is not null
      union select key::uuid,slot from jsonb_each(store->'team')
        where value->>'role' in ('gerente','atendimento')
      on conflict do nothing;
  end loop;
  delete from public.hokage_tracking where not (id=any(active));
end $$;
revoke execute on function public.hokage_sync_tracking(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.hokage_sync_tracking(jsonb,uuid) to service_role;

create function public.hokage_track_store_change() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  perform public.hokage_sync_tracking(new.data,new.owner_id);
  return new;
end $$;
revoke execute on function public.hokage_track_store_change() from public,anon,authenticated;
create trigger sync_delivery_tracking after insert or update of data,owner_id on public.hokage_simulation
  for each row execute function public.hokage_track_store_change();
select public.hokage_sync_tracking(data,owner_id) from public.hokage_simulation where id=1;
alter publication supabase_realtime add table public.hokage_tracking;
