use crate::services::clients::laby::{LabyClientInfo, get_laby_infos};
use crate::services::clients::lunar::{LunarClientInfo, get_lunar_infos};
use crate::state::AppState;
use dashmap::DashMap;
use repository::models::server::Server;
use serde::Serialize;
use std::sync::Arc;
use utoipa::ToSchema;

pub mod laby;
pub mod lunar;

#[derive(Serialize, ToSchema)]
pub struct ClientInfos {
    #[serde(skip_serializing_if = "Option::is_none")]
    #[schema(value_type = Option<Object>)]
    pub lunar: Option<LunarClientInfo>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[schema(value_type = Option<Object>)]
    pub laby: Option<LabyClientInfo>,
}

#[derive(Serialize)]
pub struct BaseClientInfo {
    pub partner: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub background: Option<String>,
}

pub async fn get_client_infos(state: &AppState, server: &Server, summary: bool) -> ClientInfos {
    ClientInfos {
        laby: get_laby_infos(state, server, summary).await,
        lunar: get_lunar_infos(state, server, summary).await,
    }
}

pub struct ClientServers<T> {
    servers: Vec<Arc<T>>,
    by_ip: DashMap<String, Option<Arc<T>>>,
}

impl<T> ClientServers<T> {
    pub fn new(servers: Vec<Arc<T>>) -> Self {
        Self {
            servers,
            by_ip: DashMap::new(),
        }
    }

    pub fn iter(&self) -> impl Iterator<Item = &Arc<T>> {
        self.servers.iter()
    }

    pub fn find(&self, ip: &str, matches: impl Fn(&T) -> bool) -> Option<Arc<T>> {
        if let Some(known) = self.by_ip.get(ip) {
            return known.clone();
        }

        let found = self.servers.iter().find(|server| matches(server)).cloned();
        self.by_ip.insert(ip.to_string(), found.clone());
        found
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;

    #[test]
    fn find_searches_each_ip_only_once() {
        let servers = ClientServers::new(vec![Arc::new("a.gg"), Arc::new("b.gg")]);
        let comparisons = Cell::new(0);
        let find = |ip: &str| {
            servers.find(ip, |server| {
                comparisons.set(comparisons.get() + 1);
                *server == ip
            })
        };

        assert_eq!(find("b.gg").as_deref(), Some(&"b.gg"));
        assert_eq!(find("unknown.gg"), None);
        assert_eq!(comparisons.get(), 4);

        assert_eq!(find("b.gg").as_deref(), Some(&"b.gg"));
        assert_eq!(find("unknown.gg"), None);
        assert_eq!(comparisons.get(), 4);
    }
}
