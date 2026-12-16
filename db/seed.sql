insert into roles values ('owner'),('super_admin'),('operations_manager'),('support_manager'),('dispatcher'),('technician'),('network_engineer'),('system_admin'),('finance'),('auditor'),('customer_owner'),('customer_admin'),('it_manager'),('department_manager'),('employee'),('requester');
insert into permissions values ('organization.read'),('tickets.read'),('tickets.create'),('assets.read'),('assets.create');
insert into role_permissions select r.code,p.code from roles r cross join permissions p where r.code in ('customer_admin','technician') or (r.code='auditor' and p.code like '%.read');
