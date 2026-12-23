use crate::routes::mcp::tools::McpTools;
use crate::state::AppState;
use crate::utils::rate_limit::ClientIpKeyExtractor;
use axum::Router;
use rmcp::transport::streamable_http_server::session::never::NeverSessionManager;
use rmcp::transport::streamable_http_server::{StreamableHttpServerConfig, StreamableHttpService};
use tower_governor::GovernorLayer;
use tower_governor::governor::GovernorConfigBuilder;

const MAX_BODY_SIZE: usize = 1024 * 256;

pub fn router(state: AppState) -> Router<AppState> {
    let rate_limit_config = GovernorConfigBuilder::default()
        .per_second(1)
        .burst_size(60)
        .key_extractor(ClientIpKeyExtractor)
        .finish()
        .unwrap();

    // `Host` validation only protects private servers, these tools expose public data.
    let stateless_config = StreamableHttpServerConfig::default()
        .with_legacy_session_mode(false)
        .with_json_response(true)
        .with_max_request_body_bytes(MAX_BODY_SIZE)
        .disable_allowed_hosts();

    let tools = McpTools::new(state.repository);

    let service = StreamableHttpService::new(
        move || Ok(tools.clone()),
        NeverSessionManager::default().into(),
        stateless_config,
    );

    Router::new()
        .route_service("/", service)
        .route_layer(GovernorLayer::new(rate_limit_config))
}
