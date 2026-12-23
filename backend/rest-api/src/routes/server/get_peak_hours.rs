use crate::error::AppError;
use crate::response::ResponseFormat;
use crate::routes::docs::responses::{RateLimited, ServerErrors};
use crate::services::clerk::model::ClerkClaims;
use crate::state::AppState;
use axum::Extension;
use axum::extract::rejection::PathRejection;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use repository::models::record::HourlyAverage;
use std::sync::Arc;
use time::{Duration, OffsetDateTime};

/// Whole weeks, so that every day of the week has the same weight.
const PEAK_HOURS_PERIOD: Duration = Duration::weeks(4);
const PEAK_HOURS_CACHE_TTL: std::time::Duration = std::time::Duration::from_hours(1);

#[utoipa::path(
    get,
    path = "/servers/{id}/peak-hours",
    tag = "Player history",
    params(("id" = u32, Path, description = "Server id", example = 2)),
    responses(
        (status = 200, description = "Average players per hour", body = ResponseFormat<Vec<HourlyAverage>>),
        ServerErrors,
        RateLimited,
    ),
)]
pub async fn get_peak_hours(
    State(state): State<AppState>,
    Extension(account): Extension<Option<ClerkClaims>>,
    id: Result<Path<u32>, PathRejection>,
) -> Result<ResponseFormat<Arc<Vec<HourlyAverage>>>, AppError> {
    let server = state
        .repository
        .get_server_without_favicon(*id?)
        .await?
        .ok_or(AppError::ServerNotFound)?;

    let is_admin = account.is_some_and(|u| u.is_admin());
    if server.hidden && !is_admin {
        return Err(AppError::ServerNotFound);
    }

    if let Some(cached) = state.peak_hours_cache.get(&server.id).await {
        return Ok(ResponseFormat::success(cached, StatusCode::OK));
    }

    let from = OffsetDateTime::now_utc() - PEAK_HOURS_PERIOD;
    let hours = Arc::new(
        state
            .repository
            .get_hourly_averages(server.id, from)
            .await?,
    );
    state
        .peak_hours_cache
        .insert(server.id, hours.clone(), PEAK_HOURS_CACHE_TTL)
        .await;

    Ok(ResponseFormat::success(hours, StatusCode::OK))
}
