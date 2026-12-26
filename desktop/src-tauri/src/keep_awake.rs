//! Keeps the computer from going to sleep by itself while a long job runs.
//!
//! No extra dependency: each system's own mechanism is held for as long as the returned guard
//! lives, and each one ends with this process, so a crash can never leave a machine awake. It is
//! best effort: where the mechanism is missing, the job simply runs without it.

/// Holds the "stay awake" request; dropping it lets the computer sleep again.
pub(crate) struct KeepAwake(#[allow(dead_code)] Option<platform::Hold>);

/// Ask the system not to sleep while `reason` is in progress. The display may still turn off.
pub(crate) fn hold(reason: &str) -> KeepAwake {
    // The test suite runs many short jobs; it must not queue up real sleep requests.
    if cfg!(test) {
        return KeepAwake(None);
    }
    KeepAwake(platform::hold(reason))
}

#[cfg(unix)]
mod platform {
    use std::process::{Child, Command, Stdio};

    /// A helper that holds the request until its input closes (Linux) or it is ended (macOS).
    pub(super) struct Hold(Child);

    pub(super) fn hold(reason: &str) -> Option<Hold> {
        start(command(reason))
    }

    pub(super) fn start(mut command: Command) -> Option<Hold> {
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .ok()
            .map(Hold)
    }

    #[cfg(not(target_os = "macos"))]
    fn command(reason: &str) -> Command {
        // `cat` ends when our end of the pipe closes, including when this process dies.
        let mut command = Command::new("systemd-inhibit");
        command.args([
            "--what=sleep:idle",
            "--who=HEVC Rebuild Studio",
            &format!("--why={reason}"),
            "--mode=block",
            "cat",
        ]);
        command
    }

    #[cfg(target_os = "macos")]
    fn command(_reason: &str) -> Command {
        let mut command = Command::new("/usr/bin/caffeinate");
        command.args(["-i", "-w", &std::process::id().to_string()]);
        command
    }

    impl Drop for Hold {
        fn drop(&mut self) {
            drop(self.0.stdin.take());
            #[cfg(target_os = "macos")]
            let _ = self.0.kill();
            let _ = self.0.wait();
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn the_request_ends_with_the_guard() {
            let mut command = Command::new("cat");
            command.arg("-");
            let hold = start(command).expect("start the stand-in helper");
            let pid = hold.0.id();
            // SAFETY: signal 0 only checks that the process exists.
            assert_eq!(unsafe { libc::kill(pid as i32, 0) }, 0);
            drop(hold);
            assert_ne!(unsafe { libc::kill(pid as i32, 0) }, 0);
        }

        #[test]
        fn a_missing_helper_never_stops_the_job() {
            assert!(start(Command::new("/nonexistent/keep-awake-helper")).is_none());
        }
    }
}

#[cfg(windows)]
mod platform {
    use std::sync::mpsc::{channel, Sender};
    use std::thread::JoinHandle;

    #[link(name = "kernel32")]
    extern "system" {
        fn SetThreadExecutionState(flags: u32) -> u32;
    }
    const ES_CONTINUOUS: u32 = 0x8000_0000;
    const ES_SYSTEM_REQUIRED: u32 = 0x0000_0001;

    /// The request belongs to a thread, so a dedicated one holds it until the sender is dropped.
    pub(super) struct Hold(Option<Sender<()>>, Option<JoinHandle<()>>);

    pub(super) fn hold(_reason: &str) -> Option<Hold> {
        let (sender, receiver) = channel::<()>();
        let worker = std::thread::Builder::new()
            .name("keep-awake".into())
            .spawn(move || {
                // SAFETY: plain flag calls without pointers; the state ends with this thread.
                unsafe { SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED) };
                let _ = receiver.recv();
                unsafe { SetThreadExecutionState(ES_CONTINUOUS) };
            })
            .ok()?;
        Some(Hold(Some(sender), Some(worker)))
    }

    impl Drop for Hold {
        fn drop(&mut self) {
            drop(self.0.take());
            if let Some(worker) = self.1.take() {
                let _ = worker.join();
            }
        }
    }
}

#[cfg(not(any(unix, windows)))]
mod platform {
    pub(super) struct Hold;
    pub(super) fn hold(_reason: &str) -> Option<Hold> {
        None
    }
}
