use time::{Duration, OffsetDateTime};

use super::probe::Probe;

/// Failures must span at least this long before the API is declared down.
const CONFIRM_DOWN_AFTER: Duration = Duration::seconds(45);
const MIN_FAILURES: u32 = 3;
/// Consecutive successes needed before the API is declared back up.
const MIN_SUCCESSES: u32 = 3;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Transition {
    WentDown { since: OffsetDateTime },
    CameBackUp { at: OffsetDateTime },
}

#[derive(Debug, Clone, Copy)]
struct Streak {
    since: OffsetDateTime,
    count: u32,
}

impl Streak {
    fn extend(streak: Option<Self>, now: OffsetDateTime) -> Self {
        match streak {
            Some(s) => Self {
                count: s.count + 1,
                ..s
            },
            None => Self {
                since: now,
                count: 1,
            },
        }
    }
}

#[derive(Debug, Clone, Copy)]
enum State {
    Up { failures: Option<Streak> },
    Down { successes: Option<Streak> },
}

/// Turns raw probe results into confirmed up/down transitions.
pub struct Detector {
    state: State,
}

impl Detector {
    pub fn new(is_down: bool) -> Self {
        let state = if is_down {
            State::Down { successes: None }
        } else {
            State::Up { failures: None }
        };
        Self { state }
    }

    pub fn observe(&mut self, probe: Probe, now: OffsetDateTime) -> Option<Transition> {
        match (self.state, probe) {
            (_, Probe::Inconclusive) => None,

            (State::Up { .. }, Probe::Up) => {
                self.state = State::Up { failures: None };
                None
            }
            (State::Up { failures }, Probe::Down) => {
                let failures = Streak::extend(failures, now);
                if failures.count >= MIN_FAILURES && now - failures.since >= CONFIRM_DOWN_AFTER {
                    self.state = State::Down { successes: None };
                    Some(Transition::WentDown {
                        since: failures.since,
                    })
                } else {
                    self.state = State::Up {
                        failures: Some(failures),
                    };
                    None
                }
            }

            (State::Down { .. }, Probe::Down) => {
                self.state = State::Down { successes: None };
                None
            }
            (State::Down { successes }, Probe::Up) => {
                let successes = Streak::extend(successes, now);
                if successes.count >= MIN_SUCCESSES {
                    self.state = State::Up { failures: None };
                    Some(Transition::CameBackUp {
                        at: successes.since,
                    })
                } else {
                    self.state = State::Down {
                        successes: Some(successes),
                    };
                    None
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const STEP: Duration = Duration::seconds(15);

    struct Run {
        detector: Detector,
        now: OffsetDateTime,
    }

    impl Run {
        fn new(is_down: bool) -> Self {
            Self {
                detector: Detector::new(is_down),
                now: OffsetDateTime::UNIX_EPOCH,
            }
        }

        fn feed(&mut self, probes: &[Probe]) -> Vec<Transition> {
            probes
                .iter()
                .filter_map(|&probe| {
                    let transition = self.detector.observe(probe, self.now);
                    self.now += STEP;
                    transition
                })
                .collect()
        }
    }

    fn at(steps: i32) -> OffsetDateTime {
        OffsetDateTime::UNIX_EPOCH + STEP * steps
    }

    use Probe::{Down, Inconclusive, Up};

    #[test]
    fn short_failure_bursts_are_ignored() {
        let mut run = Run::new(false);
        assert!(run.feed(&[Down, Down, Down, Up, Down, Down, Up]).is_empty());
    }

    #[test]
    fn sustained_failures_go_down_from_first_failure() {
        let mut run = Run::new(false);
        let transitions = run.feed(&[Up, Down, Down, Down, Down]);
        assert_eq!(transitions, [Transition::WentDown { since: at(1) }]);
    }

    #[test]
    fn inconclusive_probes_neither_count_nor_reset() {
        let mut run = Run::new(false);
        assert!(run.feed(&[Inconclusive; 10]).is_empty());

        let transitions = run.feed(&[Down, Inconclusive, Down, Down, Down]);
        assert_eq!(transitions, [Transition::WentDown { since: at(10) }]);
    }

    #[test]
    fn single_success_does_not_end_downtime() {
        let mut run = Run::new(true);
        assert!(run.feed(&[Up, Down, Up, Up, Down]).is_empty());
    }

    #[test]
    fn recovery_is_dated_at_first_stable_success() {
        let mut run = Run::new(true);
        let transitions = run.feed(&[Down, Up, Up, Up, Up]);
        assert_eq!(transitions, [Transition::CameBackUp { at: at(1) }]);
    }

    #[test]
    fn full_outage_cycle() {
        let mut run = Run::new(false);
        let transitions = run.feed(&[Down, Down, Down, Down, Down, Up, Up, Up]);
        assert_eq!(
            transitions,
            [
                Transition::WentDown { since: at(0) },
                Transition::CameBackUp { at: at(5) },
            ]
        );
    }
}
