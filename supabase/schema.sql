-- Execute uma única vez em um projeto novo, no SQL Editor. Revise o catálogo importado.
begin;
create schema if not exists private;
create table private.admins (user_id uuid primary key references auth.users(id) on delete cascade);
revoke all on schema private from public, anon, authenticated;
revoke all on table private.admins from public, anon, authenticated;
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from private.admins a where a.user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
create table public.properties (
 id uuid primary key default gen_random_uuid(), title text not null check(char_length(title) between 1 and 160),
 condo text not null default '', location text not null default '', type text not null check(type in ('Casa','Terreno','Apartamento','Outro')),
 price numeric(14,2) not null check(price>=0), bedrooms int not null default 0 check(bedrooms between 0 and 100),
 description text not null default '', status text not null default 'Disponível' check(status in ('Disponível','Reservado','Vendido')),
 photos text[] not null default '{}', gallery text not null default '', created_at timestamptz not null default now()
);
create table public.leads (
 id uuid primary key default gen_random_uuid(), name text not null check(char_length(name) between 1 and 120),
 email text not null default '' check(char_length(email)<=200), phone text not null default '' check(char_length(phone)<=40),
 property_id uuid references public.properties(id) on delete set null, message text not null default '' check(char_length(message)<=2000),
 stage text not null default 'Novo' check(stage in ('Novo','Em contato','Visita agendada','Em negociação','Fechado','Perdido')),
 deal_value numeric(14,2) check(deal_value>=0), consent boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.contacts (
 id uuid primary key default gen_random_uuid(), lead_id uuid not null references public.leads(id) on delete cascade,
 channel text not null check(channel in ('WhatsApp','Telefone','E-mail','Visita','Outro')),
 note text not null check(char_length(note) between 1 and 3000), occurred_at timestamptz not null default now(),
 next_action text not null default ''
);
alter table public.properties enable row level security;
alter table public.leads enable row level security;
alter table public.contacts enable row level security;
revoke all on public.properties,public.leads,public.contacts from anon,authenticated;
grant select on public.properties to anon,authenticated;
grant insert,update,delete on public.properties to authenticated;
grant select,insert,update,delete on public.leads,public.contacts to authenticated;
create policy "Public catalog" on public.properties for select to anon,authenticated using(true);
create policy "Admin properties" on public.properties for all to authenticated using((select public.is_admin())) with check((select public.is_admin()));
create policy "Admin leads" on public.leads for all to authenticated using((select public.is_admin())) with check((select public.is_admin()));
create policy "Admin contacts" on public.contacts for all to authenticated using((select public.is_admin())) with check((select public.is_admin()));
-- Public submissions can only create a new lead with constrained fields, never read CRM data.
create function public.submit_interest(p_name text,p_email text,p_phone text,p_property uuid,p_message text,p_consent boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_consent is distinct from true or coalesce(length(trim(p_name)),0) not between 1 and 120 or coalesce(length(p_email),0) not between 3 and 200 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or coalesce(length(trim(p_message)),0) not between 1 and 2000 or coalesce(length(p_phone),0)>40 then raise exception 'Dados inválidos'; end if;
 insert into public.leads(name,email,phone,property_id,message,consent) values(trim(p_name),trim(p_email),coalesce(p_phone,''),p_property,trim(p_message),true);
end $$;
revoke all on function public.submit_interest(text,text,text,uuid,text,boolean) from public;
grant execute on function public.submit_interest(text,text,text,uuid,text,boolean) to anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('property-photos','property-photos',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy "Admin manages property photos" on storage.objects for all to authenticated using(bucket_id='property-photos' and (select public.is_admin())) with check(bucket_id='property-photos' and (select public.is_admin()));
insert into public.properties(id,title,condo,location,type,price,bedrooms,description,status,photos,gallery) values
('00000000-0000-4000-8000-000000000001','Casa duas suítes','Condomínio Praia Do Meio','Vera Cruz, BA','Casa',370000,2,'Casa com duas suítes, sala e cozinha americana, lavabo, área de serviço com uma suíte independente. Quiosque com churrasqueira, área verde, casa avarandada em um lote de 18x25 (450m²).','Disponível',ARRAY['imovel01.jpg'],'https://drive.google.com/drive/folders/1c_68CtwqTL5NeRq7guv4vJZr_0mjQJTY?usp=sharing'),
('00000000-0000-4000-8000-000000000002','Casa 4 quartos','Condomínio Praia Do Meio','Vera Cruz, BA','Casa',495000,4,'Casa a 70mt da praia com 4/4 sendo uma suíte externa, totalmente independente da casa. Jardim e área gourmet com piscina.','Disponível',ARRAY['fotocasa2.jpg'],'https://drive.google.com/drive/folders/1gwQAu0km3e62d38yDDCiMmaOgD_HvwIO?usp=sharing'),
('00000000-0000-4000-8000-000000000003','Casa duplex 4 suítes','Condomínio Praia Do Meio','Vera Cruz, BA','Casa',950000,4,'Linda casa duplex pé na areia com acesso direto à praia. Com piscina e uma extensa área verde composta por 4 suítes sendo 3 com ar condicionado.','Disponível',ARRAY['fotocasa3.jpg'],'https://drive.google.com/drive/folders/1mWUhrYUPqNR52RWOC6gPpXz4z4Bk6l77?usp=sharing'),
('00000000-0000-4000-8000-000000000004','Casa Duplex 5 quartos','Condomínio Praia Do Meio','Vera Cruz, BA','Casa',690000,5,'Casa duplex com 5/4 sendo 3 suítes no primeiro andar uma ante sala. Sala, cozinha, lavabo e banheiro social. Área gourmet, garagem coberta e descoberta para mais de 4 carros. Área construída 200m2.','Disponível',ARRAY['fotocasa6.jpg'],'https://drive.google.com/drive/folders/1M7kTrDxzRl3lkBEC3LkP65Kqzn_uZsFw?usp=sharing'),
('00000000-0000-4000-8000-000000000005','Terreno plano 24x25M','Condomínio Praia Do Meio','Vera Cruz, BA','Terreno',350000,0,'Terreno plano com 600 M2 24x25. A 100mt da praia!','Disponível',ARRAY['terreno1.jpg'],'https://drive.google.com/drive/folders/1mXw_B9n0ta12VBXBx4JZy3CbiXFMzNZv?usp=sharing'),
('00000000-0000-4000-8000-000000000006','Casa 3 suítes','Condomínio Lagoa Dourada','Vera Cruz, BA','Casa',840000,3,'Ótima casa de frente para lagoa. Uma vista maravilhosa para você relaxar na ilha de Itaparica. A casa é composta por 2 suítes e 1 quarto, banheiro social, sala e cozinha americana. Dispõe também de 1 suíte com dependência para empregados. Terreno com 822m².','Disponível',ARRAY['fotocasa4.jpg'],'https://drive.google.com/drive/folders/1A07pP1khoY1j0S3tkT6rXMAnJ6uF8iRg?usp=sharing'),
('00000000-0000-4000-8000-000000000007','Casa duplex 4 suítes','Condomínio Lagoa Dourada','Vera Cruz, BA','Casa',1500000,4,'Linda casa duplex a 100 mt da praia. Lote com 1260m2 com frente e fundo. Área construída 365m2. Casa composta por: sala de estar, sala de jantar, cozinha, área gourmet, piscina, casa de caseiro.','Disponível',ARRAY['fotocasa5.jpg'],'https://drive.google.com/drive/folders/1nzL1qOrkG26mH85kHEnY-wgOMdU6W5Iu?usp=sharing');
commit;
-- Depois de criar um usuário em Authentication > Users, execute separadamente:
-- insert into private.admins(user_id) values ('UUID-DO-USUARIO');
