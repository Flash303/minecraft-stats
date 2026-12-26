use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::FromRow;
use time::OffsetDateTime;
use utoipa::ToSchema;

#[derive(Serialize, Deserialize, ToSchema, Debug)]
pub struct Server {
    pub id: u32,
    pub name: String,

    pub user_id: String,

    pub ip: String,
    pub port: u16,
    #[serde(rename = "type")]
    pub server_type: ServerType,

    pub hidden: bool,

    #[serde(with = "time::serde::timestamp")]
    #[schema(value_type = i64)]
    pub registered_date: OffsetDateTime,

    pub forced_favicon: bool,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_favicon: Option<String>,
    pub last_status: Option<ServerStatus>,
    pub last_connected: Option<i32>,
    pub last_version: Option<String>,
    pub last_max_players: Option<i32>,
    pub last_motd: Option<Value>,
    pub last_ping_time: Option<u32>,
    pub last_sample: Option<String>,
    pub last_protocol_version: Option<i64>,

    pub growth_7d: Option<i32>,
    pub growth_30d: Option<i32>,

    /// Highest number of players ever recorded.
    pub peak_players: Option<i32>,
    #[serde(with = "time::serde::timestamp::option")]
    #[schema(value_type = Option<i64>)]
    pub peak_date: Option<OffsetDateTime>,

    #[serde(skip_serializing)]
    pub favicon_hash: Option<String>,
    #[serde(skip_serializing)]
    pub motd_hash: Option<String>,
    #[serde(skip_serializing)]
    pub resolved_endpoint: Option<String>,

    pub categories: Vec<ServerCategory>,
    pub languages: Vec<ServerLanguage>,
}

#[derive(FromRow)]
pub struct ServerRow {
    id: i32,
    name: String,

    user_id: String,

    ip: String,
    port: i32,

    #[sqlx(rename = "type")]
    server_type: ServerType,

    hidden: bool,

    registered_date: OffsetDateTime,

    forced_favicon: bool,

    last_favicon: Option<String>,
    last_status: Option<ServerStatus>,
    last_connected: Option<i32>,
    last_version: Option<String>,
    last_max_players: Option<i32>,
    last_motd: Option<String>,
    last_ping_time: Option<i32>,
    last_sample: Option<String>,
    last_protocol_version: Option<i64>,

    growth_7d: Option<i32>,
    growth_30d: Option<i32>,

    peak_players: Option<i32>,
    peak_date: Option<OffsetDateTime>,

    favicon_hash: Option<String>,
    motd_hash: Option<String>,
    resolved_endpoint: Option<String>,

    categories: Vec<ServerCategory>,
    languages: Vec<ServerLanguage>,
}

impl From<ServerRow> for Server {
    fn from(row: ServerRow) -> Self {
        Self {
            id: row.id as u32,
            name: row.name,
            user_id: row.user_id,
            ip: row.ip,
            port: row.port as u16,
            server_type: row.server_type,
            hidden: row.hidden,
            registered_date: row.registered_date,

            forced_favicon: row.forced_favicon,

            last_favicon: row.last_favicon,
            last_status: row.last_status,
            last_connected: row.last_connected,
            last_version: row.last_version.map(|v| v.to_string()),
            last_motd: row
                .last_motd
                .as_deref()
                .and_then(|s| serde_json::from_str(s).ok()),
            last_max_players: row.last_max_players,
            last_ping_time: row.last_ping_time.map(|v| v as u32),
            last_sample: row.last_sample,
            last_protocol_version: row.last_protocol_version,

            growth_7d: row.growth_7d,
            growth_30d: row.growth_30d,

            peak_players: row.peak_players,
            peak_date: row.peak_date,

            favicon_hash: row.favicon_hash,
            motd_hash: row.motd_hash,
            resolved_endpoint: row.resolved_endpoint,

            categories: row.categories,
            languages: row.languages,
        }
    }
}

#[derive(Serialize, Deserialize, JsonSchema, ToSchema, Eq, PartialEq, Debug, Clone, sqlx::Type)]
#[sqlx(type_name = "text")]
#[sqlx(rename_all = "lowercase")]
#[serde(rename_all = "lowercase")]
pub enum ServerStatus {
    Online,
    Offline,
}

#[derive(Serialize, Deserialize, JsonSchema, ToSchema, Debug, Clone, sqlx::Type)]
#[sqlx(type_name = "varchar")]
#[sqlx(rename_all = "lowercase")]
#[serde(rename_all = "lowercase")]
pub enum ServerType {
    Java,
    Bedrock,
}

#[derive(
    Serialize, Deserialize, JsonSchema, ToSchema, Debug, Clone, PartialEq, Eq, Hash, sqlx::Type,
)]
#[sqlx(type_name = "server_category")]
#[sqlx(rename_all = "lowercase")]
#[serde(rename_all = "lowercase")]
pub enum ServerCategory {
    Survival,
    Creative,
    Faction,
    Skyblock,
    Prison,
    Minigames,
    Bedwars,
    Skywars,
    Rpg,
    Adventure,
    Hardcore,
    Anarchy,
    Smp,
    Pixelmon,
    Citybuild,
    Oneblock,
    Boxed,
    Roleplay,
    Practice,
    Gens,
}

#[derive(
    Serialize, Deserialize, JsonSchema, ToSchema, Debug, Clone, PartialEq, Eq, Hash, sqlx::Type,
)]
#[sqlx(type_name = "server_language")]
#[sqlx(rename_all = "lowercase")]
#[serde(rename_all = "lowercase")]
pub enum ServerLanguage {
    Fr,
    En,
    Es,
    De,
    Pt,
    It,
    Nl,
    Pl,
    Ru,
    Zh,
    Ja,
    Ko,
    Ar,
    Tr,
    He,
    Cs,
    Fi,
    Vi,
    Sr,
    Ro,
    Ka,
    Da,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct DraftServer {
    pub name: String,
    pub ip: String,
    pub port: u16,

    #[serde(rename = "type")]
    pub server_type: ServerType,

    pub user_id: Option<String>,

    pub favicon_hash: Option<String>,
    pub motd_hash: Option<String>,
    pub resolved_endpoint: Option<String>,

    #[serde(default)]
    pub categories: Vec<ServerCategory>,
    #[serde(default)]
    pub languages: Vec<ServerLanguage>,
}

#[derive(Debug, Clone)]
pub struct ServerStatusUpdate {
    pub server_id: u32,
    pub last_status: Option<ServerStatus>,
    pub last_connected: Option<i32>,
    pub last_version: Option<String>,
    pub last_max_players: Option<i32>,
    pub last_motd: Option<Value>,
    pub last_ping_time: Option<i32>,
    pub last_sample: Option<String>,
    pub last_protocol_version: Option<i64>,
    pub last_favicon: Option<String>,
    pub favicon_hash: Option<String>,
    pub motd_hash: Option<String>,
    pub resolved_endpoint: Option<String>,
}

impl From<Server> for ServerStatusUpdate {
    fn from(s: Server) -> Self {
        Self {
            server_id: s.id,
            last_status: s.last_status,
            last_connected: s.last_connected,
            last_version: s.last_version,
            last_max_players: s.last_max_players,
            last_motd: s.last_motd,
            last_ping_time: s.last_ping_time.map(|v| v as i32),
            last_sample: s.last_sample,
            last_protocol_version: s.last_protocol_version,
            last_favicon: s.last_favicon,
            favicon_hash: s.favicon_hash,
            motd_hash: s.motd_hash,
            resolved_endpoint: s.resolved_endpoint,
        }
    }
}
