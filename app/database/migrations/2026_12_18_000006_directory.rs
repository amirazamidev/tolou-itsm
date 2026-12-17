use laravel::db::Transaction;
pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.query(include_str!("../../../db/006.sql")).unprepared().await?;
    Ok(())
}
