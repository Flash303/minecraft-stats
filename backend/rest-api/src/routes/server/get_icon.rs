use crate::error::AppError;
use crate::routes::docs::responses::{ErrorBody, RateLimited};
use crate::state::AppState;
use axum::extract::{Path, State};
use axum::http::header::{CACHE_CONTROL, CONTENT_TYPE};
use axum::response::IntoResponse;
use base64::Engine;
use base64::prelude::BASE64_STANDARD;

const DEFAULT_ICON: &[u8] = include_bytes!("../../../assets/default_favicon.webp");
const DEFAULT_ICON_CACHE: &str = "public, max-age=86400";

/// Get the icon of a server
///
/// Returns a default WebP icon when the server has none.
#[utoipa::path(
    get,
    path = "/servers/{id}/icon",
    tag = "Servers",
    params(("id" = u32, Path, description = "Server id", example = 2)),
    responses(
        (status = 200, description = "Icon of the server", content(
            (Vec<u8> = "image/png"),
            (Vec<u8> = "image/webp"),
        )),
        (status = 400, description = "Invalid parameter"),
        (status = 404, description = "Server not found", body = ErrorBody),
        RateLimited,
    ),
)]
pub async fn get_server_icon(
    State(state): State<AppState>,
    Path(id): Path<u32>,
) -> Result<impl IntoResponse, AppError> {
    let server = state
        .repository
        .get_server(id)
        .await?
        .ok_or(AppError::ServerNotFound)?;

    if let Some(favicon) = server.last_favicon
        && let Some(base64_data) = favicon.strip_prefix("data:image/png;base64,")
        && let Ok(image_bytes) = BASE64_STANDARD.decode(base64_data)
    {
        return Ok((
            [
                (CONTENT_TYPE, "image/png"),
                (CACHE_CONTROL, "public, max-age=86400"),
            ],
            image_bytes,
        )
            .into_response());
    }

    Ok((
        [
            (CONTENT_TYPE, "image/webp"),
            (CACHE_CONTROL, DEFAULT_ICON_CACHE),
        ],
        DEFAULT_ICON,
    )
        .into_response())
}
