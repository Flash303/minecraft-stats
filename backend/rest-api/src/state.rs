use dashmap::DashMap;
use minecraft_pinger::MinecraftPinger;
use repository::models::record::HourlyAverage;
use repository::repository::Repository;
use reqwest::Client;
use std::sync::Arc;
use tokio::sync::RwLock;

use crate::services::clerk::account_checker::JwksStore;
use crate::services::clerk::model::ClerkUser;
use crate::services::clients::ClientServers;
use crate::services::clients::laby::RawLabyServer;
use crate::services::clients::lunar::{RawLunarPartnerServer, RawLunarServer};
use crate::utils::cache::TtlCache;

#[derive(Clone)]
pub struct AppState {
    pub repository: Arc<dyn Repository>,
    pub pinger: MinecraftPinger,

    pub http_client: Client,

    pub jwks: JwksStore,
    pub clerk_instance_url: Arc<String>,

    pub clerk_secret_key: Arc<Option<String>>,

    pub admin_api_key: Arc<Option<String>>,

    pub user_cache: TtlCache<String, Arc<ClerkUser>>,

    pub peak_hours_cache: TtlCache<u32, Arc<Vec<HourlyAverage>>>,

    pub laby_partner_cache: Arc<DashMap<String, bool>>,
    pub laby_servers_cache: Arc<RwLock<ClientServers<RawLabyServer>>>,
    pub laby_manifest_cache: TtlCache<String, Option<String>>,

    pub lunar_servers_cache: Arc<RwLock<ClientServers<RawLunarServer>>>,
    pub lunar_partner_cache: Arc<DashMap<String, RawLunarPartnerServer>>,
}
