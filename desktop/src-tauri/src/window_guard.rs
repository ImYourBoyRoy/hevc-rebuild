//! What the desktop window does around a running job: ask before closing, show the job's progress on
//! the taskbar or dock icon, and ask for attention when it ends while another window is in front.

use super::*;
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::time::Duration;
use tauri::window::{ProgressBarState, ProgressBarStatus};
use tauri::{CloseRequestApi, Manager, UserAttentionType};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

const MAIN_WINDOW: &str = "main";
/// How long to wait for a stopped job to clean up its unfinished file before leaving anyway.
const STOP_GRACE: Duration = Duration::from_secs(20);

static ASKING: AtomicBool = AtomicBool::new(false);
static LAST_PERCENT: AtomicI64 = AtomicI64::new(-1);

/// What closing the window means for the job that holds the slot.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum CloseChoice {
    /// Nothing is running.
    Close,
    /// The job can be ended without touching an original.
    OfferStop { job: String, text: &'static str },
    /// The job has no safe way to end early (for example a package install).
    WaitForJob,
}

pub(crate) fn close_choice(state: &RunState) -> CloseChoice {
    let Ok(current) = state.0.lock() else {
        return CloseChoice::Close;
    };
    let Some(job) = current.as_ref() else {
        return CloseChoice::Close;
    };
    if job.stop_file.is_none() {
        return CloseChoice::WaitForJob;
    }
    CloseChoice::OfferStop {
        job: job.id.clone(),
        text: match job.kind.as_str() {
            "integrity_check" => {
                "An integrity check is still running. Closing now stops it. It only reads your files."
            }
            "folder_analysis" => {
                "A folder scan is still running. Closing now stops it. It only reads your files."
            }
            _ => {
                "A run is still in progress. Closing now stops it and discards the unfinished file. Your originals stay in place."
            }
        },
    }
}

pub(crate) fn on_close_requested(window: &tauri::Window, api: &CloseRequestApi) {
    let app = window.app_handle().clone();
    match close_choice(app.state::<RunState>().inner()) {
        CloseChoice::Close => {}
        CloseChoice::WaitForJob => {
            api.prevent_close();
            if ASKING.swap(true, Ordering::SeqCst) {
                return;
            }
            app.dialog()
                .message("A setup or cleanup task is still running and cannot be stopped halfway. Close the app once it has finished.")
                .title("Task in progress")
                .kind(MessageDialogKind::Info)
                .show(|_| ASKING.store(false, Ordering::SeqCst));
        }
        CloseChoice::OfferStop { job, text } => {
            api.prevent_close();
            if ASKING.swap(true, Ordering::SeqCst) {
                return;
            }
            let asked = app.clone();
            app.dialog()
                .message(text)
                .title("Stop and close?")
                .kind(MessageDialogKind::Warning)
                .buttons(MessageDialogButtons::OkCancelCustom(
                    "Stop and close".into(),
                    "Keep running".into(),
                ))
                .show(move |stop| {
                    ASKING.store(false, Ordering::SeqCst);
                    if stop {
                        thread::spawn(move || stop_and_exit(&asked, job));
                    }
                });
        }
    }
}

fn stop_and_exit(app: &AppHandle, job: String) {
    let state = app.state::<RunState>().inner().clone();
    // An error here means the job ended while the question was open.
    let _ = run_commands::request_abort_with(&state, job);
    wait_until_idle(&state, STOP_GRACE);
    app.exit(0);
}

/// True once no job holds the slot; false when `limit` passed first.
fn wait_until_idle(state: &RunState, limit: Duration) -> bool {
    let started = std::time::Instant::now();
    while active_job_info(state).is_some() {
        if started.elapsed() >= limit {
            return false;
        }
        thread::sleep(Duration::from_millis(50));
    }
    true
}

/// The whole percent to show for a progress payload.
fn progress_percent(payload: &Value) -> Option<i64> {
    payload
        .get("queuePercent")
        .or_else(|| payload.get("filePercent"))
        .and_then(Value::as_f64)
        .map(|percent| percent.clamp(0.0, 100.0) as i64)
}

/// Mirror job events on the window's taskbar or dock icon. Called for every event a job emits.
pub(crate) fn reflect_event(app: &AppHandle, event: &str, payload: &Value) {
    match event {
        "run-progress" => {
            let Some(percent) = progress_percent(payload) else {
                return;
            };
            // Events arrive several times a second; the icon only changes per whole percent.
            if LAST_PERCENT.swap(percent, Ordering::Relaxed) != percent {
                set_progress(app, Some(percent as u64));
            }
        }
        "run-finished" => {
            LAST_PERCENT.store(-1, Ordering::Relaxed);
            set_progress(app, None);
            if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
                if !window.is_focused().unwrap_or(true) {
                    let _ = window.request_user_attention(Some(UserAttentionType::Informational));
                }
            }
        }
        _ => {}
    }
}

fn set_progress(app: &AppHandle, percent: Option<u64>) {
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let _ = window.set_progress_bar(ProgressBarState {
            status: Some(if percent.is_some() {
                ProgressBarStatus::Normal
            } else {
                ProgressBarStatus::None
            }),
            progress: percent,
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn closing_is_free_when_idle_and_asks_according_to_the_job() {
        let state = RunState::default();
        assert_eq!(close_choice(&state), CloseChoice::Close);

        claim_job(
            &state,
            new_active_job_of("run".into(), Some("/tmp/x/stop".into()), "media_run"),
        )
        .unwrap();
        let CloseChoice::OfferStop { job, text } = close_choice(&state) else {
            panic!("a run can be stopped");
        };
        assert_eq!(job, "run");
        assert!(text.contains("originals stay in place"));
        release_job(&state, "run");

        claim_job(
            &state,
            new_active_job_of("setup".into(), None, "tool_setup"),
        )
        .unwrap();
        assert_eq!(close_choice(&state), CloseChoice::WaitForJob);
        assert!(!wait_until_idle(&state, Duration::from_millis(1)));
        release_job(&state, "setup");
        assert!(wait_until_idle(&state, Duration::from_millis(1)));
    }

    #[test]
    fn the_icon_shows_the_queue_and_falls_back_to_the_file() {
        assert_eq!(
            progress_percent(&json!({"queuePercent": 41.9, "filePercent": 80.0})),
            Some(41)
        );
        assert_eq!(progress_percent(&json!({"filePercent": 120.0})), Some(100));
        assert_eq!(progress_percent(&json!({"phase": "Analyzing"})), None);
    }
}
