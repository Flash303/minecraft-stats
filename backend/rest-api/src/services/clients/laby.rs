use crate::services::clients::{BaseClientInfo, ClientServers};
use crate::state::AppState;
use futures::stream::{self, StreamExt};
use log::{error, warn};
use regex::Regex;
use repository::models::server::Server;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use std::time::Duration;

const SERVER_GROUPS_URL: &str = "https://laby.net/api/v3/serverGroups";
const PUBLIC_SERVERS_URL: &str = "https://laby.net/api/v3/publicServers";

#[derive(Serialize)]
pub struct LabyClientInfo {
    #[serde(flatten)]
    base: BaseClientInfo,
    #[serde(skip_serializing_if = "Option::is_none")]
    raw: Option<Arc<RawLabyServer>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    yt_trailer: Option<String>,
}

impl RawLabyServer {
    pub fn matches(&self, target_ip: &str) -> bool {
        let target = target_ip.to_lowercase();

        if self.direct_ip.to_lowercase() == target {
            return true;
        }

        for re in &self.compiled_regexes {
            if re.is_match(&target) {
                return true;
            }
        }

        false
    }
}

async fn construct_laby_info(
    state: &AppState,
    server: Arc<RawLabyServer>,
    summary: bool,
) -> LabyClientInfo {
    let srv_part = state.laby_partner_cache.get(&server.direct_ip);
    let is_partner = srv_part.map(|t| *t.value()).unwrap_or(false);

    if summary {
        return LabyClientInfo {
            base: BaseClientInfo {
                partner: is_partner,
                background: None,
            },
            raw: None,
            yt_trailer: None,
        };
    }

    let base = BaseClientInfo {
        partner: is_partner,
        background: server
            .attachments
            .iter()
            .find(|a| a.file_name == "background.webp")
            .or_else(|| {
                server
                    .attachments
                    .iter()
                    .find(|a| a.file_name == "background.png")
            })
            .map(|a| a.url.clone()),
    };

    let yt_trailer = match manifest_url(&server) {
        Some(url) if is_allowed_manifest_url(url) => state
            .laby_manifest_cache
            .get(&url.to_string())
            .await
            .flatten(),
        _ => None,
    };

    LabyClientInfo {
        base,
        raw: Some(server),
        yt_trailer,
    }
}

pub async fn get_laby_infos(
    state: &AppState,
    current_server: &Server,
    summary: bool,
) -> Option<LabyClientInfo> {
    let ip = current_server.ip.as_str();
    let server = state
        .laby_servers_cache
        .read()
        .await
        .find(ip, |server| server.matches(ip))?;

    Some(construct_laby_info(state, server, summary).await)
}

#[derive(Deserialize, Default)]
struct LabyServersResponse {
    #[serde(default, alias = "serverGroups")]
    server_groups: HashMap<String, serde_json::Value>,
}

pub async fn refresh_laby_infos(state: &AppState) {
    let response = match state.http_client.get(SERVER_GROUPS_URL).send().await {
        Ok(r) => r,
        Err(err) => {
            error!("Could not fetch laby infos {err}");
            return;
        }
    };

    let status = response.status();
    let text = match response.text().await {
        Ok(text) => text,
        Err(err) => {
            error!("Could not read laby infos body status={status} {err}");
            return;
        }
    };

    let parsed: LabyServersResponse = match serde_json::from_str(&text) {
        Ok(parsed) => parsed,
        Err(err) => {
            error!(
                "Could not parse laby infos status={status} len={} {err} snippet={:?}",
                text.len(),
                &text[..text.len().min(500)],
            );
            return;
        }
    };

    let mut servers = Vec::with_capacity(parsed.server_groups.len());
    let mut skipped = 0;

    for value in parsed.server_groups.into_values() {
        match serde_json::from_value::<RawLabyServer>(value) {
            Ok(mut server) => {
                for wildcard in &server.wildcards {
                    let mut pattern = wildcard.replace('.', "\\.");
                    pattern = pattern
                        .replace("%\\.", "(.*\\.)?")
                        .replace("*\\.", "(.*\\.)?");
                    pattern = pattern.replace(['%', '*'], ".*");

                    if let Ok(re) = Regex::new(&format!("(?i)^{pattern}$")) {
                        server.compiled_regexes.push(re);
                    }
                }
                servers.push(Arc::new(server));
            }
            Err(err) => {
                skipped += 1;
                warn!("Skipping invalid laby server entry: {err}");
            }
        }
    }

    if skipped > 0 {
        warn!("Skipped {skipped} invalid laby server entries");
    }
    if servers.is_empty() && skipped > 0 {
        warn!("Keeping previous laby cache: all entries invalid");
        return;
    }

    *state.laby_servers_cache.write().await = ClientServers::new(servers);
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ServerInfo {
    #[serde(default)]
    pub partner: bool,
}

#[derive(Deserialize, Default)]
struct LabyPartnerResponse {
    #[serde(default)]
    servers: HashMap<String, serde_json::Value>,
}

pub async fn refresh_laby_partner_infos(state: &AppState) {
    let response = match state.http_client.get(PUBLIC_SERVERS_URL).send().await {
        Ok(r) => r,
        Err(err) => {
            error!("Could not fetch laby partner infos {err}");
            return;
        }
    };

    let status = response.status();
    let text = match response.text().await {
        Ok(text) => text,
        Err(err) => {
            error!("Could not read laby partner infos body status={status} {err}");
            return;
        }
    };

    let parsed: LabyPartnerResponse = match serde_json::from_str(&text) {
        Ok(parsed) => parsed,
        Err(err) => {
            error!(
                "Could not parse laby partner infos status={status} len={} {err} snippet={:?}",
                text.len(),
                &text[..text.len().min(500)],
            );
            return;
        }
    };

    let mut skipped = 0;
    for (ip, value) in parsed.servers {
        match serde_json::from_value::<ServerInfo>(value) {
            Ok(info) => {
                state.laby_partner_cache.insert(ip, info.partner);
            }
            Err(err) => {
                skipped += 1;
                warn!("Skipping invalid laby partner entry: {err}");
            }
        }
    }
    if skipped > 0 {
        warn!("Skipped {skipped} invalid laby partner entries");
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RawLabyServer {
    #[serde(default)]
    pub server_name: String,
    #[serde(default)]
    pub nice_name: String,
    #[serde(default)]
    pub direct_ip: String,
    #[serde(default)]
    pub wildcards: Vec<String>,
    #[serde(skip, default)]
    pub compiled_regexes: Vec<Regex>,
    #[serde(default)]
    pub attachments: Vec<Attachment>,
    #[serde(default)]
    pub addons: Option<Vec<Addon>>,
    #[serde(default)]
    pub social: Option<Social>,
    #[serde(default)]
    pub gamemodes: HashMap<String, GameMode>,
    #[serde(default)]
    pub user_stats: Option<String>,
    #[serde(default)]
    pub chat: Option<Chat>,
    #[serde(default)]
    pub supported_languages: Option<Vec<String>>,
    #[serde(default)]
    pub brand: Option<Brand>,
    #[serde(default)]
    pub location: Option<Location>,
    #[serde(default)]
    pub command_delay: Option<u64>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Attachment {
    #[serde(default)]
    pub file_name: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub hash: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Addon {
    #[serde(default)]
    pub uuid: String,
    #[serde(default)]
    pub required: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Social {
    #[serde(default)]
    pub web: Option<String>,
    #[serde(default)]
    pub web_shop: Option<String>,
    #[serde(default)]
    pub web_support: Option<String>,
    #[serde(default)]
    pub twitter: Option<String>,
    #[serde(default)]
    pub facebook: Option<String>,
    #[serde(default)]
    pub instagram: Option<String>,
    #[serde(default)]
    pub youtube: Option<String>,
    #[serde(default)]
    pub discord: Option<String>,
    #[serde(default)]
    pub teamspeak: Option<String>,
    #[serde(default)]
    pub tiktok: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct GameMode {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub command: Option<String>,
    #[serde(default)]
    pub url: Option<String>,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub versions: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Chat {
    #[serde(default)]
    pub message_formats: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Brand {
    #[serde(default)]
    pub primary: Option<String>,
    #[serde(default)]
    pub background: Option<String>,
    #[serde(default)]
    pub text: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Location {
    #[serde(default)]
    pub city: Option<String>,
    #[serde(default)]
    pub country: String,
    #[serde(default)]
    pub country_code: Option<String>,
}

const MANIFEST_CACHE_TTL: Duration = Duration::from_hours(24);
const ALLOWED_MANIFEST_ORIGINS: [&str; 2] = ["https://dl.labymod.net", "https://resource.laby.net"];

fn manifest_url(server: &RawLabyServer) -> Option<&str> {
    server
        .attachments
        .iter()
        .find(|a| a.file_name == "manifest.json")
        .map(|a| a.url.as_str())
}

fn is_allowed_manifest_url(url: &str) -> bool {
    let parsed = match reqwest::Url::parse(url) {
        Ok(parsed) => parsed,
        Err(_) => return false,
    };
    if parsed.scheme() != "https" || !parsed.username().is_empty() || parsed.password().is_some() {
        return false;
    }
    ALLOWED_MANIFEST_ORIGINS
        .iter()
        .any(|origin| parsed.origin().ascii_serialization() == *origin)
}

#[derive(Deserialize)]
struct RawLabyManifest {
    #[serde(default)]
    yt_trailer: Option<String>,
}

fn normalize_trailer(value: Option<String>) -> Option<String> {
    value.filter(|trailer| !trailer.trim().is_empty())
}

async fn fetch_manifest_trailer(state: &AppState, url: &str) -> Option<Option<String>> {
    let response = match state.http_client.get(url).send().await {
        Ok(response) => response,
        Err(err) => {
            error!("Could not fetch laby manifest url={url} {err}");
            return None;
        }
    };
    if !response.status().is_success() {
        error!(
            "Could not fetch laby manifest url={url} status={}",
            response.status()
        );
        return None;
    }
    let text = match response.text().await {
        Ok(text) => text,
        Err(err) => {
            error!("Could not read laby manifest body url={url} {err}");
            return None;
        }
    };
    match serde_json::from_str::<RawLabyManifest>(&text) {
        Ok(manifest) => Some(normalize_trailer(manifest.yt_trailer)),
        Err(err) => {
            error!(
                "Could not parse laby manifest url={url} len={} {err} snippet={:?}",
                text.len(),
                &text[..text.len().min(300)],
            );
            None
        }
    }
}

pub async fn refresh_laby_manifests(state: &AppState) {
    let urls: HashSet<String> = {
        let guard = state.laby_servers_cache.read().await;
        guard
            .iter()
            .filter_map(|server| manifest_url(server))
            .filter(|url| is_allowed_manifest_url(url))
            .map(str::to_string)
            .collect()
    };

    stream::iter(urls)
        .for_each_concurrent(8, |url| async {
            if state.laby_manifest_cache.get(&url).await.is_some() {
                return;
            }
            // Failures stay uncached so the next cycle retries them.
            if let Some(trailer) = fetch_manifest_trailer(state, &url).await {
                state
                    .laby_manifest_cache
                    .insert(url, trailer, MANIFEST_CACHE_TTL)
                    .await;
            }
        })
        .await;
}

#[cfg(test)]
mod tests {
    use super::*;

    fn server_with_attachments(attachments: Vec<Attachment>) -> RawLabyServer {
        RawLabyServer {
            server_name: String::new(),
            nice_name: String::new(),
            direct_ip: String::new(),
            wildcards: Vec::new(),
            compiled_regexes: Vec::new(),
            attachments,
            addons: None,
            social: None,
            gamemodes: HashMap::new(),
            user_stats: None,
            chat: None,
            supported_languages: None,
            brand: None,
            location: None,
            command_delay: None,
        }
    }

    fn attachment(file_name: &str, url: &str) -> Attachment {
        Attachment {
            file_name: file_name.to_string(),
            url: url.to_string(),
            hash: String::new(),
        }
    }

    #[test]
    fn manifest_url_finds_manifest_attachment() {
        let server = server_with_attachments(vec![
            attachment("background.webp", "https://dl.labymod.net/bg.webp"),
            attachment("manifest.json", "https://dl.labymod.net/manifest.json"),
        ]);
        assert_eq!(
            manifest_url(&server),
            Some("https://dl.labymod.net/manifest.json")
        );
    }

    #[test]
    fn manifest_url_returns_none_without_manifest() {
        let server = server_with_attachments(vec![attachment(
            "background.webp",
            "https://dl.labymod.net/bg.webp",
        )]);
        assert_eq!(manifest_url(&server), None);
    }

    #[test]
    fn only_allowlists_laby_cdn_manifest_urls() {
        assert!(is_allowed_manifest_url(
            "https://dl.labymod.net/manifest.json"
        ));
        assert!(is_allowed_manifest_url(
            "https://resource.laby.net/abc/manifest.json"
        ));
        assert!(!is_allowed_manifest_url(
            "http://dl.labymod.net/manifest.json"
        ));
        assert!(!is_allowed_manifest_url(
            "https://dl.labymod.net.evil.com/manifest.json"
        ));
        assert!(!is_allowed_manifest_url(
            "https://evil.com/https://dl.labymod.net/manifest.json"
        ));
        assert!(!is_allowed_manifest_url(
            "https://dl.labymod.net@evil.com/manifest.json"
        ));
        assert!(!is_allowed_manifest_url("not a url"));
    }

    #[test]
    fn parses_manifest_trailer() {
        let manifest: RawLabyManifest =
            serde_json::from_str(r#"{"yt_trailer": "dQw4w9WgXcQ"}"#).unwrap();
        assert_eq!(
            normalize_trailer(manifest.yt_trailer),
            Some("dQw4w9WgXcQ".to_string())
        );

        let manifest: RawLabyManifest = serde_json::from_str(r#"{}"#).unwrap();
        assert_eq!(normalize_trailer(manifest.yt_trailer), None);

        assert_eq!(normalize_trailer(Some("   ".to_string())), None);
    }

    #[test]
    fn one_bad_entry_does_not_kill_whole_payload() {
        let payload = serde_json::json!({
            "server_groups": {
                "good": {
                    "server_name": "good",
                    "nice_name": "Good",
                    "direct_ip": "play.good.gg"
                },
                "bad": "oops"
            }
        });

        let parsed: LabyServersResponse = serde_json::from_value(payload).unwrap();
        let mut kept = 0;
        for value in parsed.server_groups.into_values() {
            if serde_json::from_value::<RawLabyServer>(value).is_ok() {
                kept += 1;
            }
        }
        assert_eq!(kept, 1);
    }

    #[test]
    fn accepts_camel_case_top_level_key() {
        let payload = serde_json::json!({ "serverGroups": {} });
        let parsed: LabyServersResponse = serde_json::from_value(payload).unwrap();
        assert!(parsed.server_groups.is_empty());
    }
}
