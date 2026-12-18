use crate::models::User;
use laravel::{auth::Auth,db,prelude::*};
use serde_json::{Value,json};
#[laravel::input]
#[validate(anyone)]
pub struct Entry {
    #[validate(required,uuid)]
    organization:String,
    #[validate(required,one_of("customer","profile","technician","requester"))]
    kind:String,
    #[validate(required,max_length(150))]
    name:String,
    #[serde(default)] contact:Option<String>,
    #[serde(default)] phone:Option<String>,
    #[serde(default)] email:Option<String>,
    #[serde(default)] password:Option<String>,
    verified:bool,
}
pub async fn store(auth:Auth<User>,session:Session,Valid(input):Valid<Entry>)->laravel::Result<Json<Value>>{
    let actor=super::factors::current(&auth,&session).await?.id.to_string();
    let Entry{organization,kind,name,contact,phone,email,password,verified}=input;
    let (contact,phone,email,password)=(contact.unwrap_or_default(),phone.unwrap_or_default(),email.unwrap_or_default(),password.unwrap_or_default());let digest=if kind=="technician" || kind=="requester" {
        if !verified || password.chars().count()<15 || password.len()>72 { return Err(laravel::abort(422)); }
        laravel::hash::make(password).await?.0
    } else { String::new() };
    let saved=db::transaction(async |tx|{
        super::workspace::scope(tx,&actor).await?;
        let result=db::query!(tx,"SELECT manage_org({organization}::uuid,{kind},{name},{contact},{phone},{email},{digest})").scalar::<bool>().await?;
        super::workspace::clear_scope(tx).await?;
        Ok(result==Some(true))
    }).await?;
    Ok(Json(json!({"saved":saved})))
}

