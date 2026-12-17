alter table organizations add column contact text not null default '', add column phone text not null default '';
create function manage_org(o uuid,k text,n text,c text,p text,e text,h text) returns boolean
language plpgsql security definer set search_path=pg_catalog,public as $$
declare a bigint:=nullif(current_setting('tolou.actor',true),'')::bigint; t uuid; ref uuid; uid bigint;
begin
 select m.tenant_id into t from organization_users m where m.user_id=a and m.organization_id=o and m.role_code='owner' for update;
 if t is null or not allowed(t,o,'access.manage') or length(btrim(n)) not between 1 and 150 then return false; end if;
 if k='technician' then
  if e !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or length(e)>254 or length(h)<50 then return false; end if;
  insert into users(name,email,password,email_verified_at,created_at,updated_at)
  values(btrim(n),lower(e),h,now(),now(),now()) on conflict(email) do nothing returning id,public_id into uid,ref;
  if not found then return false; end if;
  insert into organization_users values(t,o,uid,'technician');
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
create function directory_data() returns jsonb language sql stable security definer set search_path=pg_catalog,public as $$
 select coalesce(jsonb_object_agg(o.id,jsonb_build_object('owner',m.role_code='owner','contact',o.contact,'phone',o.phone)), '{}')
 from organizations o join organization_users m on m.organization_id=o.id
 where m.user_id=nullif(current_setting('tolou.actor',true),'')::bigint and operator_role(m.role_code)
 and allowed(o.tenant_id,o.id,'organization.read')
$$;
alter function live_data() rename to operations_live_data;
create function live_data() returns text language sql stable as $$
 select (operations_live_data()::jsonb||jsonb_build_object('directory',directory_data()))::text
$$;
revoke all on function manage_org(uuid,text,text,text,text,text,text),directory_data(),live_data() from public;
grant execute on function manage_org(uuid,text,text,text,text,text,text),directory_data(),live_data() to tolou_runtime;
