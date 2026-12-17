create table field_visits(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,organization_id uuid not null,
 ticket_id uuid not null,technician bigint not null references users,place text not null check(length(btrim(place)) between 1 and 200),
 scheduled timestamptz not null,report text check(length(btrim(report)) between 1 and 2000),finished timestamptz,
 foreign key(tenant_id,organization_id,ticket_id) references tickets(tenant_id,organization_id,id)
);
create unique index open_visit on field_visits(ticket_id) where finished is null;
alter table field_visits enable row level security;
alter function op_write(uuid,text,jsonb) rename to original_operation;
revoke all on function original_operation(uuid,text,jsonb) from tolou_runtime;
create function op_write(o uuid,k text,x jsonb) returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
declare a bigint:=nullif(current_setting('tolou.actor',true),'')::bigint; ten uuid; r text; ref uuid; t tickets; manager boolean;
begin
 if k not in ('visit','finish','request','approve','message','state') then return original_operation(o,k,x); end if;
 select tenant_id,role_code into ten,r from organization_users where user_id=a and organization_id=o;
 if not found or not allowed(ten,o,'tickets.read') or not allowed(ten,o,'organization.read') then return false; end if;
 select * into t from tickets where id=(x->>'ticket')::uuid and organization_id=o and tenant_id=ten for update;
 if not found or (t.state='resolved' and k not in ('finish')) then return false; end if;
 manager:=r in ('owner','super_admin','support_manager','operations_manager','dispatcher');
 if k='visit' and manager then
  insert into field_visits(tenant_id,organization_id,ticket_id,technician,place,scheduled)
   select ten,o,t.id,u.id,btrim(x->>'place'),(x->>'scheduled')::timestamptz from users u join organization_users m on m.user_id=u.id
   where m.organization_id=o and m.tenant_id=ten and m.role_code='technician' and u.public_id=(x->>'tech')::uuid
   and u.suspended_at is null and u.email_verified_at is not null and effective(o,m.role_code,'tickets.read') returning id into ref;
 elsif k='finish' and operator_role(r) and nullif(btrim(x->>'report'),'') is not null then
  update field_visits set report=btrim(x->>'report'),finished=now() where id=(x->>'id')::uuid and ticket_id=t.id and finished is null
  and (manager or technician=a) returning id into ref;
 elsif k in ('request','approve','message','state') then
  if not original_operation(o,k,x) then return false; end if;
  if k='state' and x->>'state'='resolved' then
   update remote_requests set status='revoked' where ticket_id=t.id and status in ('pending','approved') and expires_at>now();
  end if;
  return true;
 else return false; end if;
 if ref is null then return false; end if;
 insert into audit_logs(tenant_id,organization_id,actor,action,resource) values(ten,o,a,'field.'||k,ref);
 return true;
exception when data_exception or integrity_constraint_violation then return false;
end $$;
create function visits_data() returns jsonb language sql stable security definer set search_path=pg_catalog,public as $$
with eligible as (
 select m.organization_id org,m.user_id uid,role_code in ('owner','super_admin','operations_manager','support_manager','dispatcher') manager
 from organization_users m where m.user_id=nullif(current_setting('tolou.actor',true),'')::bigint and operator_role(role_code)
 and allowed(tenant_id,organization_id,'organization.read') and allowed(tenant_id,organization_id,'tickets.read'))
select jsonb_build_object('agents',coalesce((select jsonb_agg(jsonb_build_object('org',org,'id',u.public_id,'name',u.name))
 from eligible e join organization_users m on m.organization_id=e.org join users u on u.id=m.user_id
 where e.manager and role_code='technician' and u.suspended_at is null and u.email_verified_at is not null and effective(org,role_code,'tickets.read')),'[]'),
 'visits',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'ticket',v.ticket_id,'org',org,'tech',u.name,'place',v.place,
 'scheduled',v.scheduled,'finished',v.finished,'report',v.report) order by v.scheduled desc)
 from eligible e join field_visits v on v.organization_id=e.org join users u on u.id=v.technician where e.manager or e.uid=v.technician),'[]'))
$$;
alter function live_data() rename to before_visits;
create function live_data() returns text language sql stable as $$ select (before_visits()::jsonb||visits_data())::text $$;
revoke all on function op_write(uuid,text,jsonb),visits_data(),live_data() from public;
grant execute on function op_write(uuid,text,jsonb),visits_data(),live_data() to tolou_runtime;
