use crate::error::AppError;
use crate::response::ResponseFormat;
use crate::routes::docs::responses::RateLimited;
use crate::routes::server::router::{BiggerServerResponse, ServerListQueryParams, include_stats};
use crate::services::clerk::clerk_service::get_clerk_user_with_cache;
use crate::services::clerk::model::{ClerkClaims, ClerkUser};
use crate::state::AppState;
use axum::Extension;
use axum::extract::{Query, State};
use axum::http::StatusCode;
use futures::{StreamExt, stream};
use std::sync::Arc;

/// List the tracked servers
#[utoipa::path(
    get,
    path = "/servers",
    tag = "Servers",
    params(ServerListQueryParams),
    responses(
        (status = 200, description = "Tracked servers", body = ResponseFormat<Vec<BiggerServerResponse>>),
        (status = 400, description = "Invalid parameter"),
        RateLimited,
    ),
)]
pub async fn list_all_servers(
    State(state): State<AppState>,
    Query(query): Query<ServerListQueryParams>,
    Extension(user): Extension<Option<ClerkClaims>>,
) -> Result<ResponseFormat<Vec<BiggerServerResponse>>, AppError> {
    let do_include_stats = query.include_stats.unwrap_or(false);
    let summary = query.summary.unwrap_or(false);

    let server_list = state
        .repository
        .list_servers_without_favicon(query.ids.as_deref(), !summary)
        .await?;

    let is_admin = user.is_some_and(|u| u.is_admin());
    let mut servers: Vec<BiggerServerResponse> =
        stream::iter(server_list.into_iter().filter(|s| is_admin || !s.hidden))
            .map(async |server| {
                let mut server_creator: Option<Arc<ClerkUser>> = None;
                if query.include_owners.is_some_and(|t| t) {
                    server_creator = get_clerk_user_with_cache(&state, &server.user_id)
                        .await
                        .ok();
                }

                BiggerServerResponse::from_user(&state, server, server_creator, summary).await
            })
            .buffered(5)
            .collect()
            .await;

    include_stats(do_include_stats, &state, &mut servers).await?;

    Ok(ResponseFormat::success(servers, StatusCode::OK))
}
