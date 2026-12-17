create function public.condominium_name_key(raw_name text)
returns text
language sql immutable strict
set search_path = ''
as $$
  select case
    when cleaned_name in ('', 'via urbana', 'sem condominio', 'fora de condominio') then 'via urbana'
    else regexp_replace(cleaned_name, '^(condominio|cond[.]?) +', '')
  end
  from (
    select btrim(regexp_replace(
      lower(regexp_replace(normalize(raw_name, NFD), U&'[\0300-\036f]', '', 'g')),
      U&'[[:space:]\00a0\202f]+', ' ', 'g'
    )) as cleaned_name
  ) normalized;
$$;

revoke all on function public.condominium_name_key(text) from public, anon, authenticated;
grant execute on function public.condominium_name_key(text) to authenticated, service_role;

create table public.condominiums (
  name text primary key check (char_length(name) between 1 and 160),
  name_key text generated always as (public.condominium_name_key(name)) stored not null unique
);

alter table public.condominiums enable row level security;
revoke all on public.condominiums from public, anon, authenticated;
grant select, insert on public.condominiums to authenticated, service_role;

create policy "Admin reads condominiums" on public.condominiums
  for select to authenticated using ((select public.is_admin()));
create policy "Admin adds condominiums" on public.condominiums
  for insert to authenticated with check ((select public.is_admin()));

insert into public.condominiums (name) values ('Condomínio Praia do Meio'), ('Via urbana');

alter table public.properties alter column condo set default 'Via urbana';

insert into public.condominiums (name)
select distinct on (public.condominium_name_key(condo))
  normalize(btrim(regexp_replace(condo, U&'[[:space:]\00a0\202f]+', ' ', 'g')), NFC)
from public.properties
where not exists (
  select 1 from public.condominiums
  where name_key = public.condominium_name_key(properties.condo)
)
order by public.condominium_name_key(condo), created_at, id
on conflict do nothing;

update public.properties as property
set condo = condominium.name
from public.condominiums as condominium
where public.condominium_name_key(property.condo) = condominium.name_key
  and property.condo is distinct from condominium.name;

alter table public.properties add constraint properties_condominium_name_fk
  foreign key (condo) references public.condominiums (name);

create function public.assign_canonical_condominium()
returns trigger
language plpgsql security invoker
set search_path = ''
as $$
declare
  submitted_name text := normalize(btrim(regexp_replace(coalesce(new.condo, ''),
    U&'[[:space:]\00a0\202f]+', ' ', 'g')), NFC);
  submitted_key text := public.condominium_name_key(submitted_name);
  canonical_name text;
begin
  select name into canonical_name from public.condominiums where name_key = submitted_key;
  if canonical_name is null then
    insert into public.condominiums (name) values (submitted_name)
      on conflict do nothing returning name into canonical_name;
    if canonical_name is null then
      select name into canonical_name from public.condominiums where name_key = submitted_key;
    end if;
  end if;

  new.condo := canonical_name;
  return new;
end;
$$;

revoke all on function public.assign_canonical_condominium() from public, anon, authenticated;
grant execute on function public.assign_canonical_condominium() to authenticated, service_role;

create trigger assign_canonical_condominium
  before insert or update of condo on public.properties
  for each row execute function public.assign_canonical_condominium();

notify pgrst, 'reload schema';
