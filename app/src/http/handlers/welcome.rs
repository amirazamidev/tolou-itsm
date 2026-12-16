use crate::models::User;
use laravel::auth::Auth;
use laravel::db;
use laravel::inertia::{self, Page, props};

pub async fn preview() -> laravel::Result<Page> {
    if !laravel::config().app.env.is_local() {
        return Err(laravel::abort(404));
    }
    Ok(inertia::render("Preview", props! {}))
}

use laravel::prelude::*;
#[laravel::auth::page(login)]
pub async fn show(session:Session,auth: Auth<User>) -> laravel::Result<Page> {
    let Some(_) = auth.user().await? else {
        return Ok(inertia::render("Login", props! {}));
    };
    let user=super::factors::current(&auth,&session).await?;
    let mfa=super::factors::version(user.id as i64).await?.is_some();
    let pending=if mfa {None} else {super::factors::pending(&session,user.id)?};
    let actor = user.id.to_string();
    let (data,live) = db::transaction(async |tx| {
        tx.query("SET LOCAL ROLE tolou_runtime").statement().await?;
        db::query!(tx, "SELECT set_config('tolou.actor', {actor}, true)")
            .scalar::<String>().await?;
        let data=db::query!(tx, "SELECT workspace_data()").scalar::<String>().await?;
        let live=db::query!(tx, "SELECT live_data()").scalar::<String>().await?;
        super::workspace::clear_scope(tx).await?;
        Ok((data,live))
    }).await?;
    let Some(data) = data else {
        auth.logout().await?;
        return Ok(inertia::render("Login", props! {}));
    };
    let socket=std::env::var("TOLOU_REVERB_KEY").ok();
    let name = user.name;
    Ok(inertia::render("Workspace", props! { name, data, live, mfa, pending, socket }))
}




