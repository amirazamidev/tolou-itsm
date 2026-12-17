use laravel::prelude::*;

use crate::http::handlers::{sessions, welcome, factors, passwords, workspace, operations};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);

    route.get("/preview", welcome::preview);
    route.post("/login", sessions::store).middleware(laravel::http::middleware::Throttle::per_minute(6));
    route.post("/logout", sessions::destroy);

    use laravel::http::middleware::Throttle;
    route.get("/forgot-password", passwords::forgot);
    route.post("/forgot-password", passwords::send).middleware(Throttle::per_minute(4));
    route.get("/reset-password/{token}", passwords::edit);
    route.post("/reset-password", passwords::reset).middleware(Throttle::per_minute(8));
    route.post("/mfa/begin", factors::begin).middleware(Throttle::per_minute(5));
    route.post("/mfa/change", factors::change).middleware(Throttle::per_minute(7));
    route.post("/access",workspace::access);
    route.post("/records",workspace::store);
    route.post("/directory",crate::http::handlers::directory::store).middleware(Throttle::per_minute(15));
    route.post("/operations",operations::store).middleware(Throttle::per_minute(120));
    route.get("/threads/{ticket}",operations::show);
    route.fallback(async || laravel::abort(404));
}






