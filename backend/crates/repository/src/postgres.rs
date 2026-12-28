use std::collections::HashMap;

use crate::error::RepositoryError;
use crate::models::alert::{Alert, AlertRow, DraftAlert};
use crate::models::mojang::MojangApiDowntime;
use crate::models::record::{AggregatedRecord, HourlyAverage, Record, RecordData};
use crate::models::server::{
    DraftServer, Server, ServerCategory, ServerLanguage, ServerRow, ServerStatusUpdate,
};
use crate::models::web_push::{
    DraftWebPushSubscription, WebPushSubscription, WebPushSubscriptionRow,
};
use crate::repository::Repository;
use crate::sanitize::{clean_optional_json, clean_optional_string, clean_str, clean_string};
use async_trait::async_trait;
use futures::stream::StreamExt;
use log::{info, warn};
use sqlx::postgres::PgPoolOptions;
use sqlx::{PgPool, QueryBuilder, Row};
use time::{Duration, OffsetDateTime};

/// Half of the 5-minute points of a day. Offline servers have no points, so
/// a long downtime would otherwise skew the average.
const GROWTH_MIN_POINTS_PER_DAY: i32 = 24 * 12 / 2;
const GROWTH_MIN_PLAYERS: i32 = 5;
const GROWTH_MAX_PERCENT: i32 = 9999;

/// A new player record can be 25% (+ 10 players, for the small servers) above
/// the median of the last 5 minutes, which must contain enough pings.
const PEAK_MARGIN_RATIO: f64 = 1.25;
const PEAK_MARGIN_PLAYERS: i32 = 10;
const PEAK_MIN_POINTS: i32 = 10;

/// Configurable PostgreSQL connection pool options.
///
/// Two presets cover the repo's use cases:
/// - [`PgPoolConfig::for_api`]: high-throughput REST API (default `max_connections = 50`).
/// - [`PgPoolConfig::for_worker`]: low-footprint background worker (default `max_connections = 5`).
///
/// Every field can be overridden via environment variables:
/// - `DATABASE_MAX_CONNECTIONS`
/// - `DATABASE_MIN_CONNECTIONS`
/// - `DATABASE_ACQUIRE_TIMEOUT_SECS`
/// - `DATABASE_IDLE_TIMEOUT_SECS` (`0` disables the timeout)
/// - `DATABASE_MAX_LIFETIME_SECS` (`0` disables the lifetime)
#[derive(Debug, Clone)]
pub struct PgPoolConfig {
    pub max_connections: u32,
    pub min_connections: u32,
    pub acquire_timeout: std::time::Duration,
    pub idle_timeout: Option<std::time::Duration>,
    pub max_lifetime: Option<std::time::Duration>,
}

impl Default for PgPoolConfig {
    fn default() -> Self {
        Self::for_api()
    }
}

impl PgPoolConfig {
    /// Preset for the REST API: keeps the historical high connection ceiling.
    pub fn for_api() -> Self {
        Self {
            max_connections: 50,
            min_connections: 0,
            acquire_timeout: std::time::Duration::from_secs(3),
            idle_timeout: Some(std::time::Duration::from_secs(600)),
            max_lifetime: Some(std::time::Duration::from_secs(1800)),
        }
    }

    /// Preset for the background worker: 2 bulk writes / cycle + a few
    /// point reads, so a handful of connections is plenty and saves ~10-20 MiB RSS.
    pub fn for_worker() -> Self {
        Self {
            max_connections: 5,
            min_connections: 0,
            acquire_timeout: std::time::Duration::from_secs(3),
            idle_timeout: Some(std::time::Duration::from_secs(60)),
            max_lifetime: Some(std::time::Duration::from_secs(300)),
        }
    }

    /// Same as [`PgPoolConfig::for_api`] with `DATABASE_*` env overrides applied.
    pub fn for_api_from_env() -> Self {
        Self::for_api().with_env_overrides()
    }

    /// Same as [`PgPoolConfig::for_worker`] with `DATABASE_*` env overrides applied.
    pub fn for_worker_from_env() -> Self {
        Self::for_worker().with_env_overrides()
    }

    /// Override every field from `DATABASE_*` env vars when set and valid.
    pub fn with_env_overrides(mut self) -> Self {
        if let Some(v) = read_env_u32("DATABASE_MAX_CONNECTIONS") {
            self.max_connections = v.max(1);
        }
        if let Some(v) = read_env_u32("DATABASE_MIN_CONNECTIONS") {
            self.min_connections = v;
        }
        if let Some(v) = read_env_secs("DATABASE_ACQUIRE_TIMEOUT_SECS") {
            self.acquire_timeout = v;
        }
        if let Some(v) = read_env_opt_secs("DATABASE_IDLE_TIMEOUT_SECS") {
            self.idle_timeout = v;
        }
        if let Some(v) = read_env_opt_secs("DATABASE_MAX_LIFETIME_SECS") {
            self.max_lifetime = v;
        }
        if self.min_connections > self.max_connections {
            warn!(
                "DATABASE_MIN_CONNECTIONS ({}) > DATABASE_MAX_CONNECTIONS ({}), clamping min",
                self.min_connections, self.max_connections
            );
            self.min_connections = self.max_connections;
        }
        self
    }

    fn apply_to(&self, mut options: PgPoolOptions) -> PgPoolOptions {
        options = options
            .max_connections(self.max_connections)
            .min_connections(self.min_connections)
            .acquire_timeout(self.acquire_timeout);
        if let Some(d) = self.idle_timeout {
            options = options.idle_timeout(d);
        } else {
            options = options.idle_timeout(None);
        }
        if let Some(d) = self.max_lifetime {
            options = options.max_lifetime(d);
        } else {
            options = options.max_lifetime(None);
        }
        options
    }
}

fn read_env_u32(key: &str) -> Option<u32> {
    match std::env::var(key) {
        Ok(raw) => match raw.trim().parse::<u32>() {
            Ok(v) => Some(v),
            Err(_) => {
                warn!("Ignoring invalid {key}={raw:?}: expected a positive integer");
                None
            }
        },
        Err(_) => None,
    }
}

fn read_env_secs(key: &str) -> Option<std::time::Duration> {
    match std::env::var(key) {
        Ok(raw) => match raw.trim().parse::<u64>() {
            Ok(v) => Some(std::time::Duration::from_secs(v)),
            Err(_) => {
                warn!("Ignoring invalid {key}={raw:?}: expected seconds as integer");
                None
            }
        },
        Err(_) => None,
    }
}

/// `0` disables the timeout (maps to `None`), unset keeps the preset default.
fn read_env_opt_secs(key: &str) -> Option<Option<std::time::Duration>> {
    read_env_secs(key).map(|d| if d.is_zero() { None } else { Some(d) })
}

#[derive(Clone)]
pub struct PostgresRepository {
    pool: PgPool,
}

impl PostgresRepository {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }

    /// Historical entry point, kept for compatibility.
    /// Uses the API preset (max 50) + `DATABASE_*` env overrides.
    pub async fn from_url(url: String) -> Result<Self, String> {
        Self::from_url_with_config(url, PgPoolConfig::for_api_from_env()).await
    }

    pub async fn from_url_with_config(url: String, config: PgPoolConfig) -> Result<Self, String> {
        info!(
            "PostgreSQL pool: max={} min={} acquire={:?} idle={:?} lifetime={:?}",
            config.max_connections,
            config.min_connections,
            config.acquire_timeout,
            config.idle_timeout,
            config.max_lifetime
        );
        let pool = config
            .apply_to(PgPoolOptions::new())
            .connect(&url)
            .await
            .map_err(|e| e.to_string())?;
        info!("PostgreSQL connection success !");

        let repository = PostgresRepository::new(pool);
        repository.initialize().await.map_err(|e| e.to_string())?;
        info!("Initialized successfully!");

        Ok(repository)
    }
}

#[async_trait]
impl Repository for PostgresRepository {
    async fn save_pings(&self, records: &[Record]) -> Result<(), String> {
        if records.is_empty() {
            return Ok(());
        }

        let mut query_builder =
            QueryBuilder::new("INSERT INTO ping_records (server_id, date, value) ");

        query_builder.push_values(records, |mut b, record| {
            b.push_bind(record.server_id as i32)
                .push_bind(record.date)
                .push_bind(record.value);
        });

        let query = query_builder.build();
        query.execute(&self.pool).await.map_err(|e| e.to_string())?;

        Ok(())
    }

    async fn get_pings(
        &self,
        server_id: u32,
        from: OffsetDateTime,
        to: Option<OffsetDateTime>,
    ) -> Result<RecordData, RepositoryError> {
        let mut query_builder = QueryBuilder::new(
            "SELECT date, value
            FROM ping_records
            WHERE server_id = ",
        );
        query_builder.push_bind(server_id as i32);
        query_builder.push(" AND date >= ").push_bind(from);

        if let Some(to_date) = to {
            query_builder.push(" AND date <= ").push_bind(to_date);
        }

        query_builder.push(" ORDER BY date ASC");

        let query = query_builder.build();
        let mut rows = query.fetch(&self.pool);

        let mut dates = Vec::new();
        let mut values = Vec::new();

        while let Some(row) = rows.next().await {
            let row = row?;

            let date: OffsetDateTime = row.get("date");
            let value_i32: i32 = row.get("value");

            dates.push(date.unix_timestamp());
            values.push(value_i32);
        }

        Ok(RecordData(dates, values))
    }

    async fn get_aggregated_pings(
        &self,
        server_id: u32,
        from: OffsetDateTime,
        to: OffsetDateTime,
        interval: Duration,
    ) -> Result<Vec<AggregatedRecord>, RepositoryError> {
        let records = sqlx::query_as::<_, AggregatedRecord>(
            "SELECT
                time_bucket($1, date) AS interval_start,
                AVG(value)::integer AS average_players,
                MAX(value) AS peak_players
            FROM ping_records
            WHERE server_id = $2 AND date >= $3 AND date <= $4
            GROUP BY interval_start
            ORDER BY interval_start ASC",
        )
        .bind(interval)
        .bind(server_id as i32)
        .bind(from)
        .bind(to)
        .fetch_all(&self.pool)
        .await?;

        Ok(records)
    }

    async fn get_last_pings_for_servers(
        &self,
        server_ids: &[u32],
    ) -> Result<HashMap<u32, RecordData>, RepositoryError> {
        let ids: Vec<i32> = server_ids.iter().map(|&id| id as i32).collect();
        let from = OffsetDateTime::now_utc() - Duration::days(1);

        let records = sqlx::query(
            "SELECT
                server_id,
                time_bucket,
                agg_value
            FROM ping_records_5m_agg
            WHERE server_id = ANY($1) AND time_bucket >= $2
            ORDER BY server_id, time_bucket ASC",
        )
        .bind(&ids)
        .bind(from)
        .fetch_all(&self.pool)
        .await?;

        let mut map: HashMap<u32, RecordData> = HashMap::with_capacity(ids.len());

        for row in records {
            let server_id: u32 = row.get::<i32, _>("server_id") as u32;
            let date: OffsetDateTime = row.get("time_bucket");
            let value = row.get::<i32, _>("agg_value");

            let uplot_data = map
                .entry(server_id)
                .or_insert_with(|| RecordData(Vec::new(), Vec::new()));

            uplot_data.0.push(date.unix_timestamp());
            uplot_data.1.push(value);
        }

        Ok(map)
    }

    async fn get_hourly_averages(
        &self,
        server_id: u32,
        from: OffsetDateTime,
    ) -> Result<Vec<HourlyAverage>, RepositoryError> {
        let averages = sqlx::query_as::<_, HourlyAverage>(
            "SELECT
                EXTRACT(HOUR FROM time_bucket AT TIME ZONE 'UTC')::integer AS hour,
                AVG(agg_value)::integer AS average_players
            FROM ping_records_5m_agg
            WHERE server_id = $1 AND time_bucket >= $2
            GROUP BY hour
            ORDER BY hour ASC",
        )
        .bind(server_id as i32)
        .bind(from)
        .fetch_all(&self.pool)
        .await?;

        Ok(averages)
    }

    async fn create_server(&self, server: DraftServer) -> Result<Server, RepositoryError> {
        let server: ServerRow = sqlx::query_as(
            "INSERT INTO servers (name, ip, user_id, port, favicon_hash, motd_hash, resolved_endpoint, type, categories, languages)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                    RETURNING *")
            .bind(clean_string(server.name))
            .bind(clean_string(server.ip))
            .bind(server.user_id.unwrap())
            .bind(server.port as i32)
            .bind(server.favicon_hash)
            .bind(server.motd_hash)
            .bind(clean_optional_string(server.resolved_endpoint))
            .bind(server.server_type)
            .bind(server.categories)
            .bind(server.languages)
            .fetch_one(&self.pool)
            .await?;

        Ok(server.into())
    }

    async fn update_server_details(
        &self,
        server_id: u32,
        name: Option<&str>,
        categories: Option<Vec<ServerCategory>>,
        languages: Option<Vec<ServerLanguage>>,
    ) -> Result<Server, RepositoryError> {
        let row: ServerRow =
            sqlx::query_as("UPDATE servers SET name = COALESCE($2, name), categories = COALESCE($3, categories), languages = COALESCE($4, languages) WHERE id = $1 RETURNING *")
                .bind(server_id as i32)
                .bind(name.map(clean_str))
                .bind(categories)
                .bind(languages)
                .fetch_one(&self.pool)
                .await?;

        Ok(row.into())
    }

    async fn set_server_hidden(&self, server_id: u32, hidden: bool) -> Result<(), RepositoryError> {
        sqlx::query("UPDATE servers SET hidden = $2 WHERE id = $1")
            .bind(server_id as i32)
            .bind(hidden)
            .execute(&self.pool)
            .await?;

        Ok(())
    }

    async fn set_server_favicon(
        &self,
        server_id: u32,
        favicon: Option<&str>,
        favicon_hash: Option<&str>,
        forced: bool,
    ) -> Result<(), RepositoryError> {
        sqlx::query(
            "UPDATE servers SET last_favicon = $2, favicon_hash = $3, forced_favicon = $4 WHERE id = $1",
        )
        .bind(server_id as i32)
        .bind(favicon.map(clean_str))
        .bind(favicon_hash)
        .bind(forced)
        .execute(&self.pool)
        .await?;

        Ok(())
    }

    async fn update_server_address(
        &self,
        server_id: u32,
        ip: &str,
        port: u16,
        resolved_endpoint: Option<&str>,
    ) -> Result<(), RepositoryError> {
        sqlx::query("UPDATE servers SET ip = $2, port = $3, resolved_endpoint = $4 WHERE id = $1")
            .bind(server_id as i32)
            .bind(clean_str(ip))
            .bind(port as i32)
            .bind(resolved_endpoint.map(clean_str))
            .execute(&self.pool)
            .await?;

        Ok(())
    }

    async fn update_server_owner(
        &self,
        server_id: u32,
        user_id: &str,
    ) -> Result<Server, RepositoryError> {
        let row: ServerRow =
            sqlx::query_as("UPDATE servers SET user_id = $2 WHERE id = $1 RETURNING *")
                .bind(server_id as i32)
                .bind(user_id)
                .fetch_one(&self.pool)
                .await?;

        Ok(row.into())
    }

    async fn update_servers_status(
        &self,
        updates: &[ServerStatusUpdate],
    ) -> Result<(), RepositoryError> {
        if updates.is_empty() {
            return Ok(());
        }

        let mut ids = Vec::with_capacity(updates.len());
        let mut statuses = Vec::with_capacity(updates.len());
        let mut last_connected = Vec::with_capacity(updates.len());
        let mut versions = Vec::with_capacity(updates.len());
        let mut last_max_players = Vec::with_capacity(updates.len());
        let mut last_motds = Vec::with_capacity(updates.len());
        let mut motd_hashes = Vec::with_capacity(updates.len());
        let mut last_ping_times = Vec::with_capacity(updates.len());
        let mut last_samples = Vec::with_capacity(updates.len());
        let mut last_protocol_versions = Vec::with_capacity(updates.len());
        let mut favicons = Vec::with_capacity(updates.len());
        let mut favicon_hashes = Vec::with_capacity(updates.len());
        let mut endpoints = Vec::with_capacity(updates.len());

        for u in updates {
            ids.push(u.server_id as i32);
            statuses.push(u.last_status.clone());
            last_connected.push(u.last_connected);
            versions.push(clean_optional_string(u.last_version.clone()));
            last_max_players.push(u.last_max_players);
            last_motds.push(clean_optional_json(u.last_motd.clone()));
            motd_hashes.push(u.motd_hash.clone());
            last_ping_times.push(u.last_ping_time);
            last_samples.push(clean_optional_string(u.last_sample.clone()));
            last_protocol_versions.push(u.last_protocol_version);
            favicons.push(clean_optional_string(u.last_favicon.clone()));
            favicon_hashes.push(u.favicon_hash.clone());
            endpoints.push(clean_optional_string(u.resolved_endpoint.clone()));
        }

        sqlx::query(
            r#"
            UPDATE servers AS s
            SET
                last_status = u.last_status,
                last_connected = u.last_connected,
                -- Some servers send a fake player count for a few pings: a new record must
                -- be close to the median of the last 5 minutes. The history is only read
                -- when the record is beaten.
                (peak_players, peak_date) = (
                    SELECT
                        CASE WHEN is_new_peak THEN u.last_connected ELSE s.peak_players END,
                        CASE WHEN is_new_peak THEN NOW() ELSE s.peak_date END
                    FROM (
                        SELECT CASE WHEN u.last_connected > COALESCE(s.peak_players, -1) THEN (
                            SELECT COUNT(*) >= $14
                                AND u.last_connected <= $15 + $16 * PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY value)
                            FROM ping_records
                            WHERE server_id = s.id AND date >= NOW() - INTERVAL '5 minutes'
                        ) ELSE FALSE END AS is_new_peak
                    ) AS peak
                ),
                last_version = u.last_version,
                last_max_players = u.last_max_players,
                last_motd = u.last_motd,
                motd_hash = u.motd_hash,
                last_ping_time = u.last_ping_time,
                last_sample = u.last_sample,
                last_protocol_version = u.last_protocol_version,
                -- An unchanged favicon is kept, to avoid rewriting it at each round. A new server
                -- already has the hash, but not the favicon.
                last_favicon = CASE
                    WHEN s.forced_favicon
                        OR (s.last_favicon IS NOT NULL AND s.favicon_hash IS NOT DISTINCT FROM u.favicon_hash)
                    THEN s.last_favicon ELSE u.last_favicon END,
                favicon_hash = CASE WHEN s.forced_favicon THEN s.favicon_hash ELSE u.favicon_hash END,
                resolved_endpoint = COALESCE(u.resolved_endpoint, s.resolved_endpoint)
            FROM UNNEST($1::int[], $2::text[], $3::int4[], $4::text[], $5::int4[], $6::text[], $7::text[], $8::int4[], $9::text[], $10::int8[], $11::text[], $12::text[], $13::text[])
            AS u(id, last_status, last_connected, last_version, last_max_players, last_motd, motd_hash, last_ping_time, last_sample, last_protocol_version, last_favicon, favicon_hash, resolved_endpoint)
            WHERE s.id = u.id
            "#
        )
        .bind(&ids)
        .bind(&statuses)
        .bind(&last_connected)
        .bind(&versions)
        .bind(&last_max_players)
        .bind(&last_motds)
        .bind(&motd_hashes)
        .bind(&last_ping_times)
        .bind(&last_samples)
        .bind(&last_protocol_versions)
        .bind(&favicons)
        .bind(&favicon_hashes)
        .bind(&endpoints)
        .bind(PEAK_MIN_POINTS)
        .bind(PEAK_MARGIN_PLAYERS)
        .bind(PEAK_MARGIN_RATIO)
        .execute(&self.pool)
        .await?;

        Ok(())
    }

    async fn update_servers_growth(&self) -> Result<(), RepositoryError> {
        sqlx::query(
            r#"
            WITH daily AS (
                SELECT
                    server_id,
                    time_bucket('1 day', time_bucket, NOW()) AS day,
                    SUM(agg_value) AS total,
                    COUNT(*) AS points
                FROM ping_records_5m_agg
                WHERE time_bucket >= NOW() - INTERVAL '60 days'
                GROUP BY server_id, day
            ),
            periods AS (
                SELECT
                    server_id,
                    days,
                    SUM(total) FILTER (WHERE day >= NOW() - days * INTERVAL '1 day') AS current_total,
                    SUM(points) FILTER (WHERE day >= NOW() - days * INTERVAL '1 day') AS current_points,
                    SUM(total) FILTER (WHERE day < NOW() - days * INTERVAL '1 day') AS previous_total,
                    SUM(points) FILTER (WHERE day < NOW() - days * INTERVAL '1 day') AS previous_points
                FROM daily
                JOIN (VALUES (7), (30)) AS lengths(days)
                    ON day >= NOW() - 2 * days * INTERVAL '1 day'
                GROUP BY server_id, days
            ),
            averages AS (
                SELECT
                    server_id,
                    days,
                    current_total / current_points AS current_avg,
                    previous_total / previous_points AS previous_avg
                FROM periods
                WHERE current_points >= days * $2 AND previous_points >= days * $2
            ),
            growth AS (
                SELECT
                    server_id,
                    days,
                    LEAST(ROUND((current_avg - previous_avg) * 100 / previous_avg), $3)::integer AS percent
                FROM averages
                WHERE previous_avg >= $1
            )
            UPDATE servers AS s
            SET
                growth_7d = (SELECT percent FROM growth WHERE server_id = s.id AND days = 7),
                growth_30d = (SELECT percent FROM growth WHERE server_id = s.id AND days = 30)
            "#,
        )
        .bind(GROWTH_MIN_PLAYERS)
        .bind(GROWTH_MIN_POINTS_PER_DAY)
        .bind(GROWTH_MAX_PERCENT)
        .execute(&self.pool)
        .await?;

        Ok(())
    }

    async fn get_server(&self, server_id: u32) -> Result<Option<Server>, RepositoryError> {
        let result: Option<ServerRow> = sqlx::query_as("SELECT * FROM servers WHERE id = $1")
            .bind(server_id as i32)
            .fetch_optional(&self.pool)
            .await?;

        Ok(result.map(|r| r.into()))
    }

    async fn list_servers(&self) -> Result<Vec<Server>, RepositoryError> {
        let rows: Vec<ServerRow> = sqlx::query_as("SELECT * FROM servers")
            .fetch_all(&self.pool)
            .await?;

        let mut rs: Vec<Server> = Vec::new();
        for row in rows {
            rs.push(row.into());
        }

        Ok(rs)
    }

    async fn get_servers_of_user(&self, user_id: String) -> Result<Vec<Server>, RepositoryError> {
        let result: Vec<ServerRow> = sqlx::query_as("SELECT * FROM servers WHERE user_id = $1")
            .bind(user_id)
            .fetch_all(&self.pool)
            .await?;

        let mut rs: Vec<Server> = Vec::new();
        for row in result {
            rs.push(row.into());
        }

        Ok(rs)
    }

    async fn get_server_without_favicon(
        &self,
        server_id: u32,
    ) -> Result<Option<Server>, RepositoryError> {
        let result: Option<ServerRow> = sqlx::query_as(
            "SELECT id, name, user_id, ip, port, type, hidden, registered_date, forced_favicon,
                    NULL::text AS last_favicon,
                    last_status, last_connected, last_version, last_max_players, last_motd,
                    last_ping_time, last_sample, last_protocol_version, growth_7d, growth_30d,
                    peak_players, peak_date,
                    favicon_hash, motd_hash, resolved_endpoint,
                    categories, languages
             FROM servers WHERE id = $1",
        )
        .bind(server_id as i32)
        .fetch_optional(&self.pool)
        .await?;

        Ok(result.map(|r| r.into()))
    }

    async fn list_servers_without_favicon(
        &self,
        ids: Option<&[u32]>,
        with_motd: bool,
    ) -> Result<Vec<Server>, RepositoryError> {
        let ids: Option<Vec<i32>> = ids.map(|ids| ids.iter().map(|&id| id as i32).collect());

        let rows: Vec<ServerRow> = sqlx::query_as(
            "SELECT id, name, user_id, ip, port, type, hidden, registered_date, forced_favicon,
                    NULL::text AS last_favicon,
                    last_status, last_connected, last_version, last_max_players,
                    CASE WHEN $2 THEN last_motd END AS last_motd,
                    last_ping_time, last_sample, last_protocol_version, growth_7d, growth_30d,
                    peak_players, peak_date,
                    favicon_hash, motd_hash, resolved_endpoint,
                    categories, languages
             FROM servers
             WHERE $1::int4[] IS NULL OR id = ANY($1)",
        )
        .bind(ids)
        .bind(with_motd)
        .fetch_all(&self.pool)
        .await?;

        let mut rs: Vec<Server> = Vec::new();
        for row in rows {
            rs.push(row.into());
        }

        Ok(rs)
    }

    async fn get_servers_of_user_without_favicon(
        &self,
        user_id: String,
    ) -> Result<Vec<Server>, RepositoryError> {
        let rows: Vec<ServerRow> = sqlx::query_as(
            "SELECT id, name, user_id, ip, port, type, hidden, registered_date, forced_favicon,
                    NULL::text AS last_favicon,
                    last_status, last_connected, last_version, last_max_players, last_motd,
                    last_ping_time, last_sample, last_protocol_version, growth_7d, growth_30d,
                    peak_players, peak_date,
                    favicon_hash, motd_hash, resolved_endpoint,
                    categories, languages
             FROM servers WHERE user_id = $1",
        )
        .bind(user_id)
        .fetch_all(&self.pool)
        .await?;

        let mut rs: Vec<Server> = Vec::new();
        for row in rows {
            rs.push(row.into());
        }

        Ok(rs)
    }

    async fn find_servers(
        &self,
        favicon_hash: Option<&str>,
        resolved_endpoint: Option<&str>,
        motd_hash: Option<&str>,
    ) -> Result<Vec<Server>, RepositoryError> {
        let mut query = QueryBuilder::new("SELECT * FROM servers WHERE 1=0");

        if let Some(h) = favicon_hash {
            query.push(" OR favicon_hash = ");
            query.push_bind(h);
        }
        if let Some(e) = resolved_endpoint {
            query.push(" OR resolved_endpoint = ");
            query.push_bind(e);
        }
        if let Some(h) = motd_hash {
            query.push(" OR motd_hash = ");
            query.push_bind(h);
        }

        let rows: Vec<ServerRow> = query.build_query_as().fetch_all(&self.pool).await?;

        Ok(rows.into_iter().map(|r| r.into()).collect())
    }

    async fn count_resolved_endpoints(
        &self,
        resolved_endpoint: &str,
        exclude_id: Option<u32>,
    ) -> Result<u32, RepositoryError> {
        let mut query =
            QueryBuilder::new("SELECT COUNT(*) FROM servers WHERE resolved_endpoint = ");
        query.push_bind(resolved_endpoint);
        if let Some(id) = exclude_id {
            query.push(" AND id != ");
            query.push_bind(id as i32);
        }

        let row: (i64,) = query
            .build_query_as::<(i64,)>()
            .fetch_one(&self.pool)
            .await?;

        Ok(row.0 as u32)
    }

    async fn create_alert(&self, alert: DraftAlert) -> Result<Alert, RepositoryError> {
        let row: AlertRow = sqlx::query_as(
            "INSERT INTO alerts (user_id, server_id, alert_type, player_threshold, is_active)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *",
        )
        .bind(alert.user_id)
        .bind(alert.server_id as i32)
        .bind(alert.alert_type)
        .bind(alert.player_threshold.map(|v| v as i32))
        .bind(alert.is_active)
        .fetch_one(&self.pool)
        .await?;

        Ok(row.into())
    }

    async fn delete_alert(&self, alert_id: u32, user_id: String) -> Result<(), RepositoryError> {
        sqlx::query("DELETE FROM alerts WHERE id = $1 AND user_id = $2")
            .bind(alert_id as i32)
            .bind(user_id)
            .execute(&self.pool)
            .await?;

        Ok(())
    }

    async fn list_alerts_for_user(&self, user_id: String) -> Result<Vec<Alert>, RepositoryError> {
        let rows: Vec<AlertRow> = sqlx::query_as("SELECT * FROM alerts WHERE user_id = $1")
            .bind(user_id)
            .fetch_all(&self.pool)
            .await?;

        Ok(rows.into_iter().map(|r| r.into()).collect())
    }

    async fn list_alerts_for_server(&self, server_id: u32) -> Result<Vec<Alert>, RepositoryError> {
        let rows: Vec<AlertRow> = sqlx::query_as("SELECT * FROM alerts WHERE server_id = $1")
            .bind(server_id as i32)
            .fetch_all(&self.pool)
            .await?;

        Ok(rows.into_iter().map(|r| r.into()).collect())
    }

    async fn get_active_alerts_for_servers(
        &self,
        server_ids: &[u32],
    ) -> Result<Vec<Alert>, RepositoryError> {
        let ids: Vec<i32> = server_ids.iter().map(|&id| id as i32).collect();
        let rows: Vec<AlertRow> =
            sqlx::query_as("SELECT * FROM alerts WHERE server_id = ANY($1) AND is_active = TRUE")
                .bind(&ids)
                .fetch_all(&self.pool)
                .await?;

        Ok(rows.into_iter().map(|r| r.into()).collect())
    }

    async fn create_subscription(
        &self,
        subscription: DraftWebPushSubscription,
    ) -> Result<WebPushSubscription, RepositoryError> {
        let row: WebPushSubscriptionRow = sqlx::query_as(
            "INSERT INTO web_push_subscriptions (user_id, endpoint, p256dh, auth)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (endpoint) DO UPDATE SET
                 user_id = EXCLUDED.user_id,
                 p256dh = EXCLUDED.p256dh,
                 auth = EXCLUDED.auth,
                 created_at = NOW()
             RETURNING *",
        )
        .bind(subscription.user_id)
        .bind(subscription.endpoint)
        .bind(subscription.p256dh)
        .bind(subscription.auth)
        .fetch_one(&self.pool)
        .await?;

        Ok(row.into())
    }

    async fn delete_subscription(
        &self,
        endpoint: &str,
        user_id: &str,
    ) -> Result<(), RepositoryError> {
        sqlx::query("DELETE FROM web_push_subscriptions WHERE endpoint = $1 AND user_id = $2")
            .bind(endpoint)
            .bind(user_id)
            .execute(&self.pool)
            .await?;

        Ok(())
    }

    async fn delete_stale_subscription(&self, endpoint: &str) -> Result<(), RepositoryError> {
        sqlx::query("DELETE FROM web_push_subscriptions WHERE endpoint = $1")
            .bind(endpoint)
            .execute(&self.pool)
            .await?;

        Ok(())
    }

    async fn get_subscriptions_for_users(
        &self,
        user_ids: &[String],
    ) -> Result<Vec<WebPushSubscription>, RepositoryError> {
        let rows: Vec<WebPushSubscriptionRow> =
            sqlx::query_as("SELECT * FROM web_push_subscriptions WHERE user_id = ANY($1)")
                .bind(user_ids)
                .fetch_all(&self.pool)
                .await?;

        Ok(rows.into_iter().map(|r| r.into()).collect())
    }

    async fn delete_server(&self, server_id: u32) -> Result<(), RepositoryError> {
        let mut tx = self.pool.begin().await?;

        sqlx::query("DELETE FROM alerts WHERE server_id = $1")
            .bind(server_id as i32)
            .execute(&mut *tx)
            .await?;

        sqlx::query("DELETE FROM ping_records WHERE server_id = $1")
            .bind(server_id as i32)
            .execute(&mut *tx)
            .await?;

        sqlx::query("DELETE FROM servers WHERE id = $1")
            .bind(server_id as i32)
            .execute(&mut *tx)
            .await?;

        tx.commit().await?;

        Ok(())
    }

    async fn get_mojang_api_status(&self) -> Result<bool, RepositoryError> {
        let row: (bool,) = sqlx::query_as("SELECT is_down FROM mojang_api_status WHERE id = 1")
            .fetch_one(&self.pool)
            .await?;
        Ok(row.0)
    }

    async fn start_mojang_api_downtime(
        &self,
        start_time: OffsetDateTime,
    ) -> Result<(), RepositoryError> {
        let mut tx = self.pool.begin().await?;
        sqlx::query("UPDATE mojang_api_status SET is_down = true, updated_at = NOW() WHERE id = 1")
            .execute(&mut *tx)
            .await?;
        sqlx::query(
            "INSERT INTO mojang_api_downtimes (start_time) SELECT $1 \
             WHERE NOT EXISTS (SELECT 1 FROM mojang_api_downtimes WHERE end_time IS NULL)",
        )
        .bind(start_time)
        .execute(&mut *tx)
        .await?;
        tx.commit().await?;
        Ok(())
    }

    async fn end_mojang_api_downtime(
        &self,
        end_time: OffsetDateTime,
    ) -> Result<(), RepositoryError> {
        let mut tx = self.pool.begin().await?;
        sqlx::query(
            "UPDATE mojang_api_status SET is_down = false, updated_at = NOW() WHERE id = 1",
        )
        .execute(&mut *tx)
        .await?;
        sqlx::query("UPDATE mojang_api_downtimes SET end_time = $1 WHERE end_time IS NULL")
            .bind(end_time)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(())
    }

    async fn get_mojang_api_downtimes(
        &self,
        limit: u32,
    ) -> Result<Vec<MojangApiDowntime>, RepositoryError> {
        let downtimes = sqlx::query_as::<_, MojangApiDowntime>("SELECT id, start_time, end_time FROM mojang_api_downtimes ORDER BY start_time DESC LIMIT $1")
            .bind(limit as i64)
            .fetch_all(&self.pool)
            .await?;
        Ok(downtimes)
    }

    async fn initialize(&self) -> Result<(), RepositoryError> {
        sqlx::migrate!("./migrations").run(&self.pool).await?;

        Ok(())
    }
}
