create table login_activity (
 id uuid primary key default gen_random_uuid(),
 user_id bigint references users on delete set null,
 event text not null check(event in ('rejected','login','logout')),
 occurred_at timestamptz not null default now()
);
create index login_history on login_activity(user_id,occurred_at);
grant insert on login_activity to tolou_runtime;
grant select,insert,update,delete on sessions,cache,cache_locks to tolou_runtime;
grant update(remember_token,updated_at) on users to tolou_runtime;
