use crate::models::User;
use laravel::console::{Console, command};
use laravel::db;
use laravel::model::create;

/// Provision a new provider and a verified owner for its first organization.
#[command("tolou:provision")]
pub async fn provision(console: &mut Console) -> laravel::Result<()> {
    let provider = console.ask("Provider").required(true).await?;
    let org = console.ask("Organization").required(true).await?;
    let name = console.ask("Owner name").required(true).await?;
    let email = console.ask("Owner email").required(true).await?.trim().to_lowercase();
    let password = console.password("Owner password").required(true).await?;
    if password.chars().count() < 15 || password.len() > 72
        || !email.split_once('@').is_some_and(|(a,b)| !a.is_empty() && b.contains('.') && !b.contains('@'))
        || email.chars().any(char::is_whitespace)
    {
        console.line("Check the email and use at least 15 characters within 72 bytes.");
        return Err(laravel::abort(422));
    }
    if !console.confirm("Have you verified the owner identity and email?").default(false).await? {
        return Ok(());
    }
    db::transaction(async |tx| {
        let user = create!(User {
            name: &name,
            email: &email,
            password: &password,
            email_verified_at: laravel::now(),
        }).await?;
        let id = user.id as i64;
        db::query!(tx, "WITH t AS (INSERT INTO tenants(name) VALUES ({provider}) RETURNING id),
            o AS (INSERT INTO organizations(tenant_id,name) SELECT id,{org} FROM t RETURNING tenant_id,id)
            INSERT INTO organization_users(tenant_id,organization_id,user_id,role_code)
            SELECT tenant_id,id,{id},'owner' FROM o").insert().await?;
        Ok(())
    }).await?;
    console.success("Workspace created.");
    Ok(())
}
