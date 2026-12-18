insert into role_permissions(role_code,permission)
select r.code,p.code from roles r cross join permissions p
where r.code in ('requester','employee') and p.code in ('organization.read','tickets.read','tickets.create') on conflict do nothing;

alter table tickets add column submitted_by bigint references users, add column description text check(length(description)<=4000);
update tickets t set submitted_by=u.id from audit_logs l join users u on u.id=l.actor
where l.action='tickets.created' and l.resource=t.id and l.organization_id=t.organization_id;
alter table tickets alter column submitted_by set default nullif(current_setting('tolou.actor',true),'')::bigint;
create index tickets_submitter on tickets(organization_id,submitted_by);
create function own_scope(o uuid) returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select exists(select from organization_users where organization_id=o and user_id=nullif(current_setting('tolou.actor',true),'')::bigint and role_code in ('requester','employee'))
$$;
create policy personal on tickets as restrictive for select using(not own_scope(organization_id) or submitted_by=nullif(current_setting('tolou.actor',true),'')::bigint);
create policy identified on tickets as restrictive for insert with check(submitted_by=nullif(current_setting('tolou.actor',true),'')::bigint);
create function opening_message() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if nullif(btrim(new.description),'') is not null then
  insert into messages(tenant_id,organization_id,ticket_id,author,body,internal)
   values(new.tenant_id,new.organization_id,new.id,new.submitted_by,btrim(new.description),false);
 end if;
 return new;
end $$;
create trigger ticket_message after insert on tickets for each row execute function opening_message();

alter function op_write(uuid,text,jsonb) rename to before_personal_write;
revoke all on function before_personal_write(uuid,text,jsonb) from tolou_runtime;
create function op_write(o uuid,k text,x jsonb) returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if own_scope(o) and (k not in ('read','typing','message') or not exists(
  select from tickets where organization_id=o and id=(x->>'ticket')::uuid and submitted_by=nullif(current_setting('tolou.actor',true),'')::bigint
 )) then return false; end if;
 return before_personal_write(o,k,x);
exception when invalid_text_representation then return false;
end $$;
alter function live_data() rename to before_personal_data;
create function live_data() returns text language sql stable security invoker as $$
 select (before_personal_data()::jsonb||jsonb_build_object(
 'personal',coalesce((select bool_and(own_scope(id)) from organizations),false),
 'submitters',coalesce((select jsonb_object_agg(t.id,u.name) from tickets t join users u on u.id=t.submitted_by),'{}')))::text
$$;
revoke all on function own_scope(uuid),opening_message(),op_write(uuid,text,jsonb),live_data() from public;
grant execute on function own_scope(uuid),op_write(uuid,text,jsonb),live_data() to tolou_runtime;


create or replace function op_data() returns jsonb language sql stable security definer set search_path=pg_catalog,public as $$
with me as (select nullif(current_setting('tolou.actor',true),'')::bigint uid),
 org as materialized (
 select m.organization_id id,operator_role(role_code) staff,role_code,
 allowed(tenant_id,organization_id,'tickets.read') readable,allowed(tenant_id,organization_id,'assets.read') equipment,
 (allowed(tenant_id,organization_id,'access.manage') or role_code in ('support_manager','operations_manager')) manager
 from organization_users m,me where m.user_id=me.uid and allowed(tenant_id,organization_id,'organization.read')),
 clocks as (
 select t.id,t.state,t.priority,t.resolved_at,t.first_reply,c.response_min,c.resolution_min,
 case when c.priority is not null then elapsed(t,c,coalesce(t.first_reply,t.resolved_at,now())) end response_seconds,
 case when c.priority is not null then elapsed(t,c,coalesce(t.resolved_at,now())) end resolution_seconds,
 coalesce((t.state='customer' and c.pause_customer) or (t.state='vendor' and c.pause_vendor),false) paused
 from tickets t join org o on o.id=t.organization_id and o.readable and (not own_scope(t.organization_id) or t.submitted_by=nullif(current_setting('tolou.actor',true),'')::bigint)
 left join sla_calendars c on c.organization_id=t.organization_id and c.priority=t.priority and c.tenant_id=t.tenant_id)
select jsonb_build_object(
 'rights',coalesce((select jsonb_object_agg(id,jsonb_build_object('staff',staff,'manage',manager,'reply',role_code<>'auditor','consent',role_code in ('customer_owner','customer_admin','it_manager'))) from org),'{}'),
 'policies',coalesce((select jsonb_agg(to_jsonb(c)-'tenant_id') from sla_calendars c join org o on c.organization_id=o.id and (o.readable or o.manager)),'[]'),
 'clocks',coalesce((select jsonb_object_agg(id,to_jsonb(c)) from clocks c),'{}'),
 'calls',coalesce((select jsonb_agg((to_jsonb(c)-'tenant_id'-'agent')||jsonb_build_object('name',u.name) order by c.started desc)
 from calls c join org o on c.organization_id=o.id and o.readable and o.staff join users u on u.id=c.agent),'[]'),
 'remote',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'ticket',q.ticket_id,'asset',q.asset_id,'org',o.id,'name',u.name,'reason',q.reason,'expires',q.expires_at,'mine',q.requester=me.uid,
 'status',case when q.status in ('pending','approved') and q.expires_at<=now() then 'expired' else q.status end) order by q.created_at desc)
 from remote_requests q join org o on q.organization_id=o.id and o.readable and o.equipment join users u on u.id=q.requester,me
 where o.staff or o.role_code in ('customer_owner','customer_admin','it_manager')),'[]')
)
$$;
create or replace function thread_data(target uuid) returns text language sql stable security definer set search_path=pg_catalog,public as $$
 with current_user_scope as (
 select m.user_id actor,operator_role(m.role_code) staff from tickets t join organization_users m using(tenant_id,organization_id)
 where t.id=target and (not own_scope(t.organization_id) or t.submitted_by=m.user_id) and m.user_id=nullif(current_setting('tolou.actor',true),'')::bigint and allowed(t.tenant_id,t.organization_id,'tickets.read'))
 select jsonb_build_object('messages',coalesce((select jsonb_agg(to_jsonb(q) order by sent,id) from (
 select m.id,m.body,m.sent,m.internal,u.name,m.author=s.actor mine,
 exists(select from conversation_presence p join organization_users a on a.user_id=p.actor and a.organization_id=m.organization_id
 where p.ticket_id=target and p.actor<>m.author and p.seen>=m.sent and (not m.internal or operator_role(a.role_code))) seen
 from messages m join users u on u.id=m.author where m.ticket_id=target and (not m.internal or s.staff) order by sent desc,id desc limit 100) q),'[]'),
 'typing',exists(select from conversation_presence where ticket_id=target and actor<>s.actor and typing_until>now()))::text
 from current_user_scope s
$$;
create or replace function manage_org(o uuid,k text,n text,c text,p text,e text,h text) returns boolean
language plpgsql security definer set search_path=pg_catalog,public as $$
declare a bigint:=nullif(current_setting('tolou.actor',true),'')::bigint; t uuid; ref uuid; uid bigint;
begin
 select m.tenant_id into t from organization_users m where m.user_id=a and m.organization_id=o and m.role_code='owner' for update;
 if t is null or not allowed(t,o,'access.manage') or length(btrim(n)) not between 1 and 150 then return false; end if;
 if k in ('technician','requester') then
  if e !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or length(e)>254 or length(h)<50 then return false; end if;
  insert into users(name,email,password,email_verified_at,created_at,updated_at)
  values(btrim(n),lower(e),h,now(),now(),now()) on conflict(email) do nothing returning id,public_id into uid,ref;
  if not found then return false; end if;
  insert into organization_users values(t,o,uid,k);
 elsif k in ('customer','profile') then
  if length(c)>150 or (p<>'' and p !~ '^[+]?[0-9]{2,20}$') then return false; end if;
  perform pg_advisory_xact_lock(hashtext(t::text));
  if exists(select from organizations where tenant_id=t and lower(btrim(name))=lower(btrim(n)) and (k='customer' or id<>o)) then return false; end if;
  if k='customer' then
   insert into organizations(tenant_id,name,contact,phone) values(t,btrim(n),btrim(c),p) returning id into o;
   insert into organization_users values(t,o,a,'owner');
  else
   update organizations set name=btrim(n),contact=btrim(c),phone=p where id=o;
  end if;
  ref:=o;
 else return false; end if;
 insert into audit_logs(tenant_id,organization_id,actor,action,resource) values(t,o,a,'directory.'||k,ref);
 return true;
end $$;
