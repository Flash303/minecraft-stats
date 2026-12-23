use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use utoipa::ToSchema;

#[derive(Serialize, Deserialize)]
pub struct RecordData(pub Vec<i64>, pub Vec<i32>);

impl RecordData {
    pub fn into_binary(self) -> Vec<u8> {
        let (timestamps, values) = (self.0, self.1);
        let len = timestamps.len() as u32;

        let mut bytes = Vec::with_capacity(4 + 8 + (len as usize * 8));

        // Write the number of items
        bytes.extend_from_slice(&len.to_le_bytes());

        if len == 0 {
            // Write base timestamp as 0 if empty
            bytes.extend_from_slice(&0i64.to_le_bytes());
            return bytes;
        }

        // Write the base timestamp
        let base_timestamp = timestamps[0];
        bytes.extend_from_slice(&base_timestamp.to_le_bytes());

        // Write all delta timestamps
        for ts in &timestamps {
            let delta = (ts - base_timestamp) as u32;
            bytes.extend_from_slice(&delta.to_le_bytes());
        }

        // Write all values
        for val in &values {
            bytes.extend_from_slice(&val.to_le_bytes());
        }

        bytes
    }
}

#[derive(Serialize, Deserialize, Debug)]
pub struct Record {
    #[serde(skip_serializing)]
    pub server_id: u32,

    #[serde(with = "time::serde::timestamp")]
    pub date: OffsetDateTime,
    pub value: i32,
}

#[derive(sqlx::FromRow, Debug)]
pub struct AggregatedRecord {
    pub interval_start: OffsetDateTime,

    pub average_players: i32,
    pub peak_players: i32,
}

#[derive(sqlx::FromRow, Serialize, ToSchema, Debug)]
pub struct HourlyAverage {
    pub hour: i32, // from 0 to 23
    pub average_players: i32,
}
