pub mod error;
pub mod middleware;
pub mod response;
pub mod routes;
pub mod services;
pub mod state;
pub mod utils;
pub mod worker;

use crate::middleware::auth::auth_middleware;
use crate::middleware::statistics::stats_middleware;
use crate::routes::admin;
use crate::services::clients::ClientServers;
use crate::state::AppState;
use crate::utils::cache::TtlCache;
use axum::Router;
use axum::middleware::from_fn_with_state;
use axum::{extract::DefaultBodyLimit, http::Method};
use dashmap::DashMap;
use log::info;
use minecraft_pinger::MinecraftPinger;
use repository::postgres::{PgPoolConfig, PostgresRepository};
use reqwest::Client;
use services::clerk::account_checker::{JwksStore, fetch_clerk_jwks};
use std::env;
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::net::TcpListener;
use tokio::sync::RwLock;
use tower_http::compression::CompressionLayer;
use tower_http::cors::{Any, CorsLayer};

const DEFAULT_PORT: u16 = 3000;

#[tokio::main]
async fn main() {
    env_logger::init();

    info!("Starting server");

    // Port
    let port = env::var("LISTEN_PORT")
        .map(|p| p.parse::<u16>().unwrap_or(DEFAULT_PORT))
        .unwrap_or_else(|_| {
            info!("Please set the LISTEN_PORT environment variable, using defaults.");
            DEFAULT_PORT
        });

    // Init DB
    let database_url = env::var("DATABASE_URL").unwrap_or_else(|_| {
        info!("Please set the DATABASE_URL environment variable, using defaults.");
        "postgres://anuser:password@localhost:5432/minecraft-stats".to_string()
    });

    let repository = match PostgresRepository::from_url_with_config(
        database_url,
        PgPoolConfig::for_api_from_env(),
    )
    .await
    {
        Ok(rs) => rs,
        Err(err) => {
            info!("Error on database init: {}", err);
            return;
        }
    };

    // Init clerk - Auth
    let clerk_instance = match env::var("CLERK_URL") {
        Ok(rs) => rs,
        Err(_) => {
            info!("Please provide a CLERK_URL environment variable.");
            return;
        }
    };

    let keys = match fetch_clerk_jwks(format!("{}/.well-known/jwks.json", clerk_instance).as_str())
        .await
    {
        Ok(rs) => rs,
        Err(err) => {
            info!("Error on clerk init: {}", err);
            return;
        }
    };

    let jwks_store = JwksStore::new(format!("{}/.well-known/jwks.json", clerk_instance), keys);

    // Init clerk - API
    let clerk_secret_key = env::var("CLERK_SECRET_KEY");
    if clerk_secret_key.is_err() {
        info!(
            "Please provide a CLERK_SECRET_KEY environment variable, some functionality may not work as expected."
        );
    }
    let clerk_secret_key: Option<String> = clerk_secret_key.ok();

    // Service key for scripts (no expiry, unlike Clerk JWTs). Optional.
    let admin_api_key: Option<String> = env::var("ADMIN_API_KEY")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    if admin_api_key.is_none() {
        info!("No ADMIN_API_KEY set, /admin routes require a Clerk admin JWT.");
    }

    // Init Pinger (for server add)
    let pinger = match MinecraftPinger::new() {
        Ok(rs) => rs,
        Err(err) => {
            info!("Error on pinger init: {}", err);
            return;
        }
    };

    // Init the main rest api
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::DELETE,
            Method::PATCH,
        ])
        .allow_headers(Any);

    let body_limit = DefaultBodyLimit::max(1024 * 256);

    let state = AppState {
        repository: Arc::new(repository),
        pinger,

        http_client: Client::new(),

        jwks: jwks_store,
        clerk_instance_url: Arc::new(clerk_instance),

        clerk_secret_key: Arc::new(clerk_secret_key),
        admin_api_key: Arc::new(admin_api_key),
        user_cache: TtlCache::new(),

        peak_hours_cache: TtlCache::new(),

        laby_partner_cache: Arc::new(DashMap::new()),
        laby_servers_cache: Arc::new(RwLock::new(ClientServers::new(Vec::new()))),
        laby_manifest_cache: TtlCache::new(),

        lunar_partner_cache: Arc::new(DashMap::new()),
        lunar_servers_cache: Arc::new(RwLock::new(ClientServers::new(Vec::new()))),
    };

    worker::client_fetcher::start(state.clone());

    let app = Router::new()
        .nest("/records", routes::record::router())
        .nest("/servers", routes::server::router::router())
        .nest("/notifications", routes::notification::router())
        .nest("/mojang", routes::mojang::router::router())
        .nest("/mcp", routes::mcp::router::router(state.clone()))
        .merge(routes::docs::router::router())
        .nest("/admin", admin::routes::router(state.clone()))
        .layer(from_fn_with_state(state.clone(), stats_middleware))
        .route_layer(from_fn_with_state(state.clone(), auth_middleware))
        .with_state(state)
        .layer(cors)
        .layer(CompressionLayer::new())
        .layer(body_limit);

    let listener = TcpListener::bind(format!("0.0.0.0:{}", port))
        .await
        .unwrap();

    info!("Listening on {}", listener.local_addr().unwrap());
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    .unwrap();
}
