use crate::models::User;
use laravel::{auth::Auth, broadcast, db, prelude::*, validation::invalid};
use serde_json::{Value,json};
use super::{factors,workspace};

#[laravel::input]
#[validate(anyone)]
pub struct Action {
    #[validate(required,uuid)]
    organization: String,
    #[validate(required,one_of("message","note","read","typing","state","call","request","approve","reject","revoke","policy","visit","finish"))]
    kind: String,
    #[validate(required,max_length(12000))]
    payload: String,
}

pub async fn store(auth:Auth<User>,session:Session,Valid(input):Valid<Action>)->laravel::Result<Json<Value>>{
    let actor=factors::current(&auth,&session).await?.id.to_string();
    let Action{organization,kind,payload}=input;
    let Ok(data)=serde_json::from_str::<Value>(&payload) else {invalid!(payload=>"Invalid data");};
    let success=db::transaction(async |tx|{
        workspace::scope(tx,&actor).await?;
        let result=db::query!(tx,"SELECT op_write({organization}::uuid,{kind},{payload}::jsonb)").scalar::<bool>().await?;
        workspace::clear_scope(tx).await?;
        Ok(result==Some(true))
    }).await?;
    if !success{return Err(laravel::abort(403))}
    if matches!(kind.as_str(),"message"|"read"|"typing")
        && let Some(ticket)=data.get("ticket").and_then(Value::as_str)
        && let Err(e)=broadcast::private(format!("tickets.{ticket}")).send_now("chat.refresh",json!({})).await {
        tracing::warn!(error=%e,"Chat refresh deferred");
    }
    Ok(Json(json!({"saved":true})))
}

pub async fn read_thread(auth:&Auth<User>,session:&Session,ticket:String)->laravel::Result<Option<String>>{
    let actor=factors::current(auth,session).await?.id.to_string();
    if ticket.len()!=36 || !ticket.bytes().enumerate().all(|(i,b)|if [8,13,18,23].contains(&i){b==b'-'}else{b.is_ascii_hexdigit()}){return Ok(None)}
    db::transaction(async |tx|{
        workspace::scope(tx,&actor).await?;
        let result=db::query!(tx,"SELECT body FROM (SELECT thread_data({ticket}::uuid) AS body) AS visible WHERE body IS NOT NULL").scalar::<String>().await?;
        workspace::clear_scope(tx).await?;
        Ok(result)
    }).await
}

pub async fn show(auth:Auth<User>,session:Session,Params(ticket):Params<String>)->laravel::Result<Json<Value>>{
    let data=read_thread(&auth,&session,ticket).await?.ok_or_else(||laravel::abort(404))?;
    Ok(Json(serde_json::from_str(&data).map_err(|_|laravel::abort(500))?))
}
