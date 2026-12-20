use std::error::Error as _;
use std::time::Duration;

use futures::future::select_ok;
use log::warn;
use reqwest::Client;

use super::hash::random_server_hash;

const SESSION_URL: &str = "https://sessionserver.mojang.com/session/minecraft/hasJoined";
const MOJANG_TIMEOUT: Duration = Duration::from_secs(10);

/// Independent hosts used to tell a Mojang outage apart from a local network issue.
const CONTROL_URLS: [&str; 2] = [
    "https://www.cloudflare.com/cdn-cgi/trace",
    "https://www.google.com/generate_204",
];
const CONTROL_TIMEOUT: Duration = Duration::from_secs(5);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Probe {
    Up,
    Down,
    /// Mojang failed but so did the control hosts: our side is the problem.
    Inconclusive,
}

pub struct Prober {
    client: Client,
}

impl Prober {
    pub fn new() -> reqwest::Result<Self> {
        let client = Client::builder().timeout(MOJANG_TIMEOUT).build()?;
        Ok(Self { client })
    }

    pub async fn probe(&self) -> Probe {
        let Err(reason) = self.check_session_server().await else {
            return Probe::Up;
        };

        if self.network_is_up().await {
            warn!("Mojang session server check failed: {reason}");
            Probe::Down
        } else {
            warn!(
                "Mojang session server check failed, but control hosts are unreachable too: {reason}"
            );
            Probe::Inconclusive
        }
    }

    async fn check_session_server(&self) -> Result<(), String> {
        let server_id = random_server_hash().map_err(|e| format!("hash generation: {e}"))?;
        let url = format!("{SESSION_URL}?username=Notch&serverId={server_id}");
        let response = self
            .client
            .get(url)
            .send()
            .await
            .map_err(|e| describe(&e))?;

        let status = response.status();
        if status.is_server_error() {
            return Err(format!("HTTP {status}"));
        }
        Ok(())
    }

    async fn network_is_up(&self) -> bool {
        let requests =
            CONTROL_URLS.map(|url| Box::pin(self.client.get(url).timeout(CONTROL_TIMEOUT).send()));
        select_ok(requests).await.is_ok()
    }
}

fn describe(error: &reqwest::Error) -> String {
    let kind = if error.is_timeout() {
        "timeout"
    } else if error.is_connect() {
        "connect"
    } else if error.is_request() {
        "request"
    } else {
        "other"
    };

    let mut message = format!("{kind}: {error}");
    let mut source = error.source();
    while let Some(cause) = source {
        message.push_str(&format!(": {cause}"));
        source = cause.source();
    }
    message
}
