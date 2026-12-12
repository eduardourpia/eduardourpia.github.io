create index if not exists leads_created_at_idx on public.leads(created_at);
create index if not exists leads_email_created_idx on public.leads(lower(trim(email)),created_at);
create or replace function public.submit_interest(p_name text,p_email text,p_phone text,p_property uuid,p_message text,p_consent boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_consent is distinct from true or coalesce(length(trim(p_name)),0) not between 1 and 120 or coalesce(length(trim(p_email)),0) not between 3 and 200 or trim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or coalesce(length(trim(p_message)),0) not between 1 and 2000 or coalesce(length(p_phone),0)>40 then raise exception 'Dados inválidos'; end if;
 perform pg_catalog.pg_advisory_xact_lock(174592, 82913);
 if (select count(*) from public.leads where created_at > now()-interval '1 hour') >= 60 or (select count(*) from public.leads where lower(trim(email))=lower(trim(p_email)) and created_at > now()-interval '1 hour') >= 3 then raise exception 'Limite temporário de solicitações atingido'; end if;
 insert into public.leads(name,email,phone,property_id,message,consent) values(trim(p_name),trim(p_email),coalesce(p_phone,''),p_property,trim(p_message),true);
end $$;
revoke all on function public.submit_interest(text,text,text,uuid,text,boolean) from public;
grant execute on function public.submit_interest(text,text,text,uuid,text,boolean) to anon,authenticated;
