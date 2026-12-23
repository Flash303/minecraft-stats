use crate::routes::{mojang, record, server};
use utoipa::OpenApi;

/// Only the endpoints listed here are documented: account, alert, notification
/// and admin endpoints are left out on purpose.
#[derive(OpenApi)]
#[openapi(
    info(
        title = "Minecraft Stats API",
        description = include_str!("description.md"),
        license(name = "GPL-3.0", identifier = "GPL-3.0-only"),
    ),
    servers((url = "https://api.mc-stats.fr")),
    security(()),
    paths(
        server::list_server::list_all_servers,
        server::get_server::get_server,
        server::get_icon::get_server_icon,
        record::fetch_records,
        server::get_peak_hours::get_peak_hours,
        mojang::status::get_status,
    ),
    tags(
        (name = "Servers", description = "Tracked servers and their current state"),
        (name = "Player history", description = "Player counts over time"),
        (name = "Mojang", description = "Availability of the Mojang API"),
    ),
)]
pub struct ApiDoc;
