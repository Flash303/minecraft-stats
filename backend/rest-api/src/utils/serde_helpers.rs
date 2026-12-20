//! Shared custom (de)serializers, to be used with `#[serde(serialize_with = ...)]`
//! and `#[serde(deserialize_with = ...)]`.

use base64::prelude::*;
use serde::{Deserialize, Deserializer, Serializer};
use std::fmt::Display;
use std::str::FromStr;

/// Serializes `Option<Vec<u8>>` as a standard base64 string (or `null`).
pub fn serialize_opt_base64<S>(data: &Option<Vec<u8>>, serializer: S) -> Result<S::Ok, S::Error>
where
    S: Serializer,
{
    match data {
        Some(bytes) => serializer.serialize_str(&BASE64_STANDARD.encode(bytes)),
        None => serializer.serialize_none(),
    }
}

/// Deserializes a comma-separated string (e.g. `1,2,3`) into `Option<Vec<T>>`.
///
/// Useful for query params, since `axum::extract::Query` cannot deserialize sequences.
/// Empty items are ignored; use with `#[serde(default)]` so a missing param gives `None`.
pub fn deserialize_opt_comma_separated<'de, D, T>(
    deserializer: D,
) -> Result<Option<Vec<T>>, D::Error>
where
    D: Deserializer<'de>,
    T: FromStr,
    T::Err: Display,
{
    let Some(raw) = Option::<String>::deserialize(deserializer)? else {
        return Ok(None);
    };

    raw.split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.parse::<T>().map_err(serde::de::Error::custom))
        .collect::<Result<Vec<_>, _>>()
        .map(Some)
}
