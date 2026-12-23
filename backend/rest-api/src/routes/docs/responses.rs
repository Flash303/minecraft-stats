//! Error responses shared by the documented endpoints.

use utoipa::{IntoResponses, ToSchema};

/// Documents the body built by [`crate::response::ResponseFormat::error_translation`].
#[derive(ToSchema)]
#[allow(dead_code)]
pub struct ErrorBody {
    #[schema(example = false)]
    success: bool,
    #[schema(example = "Server not found")]
    message: String,
    #[schema(example = "error.server_not_found")]
    message_key: String,
}

#[derive(IntoResponses)]
#[allow(dead_code)]
pub enum ServerErrors {
    /// Invalid parameter
    #[response(status = 400)]
    InvalidParameter(ErrorBody),

    /// Server not found
    #[response(status = 404)]
    NotFound(ErrorBody),
}

/// Rate limit exceeded, retry after the delay given by the `Retry-After` header
#[derive(IntoResponses)]
#[response(status = 429)]
pub struct RateLimited;
