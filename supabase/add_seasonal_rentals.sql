alter table public.properties
  add column listing_purpose text not null default 'sale',
  add constraint properties_listing_purpose_check
    check (listing_purpose in ('sale', 'seasonal_rental')),
  add constraint properties_seasonal_rental_status_check
    check (listing_purpose <> 'seasonal_rental' or status in ('Disponível', 'Reservado'));
