\set ON_ERROR_STOP on
\getenv migrate_pw MIGRATE_SECRET
\getenv web_pw WEB_SECRET
BEGIN;
SELECT 'CREATE ROLE tolou_runtime NOLOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname='tolou_runtime') \gexec
SELECT format('CREATE ROLE tolou_migrate LOGIN PASSWORD %L', :'migrate_pw')
 WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname='tolou_migrate') \gexec
SELECT format('CREATE ROLE tolou_web LOGIN PASSWORD %L', :'web_pw')
 WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname='tolou_web') \gexec
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE,CREATE ON SCHEMA public TO tolou_migrate;
GRANT USAGE ON SCHEMA public TO tolou_web,tolou_runtime;
GRANT tolou_runtime TO tolou_migrate,tolou_web;
COMMIT;
