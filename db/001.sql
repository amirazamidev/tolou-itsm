
alter table users add column public_id uuid unique not null default gen_random_uuid(), add column suspended_at timestamptz;
create table tenants(id uuid primary key default gen_random_uuid(), name text not null);
create table organizations(id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,name text not null,unique(tenant_id,id));
create table roles(code text primary key);
create table permissions(code text primary key);
create table role_permissions(role_code text references roles, permission text references permissions,primary key(role_code,permission));
create table organization_users(tenant_id uuid,organization_id uuid,user_id bigint references users,role_code text not null references roles,primary key(tenant_id,organization_id,user_id),foreign key(tenant_id,organization_id) references organizations(tenant_id,id));
create index memberships_by_user on organization_users(user_id,organization_id);
create function allowed(t uuid,o uuid,p text) returns boolean language sql stable security definer set search_path=pg_catalog,public,pg_temp as $$
 select exists(select from public.organization_users m join public.users u on u.id=m.user_id join public.role_permissions r using(role_code)
 where m.tenant_id=t and m.organization_id=o and u.suspended_at is null and u.email_verified_at is not null
 and u.id=nullif(current_setting('tolou.actor',true),'')::bigint and r.permission=p)
$$;
revoke all on function allowed(uuid,uuid,text) from public;
grant execute on function allowed(uuid,uuid,text) to tolou_runtime;
alter table organizations enable row level security;
create policy visible on organizations for select using(allowed(tenant_id,id,'organization.read'));
grant select on organizations to tolou_runtime;
create table audit_logs(id uuid primary key default gen_random_uuid(),tenant_id uuid not null,organization_id uuid not null,actor bigint not null,action text not null,resource uuid not null,occurred_at timestamptz not null default now(),foreign key(tenant_id,organization_id) references organizations(tenant_id,id));
create index audit_history on audit_logs(tenant_id,organization_id,occurred_at);
create function log_creation() returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 insert into public.audit_logs(tenant_id,organization_id,actor,action,resource) values(new.tenant_id,new.organization_id,current_setting('tolou.actor')::bigint,tg_table_name||'.created',new.id);
 return new;
end $$;
revoke all on function log_creation() from public;
do $$
declare item text;
begin
 foreach item in array array['tickets','assets'] loop
 execute format('create table %I(id uuid primary key default gen_random_uuid(),tenant_id uuid not null,organization_id uuid not null,title text not null check(length(trim(title)) between 1 and 200),created_at timestamptz not null default now(),foreign key(tenant_id,organization_id) references organizations(tenant_id,id))',item);
 execute format('create index on %I(tenant_id,organization_id,created_at)',item);
 execute format('alter table %I enable row level security',item);
 execute format('create policy readable on %I for select using(allowed(tenant_id,organization_id,%L))',item,item||'.read');
 execute format('create policy writable on %I for insert with check(allowed(tenant_id,organization_id,%L))',item,item||'.create');
 execute format('grant select,insert on %I to tolou_runtime',item);
 execute format('create trigger audit after insert on %I for each row execute function log_creation()',item);
 end loop;
end $$;

