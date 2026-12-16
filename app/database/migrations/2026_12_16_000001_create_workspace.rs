use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    for sql in [
        include_str!("../../../db/001.sql"),
        include_str!("../../../db/seed.sql"),
        include_str!("../../../db/002.sql"),
    ] {
        tx.query(sql).unprepared().await?;
    }
    Ok(())
}
