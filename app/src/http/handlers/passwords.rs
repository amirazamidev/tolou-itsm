use crate::models::User;
use laravel::auth::Passwords;
use laravel::hash::Password;
use laravel::inertia::{self,Page,props};
use laravel::prelude::*;

#[laravel::input]
#[validate(anyone)]
pub struct Forgot {
    #[transform(lowercase)]
    #[validate(required,email)]
    email:String,
}
pub async fn forgot()->Page {inertia::render("Recovery",props!{})}
pub async fn send(passwords:Passwords<User>,Valid(form):Valid<Forgot>)->laravel::Result<Redirect>{
    passwords.send_reset_link(&form.email).await?;
    Ok(Redirect::back().with("status","اگر حسابی با این ایمیل وجود داشته باشد، درخواست بازیابی ثبت شد."))
}

#[laravel::input]
#[validate(anyone)]
pub struct Reset {
    #[validate(required)]
    token:String,
    #[validate(required,email)]
    email:String,
    #[validate(required,password,confirmed,min_length(15))]
    password:Password,
}
#[laravel::query]
pub struct Link { #[default] email:String }

#[laravel::auth::page(reset_password)]
pub async fn edit(Params(token):Params<String>,Query(Link{email}):Query<Link>)->Page {
    inertia::render("Recovery",props!{token,email})
}
pub async fn reset(passwords:Passwords<User>,Valid(form):Valid<Reset>)->laravel::Result<Redirect>{
    let user=passwords.reset(&form.email,&form.token,&form.password).await?;
    super::sessions::record(Some(user.id as i64),"password.reset").await?;
    Ok(Redirect::to("/").with("status","رمز عبور تغییر کرد."))
}

