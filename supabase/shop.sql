create policy shop_add_service on services for insert to authenticated
  with check (owns_business(business_id));
create policy shop_delete_service on services for delete to authenticated
  using (owns_business(business_id));
grant insert, delete on services to authenticated;