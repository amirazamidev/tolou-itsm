create function workspace_data() returns text language sql stable security invoker as $$
 select case when exists(select from users where id=nullif(current_setting('tolou.actor',true),'')::bigint and suspended_at is null and email_verified_at is not null)
 then coalesce(json_agg(json_build_object(
 'id',o.id,'name',o.name,
 'tickets',case when allowed(o.tenant_id,o.id,'tickets.read') then (select count(*) from tickets t where t.tenant_id=o.tenant_id and t.organization_id=o.id) end,
 'assets',case when allowed(o.tenant_id,o.id,'assets.read') then (select count(*) from assets a where a.tenant_id=o.tenant_id and a.organization_id=o.id) end
 ) order by o.name,o.id),'[]'::json)::text end from organizations o
$$;
revoke all on function workspace_data() from public;
grant execute on function workspace_data() to tolou_runtime;
grant select on users to tolou_runtime;
