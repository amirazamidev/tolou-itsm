use crate::models::User;
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::Inertia;
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
    #[serde(default)]
    code: Option<String>,
}

pub(super) async fn record(actor: Option<i64>, event: &str) -> laravel::Result<()> {
    laravel::db::query!("INSERT INTO login_activity(user_id,event) VALUES ({actor},{event})")
        .insert().await?;
    Ok(())
}

pub async fn store(session: Session, auth: Auth<User>, form: Valid<Login>) -> laravel::Result<Redirect> {
    use laravel::validation::invalid;
    let Some(user) = auth.validate(&form.email, &form.password).await? else {
        record(None, "rejected").await?;
        invalid!(email => "ورود امکان‌پذیر نیست.");
    };
    let id = user.id as i64;
    let active = laravel::db::query!("SELECT count(*) FROM users WHERE id={id} AND suspended_at IS NULL AND email_verified_at IS NOT NULL")
        .scalar::<i64>().await?;
    if active != Some(1) {
        record(Some(id), "rejected").await?;
        invalid!(email => "ورود امکان‌پذیر نیست.");
    }
    let factor=super::factors::version(id).await?;
    if let Some(v)=&factor && !super::factors::consume(id,form.code.as_deref().unwrap_or(""),v).await? {
        record(Some(id),"rejected").await?;
        invalid!(code => "کد تأیید لازم است یا کد واردشده معتبر نیست.");
    }
    auth.login(&user).await?;
    session.forget("pending_factor");
    session.forget("verified_factor");
    if let Some(v)=factor {session.put("verified_factor",v);}
    record(Some(id), "login").await?;
    Ok(Redirect::to("/"))
}

pub async fn destroy(auth: Auth<User>, inertia: Inertia) -> laravel::Result<Redirect> {
    let actor = auth.user().await?.map(|user| user.id as i64);
    auth.logout().await?;
    record(actor, "logout").await?;
    inertia.clear_history();
    Ok(Redirect::to("/"))
}




