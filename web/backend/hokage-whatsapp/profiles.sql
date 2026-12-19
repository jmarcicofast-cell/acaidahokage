-- Somente revisões autorizadas, sem acesso geral aos perfis.
create or replace function public.hokage_wa_review_profiles()
returns table(message_id text, delivery text)
language sql stable security definer set search_path = '' as $$
 with pending as (
   select w.id, substring(w.phone from 3) as local_phone, w.cart->>'profileCep' as zip
   from public.hokage_wa w
   where w.pending and w.cart->>'step'='review'
     and w.phone ~ '^55[1-9][0-9]{9,10}$'
     and w.cart->>'profileCep' ~ '^[0-9]{8}$'
     and w.received > now() - interval '24 hours'
   order by w.received desc limit 80
 )
 select q.id, min(concat_ws(' · ', p.nome, concat_ws(', ',p.rua,p.numero,nullif(p.complemento,'')),
                        p.bairro,p.cidade,p.uf,p.cep))
 from pending q join public.hokage_profiles p on p.whatsapp=q.local_phone
 group by q.id,q.zip having count(*)=1 and min(p.cep)=q.zip
$$;
revoke all on function public.hokage_wa_review_profiles() from public,anon,authenticated;
grant execute on function public.hokage_wa_review_profiles() to service_role;
