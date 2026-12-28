use crate::error::AppError;
use crate::routes::mcp::models::{
    GetPlayerHistoryParams, GetServerParams, PlayerHistory, PlayerHistoryPoint, PublicServer,
    SearchServersParams, SearchServersResult,
};
use repository::models::server::Server;
use repository::repository::Repository;
use rmcp::handler::server::wrapper::{Json, Parameters};
use rmcp::model::{ContentBlock, IntoContents};
use rmcp::{ServerHandler, tool, tool_handler, tool_router};
use std::cmp::Reverse;
use std::sync::Arc;
use time::Duration;

const DEFAULT_SEARCH_LIMIT: usize = 20;
const MAX_SEARCH_LIMIT: usize = 50;

const MAX_HISTORY_POINTS: i32 = 200;

const LONGEST_HISTORY_INTERVAL: Duration = Duration::days(7);
const HISTORY_INTERVALS: [Duration; 9] = [
    Duration::minutes(5),
    Duration::minutes(15),
    Duration::hours(1),
    Duration::hours(3),
    Duration::hours(6),
    Duration::hours(12),
    Duration::days(1),
    Duration::days(2),
    LONGEST_HISTORY_INTERVAL,
];

#[derive(Clone)]
pub struct McpTools {
    repository: Arc<dyn Repository>,
}

#[tool_router]
impl McpTools {
    pub fn new(repository: Arc<dyn Repository>) -> Self {
        Self { repository }
    }

    #[tool(
        description = "Search the tracked Minecraft servers, sorted by online players. \
                       Without any filter, returns the most populated servers.",
        annotations(read_only_hint = true)
    )]
    async fn search_servers(
        &self,
        Parameters(params): Parameters<SearchServersParams>,
    ) -> Result<Json<SearchServersResult>, AppError> {
        let mut servers = self
            .repository
            .list_servers_without_favicon(None, false)
            .await?;

        servers.retain(|server| !server.hidden && params.matches(server));
        servers.sort_by_key(|server| Reverse(server.last_connected));

        let total_matching_servers = servers.len();
        let limit = params
            .limit
            .unwrap_or(DEFAULT_SEARCH_LIMIT)
            .min(MAX_SEARCH_LIMIT);
        servers.truncate(limit);

        Ok(Json(SearchServersResult {
            total_matching_servers,
            servers: servers.into_iter().map(PublicServer::from).collect(),
        }))
    }

    #[tool(
        description = "Get the current state of a Minecraft server: status, online players, version...",
        annotations(read_only_hint = true)
    )]
    async fn get_server(
        &self,
        Parameters(params): Parameters<GetServerParams>,
    ) -> Result<Json<PublicServer>, AppError> {
        let server = self.find_visible_server(params.server_id).await?;

        Ok(Json(server.into()))
    }

    #[tool(
        description = "Get the player count of a Minecraft server over a period, as points ready to be charted. \
                       The longer the period, the wider the interval between points. \
                       Missing points mean that the server was unreachable. \
                       To compare servers, call this tool once per server with the same `from` and `to`.",
        annotations(read_only_hint = true)
    )]
    async fn get_player_history(
        &self,
        Parameters(params): Parameters<GetPlayerHistoryParams>,
    ) -> Result<Json<PlayerHistory>, AppError> {
        let (from, to) = params.period_or_default()?;
        let server = self.find_visible_server(params.server_id).await?;

        let tracked_from = from.max(server.registered_date);
        let interval = smallest_interval_within_max_points(to - tracked_from);

        let records = self
            .repository
            .get_aggregated_pings(server.id, tracked_from, to, interval)
            .await?;

        Ok(Json(PlayerHistory {
            server_name: server.name,
            minutes_between_points: interval.whole_minutes(),
            points: records.into_iter().map(PlayerHistoryPoint::from).collect(),
        }))
    }

    async fn find_visible_server(&self, server_id: u32) -> Result<Server, AppError> {
        self.repository
            .get_server_without_favicon(server_id)
            .await?
            .filter(|server| !server.hidden)
            .ok_or(AppError::ServerNotFound)
    }
}

#[tool_handler(
    name = "minecraft-stats",
    instructions = "Player statistics of the Minecraft servers tracked by mc-stats.fr. \
                    Find the id of a server with `search_servers` before using the other tools."
)]
impl ServerHandler for McpTools {}

impl IntoContents for AppError {
    fn into_contents(self) -> Vec<ContentBlock> {
        vec![ContentBlock::text(self.to_string())]
    }
}

fn smallest_interval_within_max_points(period: Duration) -> Duration {
    HISTORY_INTERVALS
        .into_iter()
        .find(|interval| *interval * MAX_HISTORY_POINTS >= period)
        .unwrap_or(LONGEST_HISTORY_INTERVAL)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn interval_grows_with_the_period() {
        let expected_intervals = [
            (Duration::hours(1), Duration::minutes(5)),
            (Duration::days(1), Duration::minutes(15)),
            (Duration::days(7), Duration::hours(1)),
            (Duration::days(30), Duration::hours(6)),
            (Duration::days(365), Duration::days(2)),
        ];

        for (period, interval) in expected_intervals {
            assert_eq!(smallest_interval_within_max_points(period), interval);
        }
    }

    #[test]
    fn interval_is_capped_on_very_long_periods() {
        assert_eq!(
            smallest_interval_within_max_points(Duration::days(9999)),
            LONGEST_HISTORY_INTERVAL
        );
    }
}
