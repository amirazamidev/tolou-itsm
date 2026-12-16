-- Operations are scoped by the authenticated actor. No client tenant identifiers.
alter table tickets add unique(tenant_id,organization_id,id),
 add column priority text not null default 'normal' check(priority in ('low','normal','high','urgent','critical')),
 add column state text not null default 'new' check(state in ('new','active','customer','vendor','resolved')),
 add column first_reply timestamptz, add column resolved_at timestamptz;
alter table assets add unique(tenant_id,organization_id,id);
create table sla_calendars(
 tenant_id uuid not null, organization_id uuid not null, priority text not null check(priority in ('low','normal','high','urgent','critical')),
 response_min int not null check(response_min between 1 and 525600),
 resolution_min int not null check(resolution_min between response_min and 525600),
 start_min int not null check(start_min between 0 and 1439), end_min int not null check(end_min between start_min+1 and 1440),
 weekdays int[] not null check(cardinality(weekdays)>0 and weekdays <@ array[0,1,2,3,4,5,6]),
 holidays date[] not null, pause_customer boolean not null, pause_vendor boolean not null,
 primary key(tenant_id,organization_id,priority), foreign key(tenant_id,organization_id) references organizations(tenant_id,id)
);
create table sla_waits(
 tenant_id uuid not null,organization_id uuid not null,ticket_id uuid not null, reason text not null check(reason in ('customer','vendor')),
 started timestamptz not null default now(),ended timestamptz,
 foreign key(tenant_id,organization_id,ticket_id) references tickets(tenant_id,organization_id,id),
 primary key(ticket_id,started), check(ended>=started)
);
create unique index one_wait on sla_waits(ticket_id) where ended is null;
create table messages(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,organization_id uuid not null,ticket_id uuid not null,
 author bigint not null references users, body text not null check(length(btrim(body)) between 1 and 4000),
 internal boolean not null, sent timestamptz not null default now(),
 foreign key(tenant_id,organization_id,ticket_id) references tickets(tenant_id,organization_id,id)
);
create index message_thread on messages(ticket_id,sent desc);
create table conversation_presence(
 tenant_id uuid not null,organization_id uuid not null,ticket_id uuid not null,actor bigint references users,
 seen timestamptz, typing_until timestamptz, primary key(ticket_id,actor),
 foreign key(tenant_id,organization_id,ticket_id) references tickets(tenant_id,organization_id,id)
);
create table calls(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,organization_id uuid not null,ticket_id uuid not null,
 agent bigint not null references users, number text not null check(number ~ '^[+]?[0-9]{2,20}$'),
 direction text not null check(direction in ('in','out')), seconds int not null check(seconds between 0 and 86400),
 outcome text not null check(outcome in ('answered','missed','busy')), note text not null check(length(note)<=1000),
 started timestamptz not null, source text not null default 'manual',
 foreign key(tenant_id,organization_id,ticket_id) references tickets(tenant_id,organization_id,id)
);
create index calls_history on calls(tenant_id,organization_id,started desc);
create table remote_requests(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,organization_id uuid not null,ticket_id uuid not null,asset_id uuid not null,
 requester bigint not null references users, approver bigint references users, reason text not null check(length(btrim(reason)) between 1 and 500),
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '10 minutes',
 status text not null default 'pending' check(status in ('pending','approved','revoked','rejected')),
 check(requester<>approver), foreign key(tenant_id,organization_id,ticket_id) references tickets(tenant_id,organization_id,id),
 foreign key(tenant_id,organization_id,asset_id) references assets(tenant_id,organization_id,id)
);
create index remote_queue on remote_requests(organization_id,expires_at);
-- Direct runtime access is denied. Scoped functions below recheck roles and membership.
alter table messages enable row level security;
alter table calls enable row level security;
alter table remote_requests enable row level security;
alter table sla_calendars enable row level security;
alter table sla_waits enable row level security;
alter table conversation_presence enable row level security;

create function working_seconds(a timestamptz,b timestamptz,c sla_calendars) returns numeric
language sql stable set search_path=pg_catalog,public as $$
 select coalesce(sum(greatest(0,extract(epoch from least(b,(d+make_interval(mins=>c.end_min)) at time zone 'Asia/Tehran')
 -greatest(a,(d+make_interval(mins=>c.start_min)) at time zone 'Asia/Tehran')))),0)
 from generate_series(date_trunc('day',a at time zone 'Asia/Tehran'),date_trunc('day',b at time zone 'Asia/Tehran'),interval '1 day') d
 where extract(dow from d)::int=any(c.weekdays) and not(d::date=any(c.holidays)) and b>a
$$;
create function elapsed(t tickets,c sla_calendars,until_time timestamptz) returns numeric language sql stable set search_path=pg_catalog,public as $$
 select greatest(0,working_seconds(t.created_at,until_time,c)-coalesce(sum(working_seconds(w.started,least(w.ended,until_time),c)),0))
 from sla_waits w where w.ticket_id=t.id and w.started<until_time and
 ((w.reason='vendor' and c.pause_vendor) or (w.reason='customer' and c.pause_customer))
$$;
create function operator_role(r text) returns boolean language sql immutable as $$
 select r in ('owner','super_admin','support_manager','operations_manager','technician','system_admin','network_engineer','dispatcher')
$$;

create function op_write(o uuid,k text,x jsonb) returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
declare
 uid bigint:=nullif(current_setting('tolou.actor',true),'')::bigint;
 ten uuid; r text; staff boolean; t tickets; ref uuid; st text; msg text:=btrim(x->>'body');
begin
 select tenant_id,role_code into ten,r from organization_users where organization_id=o and user_id=uid;
 if not found or not allowed(ten,o,'organization.read') then return false; end if;
 staff:=operator_role(r);
 if k='policy' then
  if not allowed(ten,o,'access.manage') and r not in ('support_manager','operations_manager') then return false; end if;
  insert into sla_calendars values(ten,o,x->>'priority',(x->>'response')::int,(x->>'resolution')::int,
   (x->>'start')::int,(x->>'end')::int,array(select jsonb_array_elements_text(x->'days')::int),
   array(select jsonb_array_elements_text(x->'holidays')::date),(x->>'customer')::boolean,(x->>'vendor')::boolean)
  on conflict(tenant_id,organization_id,priority) do update set response_min=excluded.response_min,resolution_min=excluded.resolution_min,
  start_min=excluded.start_min,end_min=excluded.end_min,weekdays=excluded.weekdays,holidays=excluded.holidays,
  pause_customer=excluded.pause_customer,pause_vendor=excluded.pause_vendor;
  ref:=o;
 else
  if not allowed(ten,o,'tickets.read') or r='auditor' then return false; end if;
  select * into t from tickets where id=(x->>'ticket')::uuid and organization_id=o and tenant_id=ten for update;
  if not found then return false; end if;
  ref:=t.id;
  case k
  when 'message','note' then
   if k='note' and not staff then return false; end if;
   insert into messages(tenant_id,organization_id,ticket_id,author,body,internal) values(ten,o,t.id,uid,msg,k='note') returning id into ref;
   if k='message' and staff then update tickets set first_reply=coalesce(first_reply,now()),state=case when state='new' then 'active' else state end where id=t.id; end if;
   update conversation_presence set typing_until=null where actor=uid and ticket_id=t.id;
  when 'read','typing' then
   insert into conversation_presence values(ten,o,t.id,uid,case when k='read' then now() end,case when k='typing' then now()+interval '5 seconds' end)
   on conflict(ticket_id,actor) do update set seen=coalesce(excluded.seen,conversation_presence.seen),typing_until=coalesce(excluded.typing_until,conversation_presence.typing_until);
   return true;
  when 'state' then
   if not staff or t.state='resolved' then return false; end if;
   st:=x->>'state';
   if st not in ('active','customer','vendor','resolved') then return false; end if;
   if t.state<>st then
    update sla_waits set ended=now() where ticket_id=t.id and ended is null;
    if st in ('customer','vendor') then insert into sla_waits(tenant_id,organization_id,ticket_id,reason) values(ten,o,t.id,st); end if;
   end if;
   update tickets set state=st,priority=x->>'priority',resolved_at=case when st='resolved' then now() end where id=t.id;
  when 'call' then
   if not staff or (x->>'started')::timestamptz>now() then return false; end if;
   insert into calls(tenant_id,organization_id,ticket_id,agent,number,direction,seconds,outcome,note,started)
    values(ten,o,t.id,uid,x->>'number',x->>'direction',(x->>'seconds')::int,x->>'outcome',coalesce(msg,''),(x->>'started')::timestamptz) returning id into ref;
  when 'request' then
   if not staff or not allowed(ten,o,'assets.read') then return false; end if;
   insert into remote_requests(tenant_id,organization_id,ticket_id,asset_id,requester,reason)
    select ten,o,t.id,id,uid,msg from assets where tenant_id=ten and organization_id=o and id=(x->>'asset')::uuid returning id into ref;
   if not found then return false; end if;
  when 'approve','reject','revoke' then
   if not allowed(ten,o,'assets.read') then return false; end if;
   update remote_requests set status=case k when 'approve' then 'approved' when 'reject' then 'rejected' else 'revoked' end,
    approver=case when k='revoke' then approver else uid end
   where id=(x->>'request')::uuid and ticket_id=t.id and organization_id=o and expires_at>now() and
   ((k in ('approve','reject') and status='pending' and requester<>uid and r in ('customer_admin','customer_owner','it_manager'))
    or (k='revoke' and status in ('pending','approved') and (uid=requester or r in ('customer_admin','customer_owner','it_manager'))))
   returning id into ref;
   if not found then return false; end if;
  else return false;
  end case;
 end if;
 insert into audit_logs(tenant_id,organization_id,actor,action,resource) values(ten,o,uid,'operations.'||k,ref);
 return true;
exception when data_exception or integrity_constraint_violation then return false;
end $$;

create function op_data() returns jsonb language sql stable security definer set search_path=pg_catalog,public as $$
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
 from tickets t join org o on o.id=t.organization_id and o.readable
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
create function thread_data(target uuid) returns text language sql stable security definer set search_path=pg_catalog,public as $$
 with current_user_scope as (
 select m.user_id actor,operator_role(m.role_code) staff from tickets t join organization_users m using(tenant_id,organization_id)
 where t.id=target and m.user_id=nullif(current_setting('tolou.actor',true),'')::bigint and allowed(t.tenant_id,t.organization_id,'tickets.read'))
 select jsonb_build_object('messages',coalesce((select jsonb_agg(to_jsonb(q) order by sent,id) from (
 select m.id,m.body,m.sent,m.internal,u.name,m.author=s.actor mine,
 exists(select from conversation_presence p join organization_users a on a.user_id=p.actor and a.organization_id=m.organization_id
 where p.ticket_id=target and p.actor<>m.author and p.seen>=m.sent and (not m.internal or operator_role(a.role_code))) seen
 from messages m join users u on u.id=m.author where m.ticket_id=target and (not m.internal or s.staff) order by sent desc,id desc limit 100) q),'[]'),
 'typing',exists(select from conversation_presence where ticket_id=target and actor<>s.actor and typing_until>now()))::text
 from current_user_scope s
$$;
revoke all on function op_data(),thread_data(uuid),op_write(uuid,text,jsonb),elapsed(tickets,sla_calendars,timestamptz),working_seconds(timestamptz,timestamptz,sla_calendars),operator_role(text) from public;
grant execute on function op_data(),thread_data(uuid),op_write(uuid,text,jsonb) to tolou_runtime;
alter function live_data() rename to base_live_data;
create function live_data() returns text language sql stable as $$
 select (base_live_data()::jsonb||jsonb_build_object('ops',op_data()))::text
$$;
revoke all on function live_data() from public;
grant execute on function live_data() to tolou_runtime;
