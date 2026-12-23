use crate::routes::docs::openapi::ApiDoc;
use crate::state::AppState;
use axum::response::Html;
use axum::routing::get;
use axum::{Json, Router};
use utoipa::OpenApi;

const SCALAR_PAGE: &str = include_str!("scalar.html");

pub fn router() -> Router<AppState> {
    let api_doc = ApiDoc::openapi();

    Router::new()
        .route("/docs", get(Html(SCALAR_PAGE)))
        .route("/openapi.json", get(Json(api_doc)))
}
