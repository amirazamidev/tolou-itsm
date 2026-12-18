use laravel::db::Transaction;
pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.query(include_str!("../../../db/008.sql")).unprepared().await?;
    Ok(())
}
