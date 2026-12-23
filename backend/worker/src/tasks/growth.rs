use std::time::Duration;

use log::{error, info};
use repository::repository::Repository;
use tokio::time::{MissedTickBehavior, interval};

const UPDATE_INTERVAL: Duration = Duration::from_hours(1);

pub async fn growth_worker(repository: impl Repository) {
    let mut ticker = interval(UPDATE_INTERVAL);
    ticker.set_missed_tick_behavior(MissedTickBehavior::Delay);

    loop {
        ticker.tick().await;

        match repository.update_servers_growth().await {
            Ok(()) => info!("Servers growth updated"),
            Err(e) => error!("Could not update servers growth: {e}"),
        }
    }
}
