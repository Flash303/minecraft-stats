use crate::error::AppError;
use crate::response::ResponseFormat;
use crate::routes::docs::responses::{RateLimited, ServerErrors};
use crate::services::clerk::model::ClerkClaims;
use crate::state::AppState;
use crate::utils::rate_limit::ClientIpKeyExtractor;
use axum::extract::rejection::{PathRejection, QueryRejection};
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::http::header::CONTENT_TYPE;
use axum::response::IntoResponse;
use axum::routing::get;
use axum::{Extension, Router};
use log::info;
use serde::Deserialize;
use time::OffsetDateTime;
use tokio::time::Instant;
use tower_governor::GovernorLayer;
use tower_governor::governor::GovernorConfigBuilder;
use utoipa::IntoParams;

pub fn router() -> Router<AppState> {
    let rate_limit_config = GovernorConfigBuilder::default()
        .per_second(10)
        .burst_size(40)
        .key_extractor(ClientIpKeyExtractor)
        .finish()
        .unwrap();

    Router::new().route(
        "/{id}",
        get(fetch_records).route_layer(GovernorLayer::new(rate_limit_config)),
    )
}

#[derive(Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct GetParam {
    /// Start of the period.
    #[serde(with = "time::serde::timestamp")]
    #[param(value_type = i64, example = 1796083200)]
    pub from: OffsetDateTime,
    /// End of the period, now by default.
    #[serde(with = "time::serde::timestamp::option", default)]
    #[param(value_type = Option<i64>, example = 1796169600)]
    pub to: Option<OffsetDateTime>,
    /// Return JSON instead of the binary format.
    #[param(example = true)]
    pub json: Option<bool>,
}

/// Get the player history of a server
///
/// **Set `json=true` to get JSON**, as two arrays of the same length: `[timestamps, player counts]`.
///
/// Otherwise, the response is a compact little-endian binary format:
/// the number of points (`u32`), the first timestamp (`i64`), the offset of each point
/// from the first timestamp (`u32` each), then the player counts (`i32` each).
#[utoipa::path(
    get,
    path = "/records/{id}",
    tag = "Player history",
    params(("id" = u32, Path, description = "Server id", example = 2), GetParam),
    responses(
        (status = 200, description = "Player history", content(
            (
                ResponseFormat<Vec<Vec<i64>>> = "application/json",
                example = json!({
                    "success": true,
                    "data": [[1796083204, 1796083212], [1520, 1518]],
                }),
            ),
            (Vec<u8> = "application/octet-stream"),
        )),
        ServerErrors,
        RateLimited,
    ),
)]
pub async fn fetch_records(
    State(state): State<AppState>,
    Extension(account): Extension<Option<ClerkClaims>>,
    id: Result<Path<u32>, PathRejection>,
    query: Result<Query<GetParam>, QueryRejection>,
) -> Result<impl IntoResponse, AppError> {
    let id = *id?;
    let query = query?;

    let instant = Instant::now();
    let server = state
        .repository
        .get_server_without_favicon(id)
        .await?
        .ok_or(AppError::ServerNotFound)?;

    let is_admin = account.is_some_and(|u| u.is_admin());
    if server.hidden && !is_admin {
        return Err(AppError::ServerNotFound);
    }

    let data = state.repository.get_pings(id, query.from, query.to).await?;
    info!(
        "Time to request all database data {}ms",
        instant.elapsed().as_millis()
    );

    if !query.json.unwrap_or(false) {
        Ok((
            StatusCode::OK,
            [(CONTENT_TYPE, "application/octet-stream")],
            data.into_binary(),
        )
            .into_response())
    } else {
        Ok(ResponseFormat::success(data, StatusCode::OK).into_response())
    }
}
