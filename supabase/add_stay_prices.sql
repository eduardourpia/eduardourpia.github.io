create function public.valid_stay_prices(prices jsonb)
returns boolean
language sql immutable strict
set search_path = ''
as $$
  select case when jsonb_typeof(prices) = 'object' then not exists (
    select 1
    from jsonb_each(prices) as stay(kind, amount)
    where kind not in ('new_year', 'carnival', 'monthly', 'daily')
      or case when jsonb_typeof(amount) = 'number' then
        amount::text::numeric < 0
        or amount::text::numeric > 999999999999.99
        or amount::text::numeric <> round(amount::text::numeric, 2)
      else true end
  ) else false end;
$$;

revoke all on function public.valid_stay_prices(jsonb) from public, anon, authenticated;
grant execute on function public.valid_stay_prices(jsonb) to authenticated, service_role;

alter table public.properties
  add column stay_prices jsonb not null default '{}'::jsonb,
  add constraint properties_valid_stay_prices_check check (public.valid_stay_prices(stay_prices)),
  add constraint properties_stay_prices_purpose_check
    check (listing_purpose = 'seasonal_rental' or stay_prices = '{}'::jsonb);

notify pgrst, 'reload schema';
