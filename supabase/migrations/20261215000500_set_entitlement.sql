-- Called only by the revenuecat-webhook edge function (service role).
create or replace function public.set_entitlement(p_user uuid, p_lifetime boolean, p_until timestamptz)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = p_user) then return; end if;
  insert into private.entitlements (user_id, lifetime, pro_until, updated_at)
    values (p_user, p_lifetime, p_until, now())
  on conflict (user_id) do update
    set lifetime = private.entitlements.lifetime or excluded.lifetime,
        pro_until = excluded.pro_until,
        updated_at = now();
end;
$$;
revoke execute on function public.set_entitlement(uuid, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.set_entitlement(uuid, boolean, timestamptz) to service_role;
