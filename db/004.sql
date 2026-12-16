create table second_factors(
 user_id bigint primary key references users on delete cascade,
 secret text not null, version uuid unique not null default gen_random_uuid(),
 last_step bigint not null
);
create table organization_grants(
 organization_id uuid not null, tenant_id uuid not null,
 role_code text references roles, permission text references permissions,
 enabled boolean not null, primary key(organization_id,role_code,permission),
 foreign key(tenant_id,organization_id) references organizations(tenant_id,id)
);
-- The immutable owner assignment is the root of trust for its own organization.
insert into permissions values ('access.manage');
insert into role_permissions values ('owner','access.manage'),('customer_owner','access.manage');
create function effective(o uuid,r text,p text) returns boolean language sql stable set search_path=pg_catalog,public as $$
 select coalesce((select enabled from organization_grants where organization_id=o and role_code=r and permission=p),
 exists(select from role_permissions where role_code=r and permission=p))
$$;
create or replace function allowed(t uuid,o uuid,p text) returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select exists(select from organization_users m join users u on u.id=m.user_id
 where m.tenant_id=t and m.organization_id=o and u.suspended_at is null and u.email_verified_at is not null
 and u.id=nullif(current_setting('tolou.actor',true),'')::bigint and effective(o,m.role_code,p))
$$;
create function access_data(o uuid) returns jsonb language sql stable security definer set search_path=pg_catalog,public as $$
 select jsonb_build_object(
 'members',(select jsonb_agg(jsonb_build_object('id',public_id,'name',name,'role',role_code) order by name,public_id)
 from organization_users m join users u on u.id=m.user_id where organization_id=o),
 'roles',(select jsonb_object_agg(code,(select jsonb_object_agg(p.code,effective(o,r.code,p.code))
 from permissions p where p.code not in ('organization.read','access.manage'))) from roles r where code not in ('owner','customer_owner','super_admin')))
 from organizations where id=o and allowed(tenant_id,id,'access.manage')
$$;
create function change_access(o uuid,subject text,r text,p text,enable boolean) returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
declare t uuid; actor_id bigint; target uuid; activity text;
begin
 actor_id:=nullif(current_setting('tolou.actor',true),'')::bigint;
 select tenant_id into t from organizations where id=o for update;
 if t is null or not allowed(t,o,'access.manage') or r in ('owner','customer_owner','super_admin')
 or not exists(select from roles where code=r) then return false; end if;
 if p='' then
  update organization_users m set role_code=r from users u
  where m.user_id=u.id and m.organization_id=o and u.public_id::text=subject
   and u.id<>actor_id and m.role_code not in ('owner','customer_owner','super_admin') returning u.public_id into target;
  if not found then return false; end if;
  activity:='role.'||r;
 else
  if p not in ('tickets.read','assets.read','tickets.create','assets.create') then return false; end if;
  insert into organization_grants values(o,t,r,p,enable) on conflict(organization_id,role_code,permission) do update set enabled=excluded.enabled;
  activity:='grant.'||r||'.'||p||'.'||enable::text; target:=o;
 end if;
 insert into audit_logs(tenant_id,organization_id,actor,action,resource) values(t,o,actor_id,activity,target);
 return true;
end $$;
create function live_data() returns text language sql stable security invoker as $$
 select jsonb_build_object(
 'organizations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'access',access_data(id),
 'ticketWrite',allowed(tenant_id,id,'tickets.create'),'assetWrite',allowed(tenant_id,id,'assets.create')) order by name) from organizations),'[]'),
 'tickets',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'org',organization_id,'date',created_at) order by created_at desc) from tickets),'[]'),
 'assets',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'org',organization_id,'date',created_at) order by created_at desc) from assets),'[]')
 )::text
$$;
revoke all on function effective(uuid,text,text),access_data(uuid),change_access(uuid,text,text,text,boolean),live_data() from public;
grant execute on function access_data(uuid),change_access(uuid,text,text,text,boolean),live_data() to tolou_runtime;
alter table login_activity drop constraint login_activity_event_check;
alter table login_activity add check(event in ('login','logout','rejected','mfa.enabled','mfa.disabled','password.reset'));
