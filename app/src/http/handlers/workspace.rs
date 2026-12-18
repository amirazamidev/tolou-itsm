use crate::models::User;
use laravel::{auth::Auth,db,prelude::*};

#[laravel::input]
#[validate(anyone)]
pub struct Access {
    #[validate(required,uuid)]
    organization:String,
    #[validate(required,max_length(64))]
    role:String,
    #[serde(default)]
    member:Option<String>,
    #[serde(default)]
    permission:Option<String>,
    #[serde(default)]
    enabled:bool,
}

pub(super) async fn clear_scope(tx:&mut db::Transaction<'_>)->laravel::Result<()>{
    tx.query("SET LOCAL tolou.actor TO DEFAULT").statement().await?;
    tx.query("SET LOCAL ROLE NONE").statement().await?;
    Ok(())
}

pub(super) async fn scope(tx:&mut db::Transaction<'_>,actor:&str)->laravel::Result<()>{
    tx.query("SET LOCAL ROLE tolou_runtime").statement().await?;
    db::query!(tx,"SELECT set_config('tolou.actor',{actor},true)").scalar::<String>().await?;
    Ok(())
}

pub async fn access(auth:Auth<User>,session:Session,Valid(input):Valid<Access>)->laravel::Result<Redirect>{
    let actor=super::factors::current(&auth,&session).await?.id.to_string();
    let Access{organization,role,member,permission,enabled}=input;
    let member=member.unwrap_or_default();
    let permission=permission.unwrap_or_default();
    let changed=db::transaction(async |tx|{
        scope(tx,&actor).await?;
        let result=db::query!(tx,"SELECT change_access({organization}::uuid,{member},{role},{permission},{enabled})").scalar::<bool>().await?;
        clear_scope(tx).await?;
        Ok(result)
    }).await?;
    if changed!=Some(true){return Err(laravel::abort(403))}
    Ok(Redirect::to("/"))
}

#[laravel::input]
#[validate(anyone)]
pub struct Create {
    #[validate(required,uuid)]
    organization:String,
    #[validate(required,max_length(200))]
    title:String,
    #[serde(default)] description:Option<String>,
    kind:String,
}

pub async fn store(auth:Auth<User>,session:Session,Valid(input):Valid<Create>)->laravel::Result<Redirect>{
    let actor=super::factors::current(&auth,&session).await?.id.to_string();
    let Create{organization,title,kind,description}=input;
    let description=description.unwrap_or_default();
    if description.chars().count()>4000{return Err(laravel::abort(422))}
    if title.trim().is_empty(){return Err(laravel::abort(422))}
    let inserted=db::transaction(async |tx|{
        scope(tx,&actor).await?;
        let result=match kind.as_str(){
            "tickets"=>db::query!(tx,"WITH writes AS (INSERT INTO tickets (tenant_id,organization_id,title,description) SELECT tenant_id,id,{title},{description} FROM organizations WHERE id={organization}::uuid AND allowed(tenant_id,id,'tickets.create') AND allowed(tenant_id,id,'tickets.read') RETURNING 1) SELECT count(*) FROM writes").scalar::<i64>().await?,
            "assets"=>db::query!(tx,"WITH writes AS (INSERT INTO assets (tenant_id,organization_id,title) SELECT tenant_id,id,{title} FROM organizations WHERE id={organization}::uuid AND allowed(tenant_id,id,'assets.create') RETURNING 1) SELECT count(*) FROM writes").scalar::<i64>().await?,
            _=>None,
        };
        clear_scope(tx).await?;
        Ok(result)
    }).await?;
    if inserted!=Some(1){return Err(laravel::abort(403))}
    Ok(Redirect::to("/"))
}


