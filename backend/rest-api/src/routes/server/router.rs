use crate::error::AppError;
use crate::routes::server::create_alert::create_alert;
use crate::routes::server::create_server::create_server;
use crate::routes::server::delete_server::delete_alert;
use crate::routes::server::get_icon::get_server_icon;
use crate::routes::server::get_peak_hours::get_peak_hours;
use crate::routes::server::get_server::{get_mine_server, get_server};
use crate::routes::server::list_alert::list_alerts;
use crate::routes::server::list_server::list_all_servers;
use crate::routes::server::update_server::update_server;
use crate::services::clerk::model::ClerkUser;
use crate::services::clients::{ClientInfos, get_client_infos};
use crate::state::AppState;
use crate::utils::rate_limit::ClientIpKeyExtractor;
use crate::utils::serde_helpers::{deserialize_opt_comma_separated, serialize_opt_base64};
use axum::Router;
use axum::routing::{delete, get, patch, post};
use repository::models::server::Server;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use std::time::Duration;
use tower_governor::GovernorLayer;
use tower_governor::governor::GovernorConfigBuilder;
use utoipa::{IntoParams, ToSchema};

pub fn router() -> Router<AppState> {
    let get_server_limit = GovernorConfigBuilder::default()
        .per_second(5)
        .burst_size(40)
        .key_extractor(ClientIpKeyExtractor)
        .finish()
        .unwrap();

    let push_server_limit = GovernorConfigBuilder::default()
        .period(Duration::from_secs(10))
        .burst_size(3)
        .key_extractor(ClientIpKeyExtractor)
        .finish()
        .unwrap();

    let patch_server_limit = GovernorConfigBuilder::default()
        .period(Duration::from_secs(10))
        .burst_size(10)
        .key_extractor(ClientIpKeyExtractor)
        .finish()
        .unwrap();

    let push_alert_limit = GovernorConfigBuilder::default()
        .period(Duration::from_secs(10))
        .burst_size(3)
        .key_extractor(ClientIpKeyExtractor)
        .finish()
        .unwrap();

    let delete_alert_limit = GovernorConfigBuilder::default()
        .period(Duration::from_secs(10))
        .burst_size(10)
        .key_extractor(ClientIpKeyExtractor)
        .finish()
        .unwrap();

    let get_icon_limit = GovernorConfigBuilder::default()
        .per_second(20)
        .burst_size(200)
        .key_extractor(ClientIpKeyExtractor)
        .finish()
        .unwrap();

    let get_peak_hours_limit = GovernorConfigBuilder::default()
        .per_second(5)
        .burst_size(40)
        .key_extractor(ClientIpKeyExtractor)
        .finish()
        .unwrap();

    let layer = GovernorLayer::new(get_server_limit);

    Router::new()
        .route("/", get(list_all_servers).route_layer(layer.clone()))
        .route("/{id}", get(get_server).route_layer(layer.clone()))
        .route("/mine", get(get_mine_server).route_layer(layer.clone()))
        .route(
            "/{id}/icon",
            get(get_server_icon).route_layer(GovernorLayer::new(get_icon_limit)),
        )
        .route(
            "/{id}/peak-hours",
            get(get_peak_hours).route_layer(GovernorLayer::new(get_peak_hours_limit)),
        )
        .route(
            "/{id}/alerts",
            get(list_alerts)
                .route_layer(layer.clone())
                .post(create_alert)
                .route_layer(GovernorLayer::new(push_alert_limit)),
        )
        .route(
            "/alerts/{alert_id}",
            delete(delete_alert).route_layer(GovernorLayer::new(delete_alert_limit)),
        )
        .route(
            "/",
            post(create_server).route_layer(GovernorLayer::new(push_server_limit)),
        )
        .route(
            "/{id}",
            patch(update_server).route_layer(GovernorLayer::new(patch_server_limit)),
        )
}

pub(super) async fn include_stats(
    include_stats: bool,
    state: &AppState,
    servers: &mut [BiggerServerResponse],
) -> Result<(), AppError> {
    if !include_stats {
        return Ok(());
    }

    let server_ids: Vec<u32> = servers.iter().map(|s| s.server.id).collect();

    let mut records_map = state
        .repository
        .get_last_pings_for_servers(&server_ids)
        .await?;

    for server in servers {
        server.stats_data = records_map
            .remove(&server.server.id)
            .map(|e| e.into_binary());
    }

    Ok(())
}

#[derive(Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct ServerListQueryParams {
    /// Add `stats_data`, the player counts of the last 24 hours.
    pub include_stats: Option<bool>,
    /// Add `user`, the owner of each server.
    pub include_owners: Option<bool>,
    /// Only return these servers, e.g. `?ids=1,2,3`.
    #[serde(default, deserialize_with = "deserialize_opt_comma_separated")]
    #[param(value_type = Option<String>, example = "1,2,3")]
    pub ids: Option<Vec<u32>>,
    /// Leave out `last_motd` and only keep `partner` in `client_infos`, for a much lighter response.
    pub summary: Option<bool>,
}

#[derive(Serialize, ToSchema)]
pub struct BiggerServerResponse {
    #[serde(flatten)]
    pub server: Server,

    #[serde(
        skip_serializing_if = "Option::is_none",
        serialize_with = "serialize_opt_base64"
    )]
    /// Base64 of the binary format described in `/records/{id}`.
    #[schema(value_type = Option<String>)]
    pub stats_data: Option<Vec<u8>>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub user: Option<Arc<ClerkUser>>,

    pub client_infos: ClientInfos,
}

impl BiggerServerResponse {
    pub async fn from_user(
        state: &AppState,
        server: Server,
        user: Option<Arc<ClerkUser>>,
        summary: bool,
    ) -> BiggerServerResponse {
        Self {
            client_infos: get_client_infos(state, &server, summary).await,
            server,
            stats_data: None,
            user,
        }
    }

    pub async fn from(state: &AppState, server: Server) -> BiggerServerResponse {
        Self {
            client_infos: get_client_infos(state, &server, false).await,
            server,
            stats_data: None,
            user: None,
        }
    }
}
