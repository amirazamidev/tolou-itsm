use crate::{http::handlers::operations,models::User};
use laravel::{auth::Auth,broadcast::Channels,prelude::*};

pub fn routes(channel:&mut Channels){
    channel.private("tickets.{ticket}", authorize_ticket);
}

async fn authorize_ticket(auth:Auth<User>,session:Session,Params(ticket):Params<String>)->laravel::Result<bool>{
    Ok(operations::read_thread(&auth,&session,ticket).await?.is_some())
}
