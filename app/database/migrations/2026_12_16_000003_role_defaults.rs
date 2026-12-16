use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.query("INSERT INTO role_permissions(role_code,permission)
        SELECT r.code,p.code FROM roles r CROSS JOIN permissions p
        WHERE r.code IN ('owner','super_admin','customer_owner')
        OR (p.code='organization.read' AND r.code NOT IN ('technician','customer_admin','auditor'))
        OR (p.code IN ('tickets.read','assets.read') AND r.code IN
        ('operations_manager','support_manager','dispatcher','it_manager','network_engineer','system_admin'))
        ON CONFLICT DO NOTHING").statement().await?;
    Ok(())
}
