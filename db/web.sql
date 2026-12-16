-- Run as migration owner after creating the separate application login tolou_web.
grant tolou_runtime to tolou_web;
grant update(password) on users to tolou_web;
grant select,insert,update,delete on second_factors to tolou_web;
