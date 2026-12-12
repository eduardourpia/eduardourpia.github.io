-- Migração já aplicada no projeto de produção.
alter table private.admins enable row level security;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
