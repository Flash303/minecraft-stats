use crate::error::AppError;
use repository::models::record::AggregatedRecord;
use repository::models::server::{
    Server, ServerCategory, ServerLanguage, ServerStatus, ServerType,
};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use time::{Duration, OffsetDateTime};

const DEFAULT_HISTORY_PERIOD: Duration = Duration::days(1);

#[derive(Deserialize, JsonSchema)]
pub struct SearchServersParams {
    #[schemars(description = "Text contained in the server name or address, case-insensitive.")]
    pub name_or_address: Option<String>,

    pub category: Option<ServerCategory>,

    pub language: Option<ServerLanguage>,

    #[schemars(description = "Maximum number of servers to return, 20 by default, 50 at most.")]
    pub limit: Option<usize>,
}

impl SearchServersParams {
    pub fn matches(&self, server: &Server) -> bool {
        self.matches_name_or_address(server)
            && self.matches_category(server)
            && self.matches_language(server)
    }

    fn matches_name_or_address(&self, server: &Server) -> bool {
        let Some(text) = &self.name_or_address else {
            return true;
        };
        let text = text.trim().to_lowercase();

        server.name.to_lowercase().contains(&text) || server.ip.to_lowercase().contains(&text)
    }

    fn matches_category(&self, server: &Server) -> bool {
        self.category
            .as_ref()
            .is_none_or(|category| server.categories.contains(category))
    }

    fn matches_language(&self, server: &Server) -> bool {
        self.language
            .as_ref()
            .is_none_or(|language| server.languages.contains(language))
    }
}

#[derive(Deserialize, JsonSchema)]
pub struct GetServerParams {
    #[schemars(description = "Server id, as returned by `search_servers`.")]
    pub server_id: u32,
}

#[derive(Deserialize, JsonSchema)]
pub struct GetPlayerHistoryParams {
    #[schemars(description = "Server id, as returned by `search_servers`.")]
    pub server_id: u32,

    #[serde(with = "time::serde::rfc3339::option", default)]
    #[schemars(
        with = "Option<String>",
        description = "Start of the period, e.g. `2026-01-31T00:00:00Z`. 24 hours before `to` by default."
    )]
    pub from: Option<OffsetDateTime>,

    #[serde(with = "time::serde::rfc3339::option", default)]
    #[schemars(
        with = "Option<String>",
        description = "End of the period, e.g. `2026-01-31T00:00:00Z`. Now by default."
    )]
    pub to: Option<OffsetDateTime>,
}

impl GetPlayerHistoryParams {
    pub fn period_or_default(&self) -> Result<(OffsetDateTime, OffsetDateTime), AppError> {
        let to = self.to.unwrap_or_else(OffsetDateTime::now_utc);
        let from = self
            .from
            .unwrap_or_else(|| to.saturating_sub(DEFAULT_HISTORY_PERIOD));

        if from >= to {
            return Err(AppError::BadRequest(
                "`from` must be before `to`".to_string(),
            ));
        }

        Ok((from, to))
    }
}

#[derive(Serialize, JsonSchema)]
pub struct PublicServer {
    pub id: u32,

    pub name: String,

    pub ip: String,

    pub port: u16,

    #[serde(rename = "type")]
    pub server_type: ServerType,

    pub status: Option<ServerStatus>,

    pub online_players: Option<i32>,

    pub max_players: Option<i32>,

    pub version: Option<String>,

    pub categories: Vec<ServerCategory>,

    pub languages: Vec<ServerLanguage>,

    #[serde(with = "time::serde::rfc3339")]
    #[schemars(with = "String")]
    pub tracked_since: OffsetDateTime,
}

impl From<Server> for PublicServer {
    fn from(server: Server) -> Self {
        Self {
            id: server.id,
            name: server.name,

            ip: server.ip,
            port: server.port,
            server_type: server.server_type,

            status: server.last_status,
            online_players: server.last_connected,
            max_players: server.last_max_players,
            version: server.last_version,

            categories: server.categories,
            languages: server.languages,

            tracked_since: server.registered_date,
        }
    }
}

#[derive(Serialize, JsonSchema)]
pub struct SearchServersResult {
    pub total_matching_servers: usize,

    pub servers: Vec<PublicServer>,
}

#[derive(Serialize, JsonSchema)]
pub struct PlayerHistory {
    pub server_name: String,

    pub minutes_between_points: i64,

    pub points: Vec<PlayerHistoryPoint>,
}

#[derive(Serialize, JsonSchema)]
pub struct PlayerHistoryPoint {
    #[serde(with = "time::serde::rfc3339")]
    #[schemars(with = "String")]
    pub date: OffsetDateTime,

    pub average_players: i32,

    pub peak_players: i32,
}

impl From<AggregatedRecord> for PlayerHistoryPoint {
    fn from(record: AggregatedRecord) -> Self {
        Self {
            date: record.interval_start,
            average_players: record.average_players,
            peak_players: record.peak_players,
        }
    }
}
