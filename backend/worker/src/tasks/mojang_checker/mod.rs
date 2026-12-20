mod detector;
mod hash;
mod probe;

use std::collections::VecDeque;
use std::time::Duration;

use log::{error, info};
use repository::repository::Repository;
use time::OffsetDateTime;
use tokio::time::{MissedTickBehavior, interval, sleep};

use detector::{Detector, Transition};
use probe::Prober;

/// Kept apart from the server ping interval so both don't hit the network at once.
const CHECK_INTERVAL: Duration = Duration::from_secs(15);
const DB_RETRY_DELAY: Duration = Duration::from_secs(5);

pub async fn mojang_checker_worker(repository: impl Repository) {
    let prober = match Prober::new() {
        Ok(prober) => prober,
        Err(e) => {
            error!("Could not build the Mojang checker HTTP client: {e}");
            return;
        }
    };

    let mut detector = Detector::new(load_status(&repository).await);
    let mut pending = VecDeque::new();

    let mut ticker = interval(CHECK_INTERVAL);
    ticker.set_missed_tick_behavior(MissedTickBehavior::Delay);

    loop {
        ticker.tick().await;

        let checked_at = OffsetDateTime::now_utc();
        let probe = prober.probe().await;
        if let Some(transition) = detector.observe(probe, checked_at) {
            pending.push_back(transition);
        }

        persist(&repository, &mut pending).await;
    }
}

async fn load_status(repository: &impl Repository) -> bool {
    loop {
        match repository.get_mojang_api_status().await {
            Ok(is_down) => return is_down,
            Err(e) => {
                error!("Could not load the Mojang API status, retrying: {e}");
                sleep(DB_RETRY_DELAY).await;
            }
        }
    }
}

/// Writes transitions in order; whatever fails stays queued for the next tick.
async fn persist(repository: &impl Repository, pending: &mut VecDeque<Transition>) {
    while let Some(&transition) = pending.front() {
        let result = match transition {
            Transition::WentDown { since } => repository.start_mojang_api_downtime(since).await,
            Transition::CameBackUp { at } => repository.end_mojang_api_downtime(at).await,
        };

        if let Err(e) = result {
            error!("Could not save Mojang API transition {transition:?}: {e}");
            return;
        }
        info!("Mojang session API: {transition:?}");
        pending.pop_front();
    }
}
