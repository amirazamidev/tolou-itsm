use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.query(include_str!("../../../db/003.sql")).unprepared().await?;
    Ok(())
}
