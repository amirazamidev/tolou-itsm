use laravel::testing::prelude::*;

#[laravel::test]
async fn preview_is_not_public_outside_local(app: Application) {
    app.get("/preview").await.assert_not_found();
}

#[laravel::test]
async fn invalid_credentials_are_rejected(app: Application) {
    app.post("/login").form([("email","absent@example.test"),("password","invalid")])
        .await.assert_invalid(&["email"]);
}


#[laravel::test]
async fn verified_user_can_sign_in_and_sign_out(app: Application) -> laravel::Result<()> {
    let user = app::models::User::factory().create().await?;
    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await.assert_redirect_to("/").assert_authenticated_as(&user);
    app.get("/").acting_as(&user).await.assert_ok().assert_inertia()
        .component("Workspace").equals("data", "[]");
    app.post("/logout").acting_as(&user).await.assert_guest();
    Ok(())
}

#[laravel::test]
async fn suspended_user_cannot_sign_in(app: Application) -> laravel::Result<()> {
    let user = app::models::User::factory().create().await?;
    let id = user.id as i64;
    laravel::db::query!("UPDATE users SET suspended_at=now() WHERE id={id}").update().await?;
    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await.assert_guest().assert_invalid(&["email"]);
    Ok(())
}

#[laravel::test]
async fn provision_verified_owner(app: Application) {
    app.command("tolou:provision")
        .expects_question("Provider", "Provider A")
        .expects_question("Organization", "Branch A")
        .expects_question("Owner name", "Owner")
        .expects_question("Owner email", "OWNER@example.test")
        .expects_password("Owner password", "test-only-random-string")
        .expects_confirmation("Have you verified the owner identity and email?", true)
        .await.assert_successful();
    app.assert_database_has("organization_users", json!({"role_code":"owner"})).await;
    app.post("/login").form([("email","owner@example.test"),("password","test-only-random-string")])
        .await.assert_authenticated();
}

#[laravel::test]
async fn password_link_is_single_use(app: Application) -> laravel::Result<()> {
    use laravel::{mail,auth::ResetPasswordEmail};
    let mail=mail::fake();
    let user=app::models::User::factory().create().await?;
    app.post("/forgot-password").form([("email",user.email.as_str())]).await.assert_redirect();
    let emails=mail.queued::<ResetPasswordEmail>();
    let token=&emails[0].mailable().token;
    let fields=[("token",token.as_str()),("email",user.email.as_str()),("password","new-secure-secret-152!"),("password_confirmation","new-secure-secret-152!")];
    app.post("/reset-password").form(fields).await.assert_redirect_to("/");
    app.post("/reset-password").form(fields).await.assert_invalid(&["email"]);
    app.post("/login").form([("email",user.email.as_str()),("password","new-secure-secret-152!")]).await.assert_authenticated();
    Ok(())
}

#[laravel::test]
async fn nonmember_cannot_mutate_an_organization(app: Application)->laravel::Result<()>{
    let user=app::models::User::factory().create().await?;
    let org="11223344-1234-4234-8234-123456789abc";
    app.post("/access").acting_as(&user).form([("organization",org),("role","technician"),("permission","tickets.read")]).await.assert_forbidden();
    app.post("/records").acting_as(&user).form([("organization",org),("kind","tickets"),("title","Denied")]).await.assert_forbidden();
    Ok(())
}
