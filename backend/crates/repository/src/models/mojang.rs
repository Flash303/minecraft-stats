use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use utoipa::ToSchema;

#[derive(Serialize, Deserialize, Debug)]
pub struct MojangApiStatus {
    pub is_down: bool,
    #[serde(with = "time::serde::timestamp")]
    pub updated_at: OffsetDateTime,
}

#[derive(Serialize, Deserialize, ToSchema, Debug, sqlx::FromRow)]
pub struct MojangApiDowntime {
    pub id: i32,
    #[serde(with = "time::serde::timestamp")]
    #[schema(value_type = i64)]
    pub start_time: OffsetDateTime,
    #[serde(with = "time::serde::timestamp::option")]
    #[schema(value_type = Option<i64>)]
    pub end_time: Option<OffsetDateTime>,
}
