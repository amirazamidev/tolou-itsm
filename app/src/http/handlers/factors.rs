use crate::models::User;
use hmac::{Hmac, KeyInit, Mac};
use laravel::{crypt, db, prelude::*};
use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::validation::invalid;
use subtle::ConstantTimeEq;
use std::time::{SystemTime,UNIX_EPOCH};

const ALPHABET:&[u8;32]=b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
fn step()->i64 { (SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs()/30) as i64 }

fn code(key:&str, counter:i64)->String {
    let mut bytes=Vec::new();
    let (mut value,mut bits)=(0u16,0);
    for c in key.bytes() {
        value=(value<<5)|ALPHABET.iter().position(|b| *b==c).expect("generated base32") as u16;
        bits+=5;
        if bits>=8 {bits-=8; bytes.push((value>>bits) as u8);}
    }
    let mut mac=Hmac::<sha1::Sha1>::new_from_slice(&bytes).expect("HMAC key");
    mac.update(&counter.to_be_bytes());
    let digest=mac.finalize().into_bytes();
    let i=(digest[19]&15) as usize;
    let n=u32::from_be_bytes(digest[i..i+4].try_into().unwrap()) & 0x7fff_ffff;
    format!("{:06}",n%1_000_000)
}

fn valid_step(key:&str,input:&str)->Option<i64>{
    let now=step();
    (now-1..=now+1).find(|s|bool::from(code(key,*s).as_bytes().ct_eq(input.as_bytes())))
}

pub async fn version(id:i64)->laravel::Result<Option<String>>{
    Ok(db::query!("SELECT version::text FROM second_factors WHERE user_id={id}").scalar::<String>().await?)
}

pub async fn current(auth:&Auth<User>,session:&Session)->laravel::Result<User>{
    let user=auth.user().await?.ok_or_else(||laravel::abort(401))?;
    let id=user.id as i64;
    let active=db::query!("SELECT count(*) FROM users WHERE id={id} AND suspended_at IS NULL AND email_verified_at IS NOT NULL").scalar::<i64>().await?;
    if active!=Some(1) || version(id).await? != session.get::<String>("verified_factor") {
        auth.logout().await?;
        return Err(laravel::abort(403));
    }
    Ok(user)
}

pub async fn consume(id:i64, input:&str, v:&str)->laravel::Result<bool>{
    let Some(encrypted)=db::query!("SELECT secret FROM second_factors WHERE user_id={id} AND version::text={v}").scalar::<String>().await? else{return Ok(false)};
    let key=crypt::decrypt_string(&encrypted)?;
    let Some(s)=valid_step(&key,input) else{return Ok(false)};
    Ok(db::query!("UPDATE second_factors SET last_step={s} WHERE user_id={id} AND version::text={v} AND last_step<{s} RETURNING user_id").scalar::<i64>().await?.is_some())
}

pub async fn begin(auth:Auth<User>,session:Session)->laravel::Result<Redirect>{
    let user=current(&auth,&session).await?;
    if version(user.id as i64).await?.is_some(){return Err(laravel::abort(403))}
    let key:String=(0..32).map(|_|ALPHABET[(rand::random::<u8>()&31) as usize] as char).collect();
    session.put("pending_factor",(user.id,step(),crypt::encrypt_string(&key)?));
    Ok(Redirect::to("/"))
}

pub fn pending(session:&Session,id:u64)->laravel::Result<Option<String>>{
    if let Some((actor,issued,cipher))=session.get::<(u64,i64,String)>("pending_factor")
        && actor==id && (0..10).contains(&(step()-issued)) {
        return Ok(Some(crypt::decrypt_string(&cipher)?));
    }
    Ok(None)
}

#[laravel::input]
#[validate(anyone)]
pub struct Change {
    #[validate(required)]
    password:Password,
    #[validate(required)]
    code:String,
    action:String,
}

pub async fn change(auth:Auth<User>,session:Session,form:Valid<Change>)->laravel::Result<Redirect>{
    let user=current(&auth,&session).await?;
    let id=user.id as i64;
    if auth.validate(&user.email,&form.password).await?.is_none(){
        invalid!(password => "رمز عبور نادرست است.");
    }
    if form.action=="enable" {
        let key=pending(&session,user.id)?.ok_or_else(||laravel::abort(409))?;
        let Some(s)=valid_step(&key,&form.code) else{invalid!(code => "کد معتبر نیست.");};
        let encrypted=crypt::encrypt_string(&key)?;
        let v=db::query!("INSERT INTO second_factors(user_id,secret,last_step) VALUES({id},{encrypted},{s}) ON CONFLICT DO NOTHING RETURNING version::text").scalar::<String>().await?.ok_or_else(||laravel::abort(409))?;
        session.put("verified_factor",v);
        session.forget("pending_factor");
        super::sessions::record(Some(id),"mfa.enabled").await?;
    } else if form.action=="disable" {
        let v=version(id).await?.ok_or_else(||laravel::abort(409))?;
        if !consume(id,&form.code,&v).await? {invalid!(code => "کد معتبر نیست یا قبلاً استفاده شده است.");}
        db::query!("DELETE FROM second_factors WHERE user_id={id} AND version::text={v}").statement().await?;
        session.forget("verified_factor");
        super::sessions::record(Some(id),"mfa.disabled").await?;
    } else {return Err(laravel::abort(422))}
    Ok(Redirect::to("/"))
}

#[test]
fn rfc6238_vectors(){
    let key="GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    assert_eq!(code(key,1),"287082");
    assert_eq!(code(key,1111111109/30),"081804");
}
