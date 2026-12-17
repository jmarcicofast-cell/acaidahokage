-- Run as postgres in a test database. All synthetic data is rolled back.
begin;
set local role service_role;
select public.hokage_sync_tracking(
  '{"state":{"orders":[{"id":1230001,"status":3,"driver":0},{"id":1230002,"status":2,"driver":0},{"id":1230003,"status":3,"delivery":"ifood","driver":0},{"id":1230004,"status":3,"driver":1}]},
    "team":{"00000000-0000-4000-8000-000000000001":{"role":"entregador","driver":0},"00000000-0000-4000-8000-000000000002":{"role":"entregador","driver":1},"00000000-0000-4000-8000-000000000003":{"role":"gerente"},"00000000-0000-4000-8000-000000000004":{"role":"atendimento"}}}'::jsonb,
  '00000000-0000-4000-8000-000000000005');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
begin
  assert (select count(*)=1 and min(order_id)=1230001 from public.hokage_tracking), 'courier scope';
  begin
    update public.hokage_tracking set latitude=-22,longitude=-43,accuracy=10,captured_at=now();
    raise exception 'accepted GPS before pickup';
  exception when raise_exception then
    if sqlerrm <> 'Confirme a retirada antes de enviar a posição.' then raise; end if;
  end;
  update public.hokage_tracking set picked_at='now' where order_id=1230001 and picked_at is null;
  assert found, 'pickup';
  update public.hokage_tracking set latitude=-22,longitude=-43,accuracy=10,captured_at=statement_timestamp() where order_id=1230001;
  assert found, 'GPS';
  begin
    update public.hokage_tracking set latitude=100,captured_at=statement_timestamp()+interval '1 second';
    raise exception 'invalid latitude';
  exception when check_violation then null;
  end;
  begin
    update public.hokage_tracking set latitude=-23,captured_at=statement_timestamp()-interval '2 minutes';
    raise exception 'accepted stale GPS';
  exception when raise_exception then
    if sqlerrm <> 'Posição ausente ou desatualizada.' then raise; end if;
  end;
  update public.hokage_tracking set latitude=-22.01,captured_at=statement_timestamp()+interval '2 seconds' where order_id=1230001;
  assert found, 'second fix';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
  assert not exists(select 1 from public.hokage_tracking where order_id=1230001), 'other driver read';
  update public.hokage_tracking set latitude=0 where order_id=1230001;
  assert not found, 'other driver write';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  assert (select count(*)=2 from public.hokage_tracking), 'management scope';
  assert exists(select 1 from public.hokage_tracking where order_id=1230001 and latitude=-22.01 and reported_at is not null), 'latest';
  update public.hokage_tracking set latitude=0;
  assert not found, 'management wrote GPS';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
do $$ begin
  assert (select count(*)=2 from public.hokage_tracking), 'management scope';
  assert exists(select 1 from public.hokage_tracking where order_id=1230001 and latitude=-22.01 and reported_at is not null), 'latest';
  update public.hokage_tracking set latitude=0;
  assert not found, 'management wrote GPS';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}';
do $$ begin
  assert (select count(*)=2 from public.hokage_tracking), 'management scope';
  assert exists(select 1 from public.hokage_tracking where order_id=1230001 and latitude=-22.01 and reported_at is not null), 'latest';
  update public.hokage_tracking set latitude=0;
  assert not found, 'management wrote GPS';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated"}';
do $$ begin assert not exists(select 1 from public.hokage_tracking), 'unrelated user'; end $$;
set local role service_role;
select public.hokage_sync_tracking(
  '{"state":{"orders":[{"id":1230001,"status":3,"driver":1},{"id":1230002,"status":2,"driver":0},{"id":1230003,"status":3,"delivery":"ifood","driver":0},{"id":1230004,"status":4,"driver":1}]},
    "team":{"00000000-0000-4000-8000-000000000001":{"role":"entregador","driver":0},"00000000-0000-4000-8000-000000000002":{"role":"entregador","driver":1},"00000000-0000-4000-8000-000000000003":{"role":"gerente"},"00000000-0000-4000-8000-000000000004":{"role":"atendimento"}}}'::jsonb,
  '00000000-0000-4000-8000-000000000005');
do $$ begin
  assert (select count(*)=1 and count(picked_at)=0 and count(latitude)=0 from public.hokage_tracking), 'replacement';
end $$;
select public.hokage_sync_tracking(
  '{"state":{"orders":[{"id":1230001,"status":4,"driver":1},{"id":1230002,"status":2,"driver":0},{"id":1230003,"status":3,"delivery":"ifood","driver":0},{"id":1230004,"status":5,"driver":1}]},
    "team":{"00000000-0000-4000-8000-000000000001":{"role":"entregador","driver":0},"00000000-0000-4000-8000-000000000002":{"role":"entregador","driver":1},"00000000-0000-4000-8000-000000000003":{"role":"gerente"},"00000000-0000-4000-8000-000000000004":{"role":"atendimento"}}}'::jsonb,
  '00000000-0000-4000-8000-000000000005');
do $$ begin
  assert not exists(select 1 from public.hokage_tracking), 'closed orders';
  assert not exists(select 1 from public.hokage_tracking_access), 'cleanup';
end $$;
select 'scope, pickup, GPS, reassignment, cleanup ok' as test;
rollback;
