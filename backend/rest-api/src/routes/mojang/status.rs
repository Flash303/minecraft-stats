use crate::{error::AppError, routes::docs::responses::RateLimited, state::AppState};
use axum::{Json, extract::State};
use repository::models::mojang::MojangApiDowntime;
use serde::Serialize;
use utoipa::ToSchema;

#[derive(Serialize, ToSchema)]
pub struct MojangStatusResponse {
    pub is_down: bool,
    pub downtimes: Vec<MojangApiDowntime>,
}

/// Get the Mojang API status and its last 50 downtimes
#[utoipa::path(
    get,
    path = "/mojang/status",
    tag = "Mojang",
    responses(
        (status = 200, description = "Mojang API status", body = MojangStatusResponse),
        RateLimited,
    ),
)]
pub async fn get_status(
    State(state): State<AppState>,
) -> Result<Json<MojangStatusResponse>, AppError> {
    let is_down = state.repository.get_mojang_api_status().await?;
    let downtimes = state.repository.get_mojang_api_downtimes(50).await?;

    Ok(Json(MojangStatusResponse { is_down, downtimes }))
}
