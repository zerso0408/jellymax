//! The system's media controls for the video mpv plays: the Windows media
//! overlay and the keyboard's media keys (SMTC), Now Playing on macOS.
//!
//! A browser hands its video element's Media Session to the system by itself;
//! mpv draws under the page with no media element, so the page tells this
//! module what plays (`media_controls_update`) and hears the keys back as
//! `media-control` events, one word each: play, pause, toggle, next,
//! previous, stop, seek-forward, seek-backward, or `position:<seconds>`.
//!
//! souvlaki's controls are not promised to be Send, so they live on the main
//! thread and every call goes there.
use std::cell::RefCell;
use std::time::Duration;

use souvlaki::{
    MediaControlEvent, MediaControls, MediaMetadata, MediaPlayback, MediaPosition,
    PlatformConfig, SeekDirection,
};
#[cfg(target_os = "windows")]
use tauri::Manager;
use tauri::{AppHandle, Emitter, Runtime};

thread_local! {
    static CONTROLS: RefCell<Option<MediaControls>> = const { RefCell::new(None) };
}

/// The event's word for the page.
fn event_name(event: &MediaControlEvent) -> Option<String> {
    Some(match event {
        MediaControlEvent::Play => "play".into(),
        MediaControlEvent::Pause => "pause".into(),
        MediaControlEvent::Toggle => "toggle".into(),
        MediaControlEvent::Next => "next".into(),
        MediaControlEvent::Previous => "previous".into(),
        MediaControlEvent::Stop => "stop".into(),
        MediaControlEvent::Seek(SeekDirection::Forward)
        | MediaControlEvent::SeekBy(SeekDirection::Forward, _) => "seek-forward".into(),
        MediaControlEvent::Seek(SeekDirection::Backward)
        | MediaControlEvent::SeekBy(SeekDirection::Backward, _) => "seek-backward".into(),
        MediaControlEvent::SetPosition(MediaPosition(at)) => {
            format!("position:{}", at.as_secs_f64())
        }
        _ => return None,
    })
}

/// Starts the controls for the main window. Called from `setup`, on the
/// main thread. A system without them (no SMTC) leaves the app as it was.
pub fn init<R: Runtime>(app: &AppHandle<R>) {
    #[cfg(target_os = "windows")]
    let hwnd = app
        .get_webview_window("main")
        .and_then(|window| window.hwnd().ok())
        .map(|hwnd| hwnd.0 as *mut std::ffi::c_void);
    #[cfg(not(target_os = "windows"))]
    let hwnd = None;

    let config = PlatformConfig {
        display_name: "JellyMax",
        dbus_name: "jellymax",
        hwnd,
    };
    let Ok(mut controls) = MediaControls::new(config) else {
        return;
    };
    let handle = app.clone();
    let attached = controls.attach(move |event| {
        if let Some(name) = event_name(&event) {
            let _ = handle.emit("media-control", name);
        }
    });
    if attached.is_ok() {
        CONTROLS.with(|cell| *cell.borrow_mut() = Some(controls));
    }
}

fn with_controls<R: Runtime>(app: &AppHandle<R>, call: impl FnOnce(&mut MediaControls) + Send + 'static) {
    let _ = app.run_on_main_thread(move || {
        CONTROLS.with(|cell| {
            if let Some(controls) = cell.borrow_mut().as_mut() {
                call(controls);
            }
        });
    });
}

/// What plays, and where: shown in the overlay, the position for its bar.
#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn media_controls_update<R: Runtime>(
    app: AppHandle<R>,
    title: String,
    artist: Option<String>,
    album: Option<String>,
    cover_url: Option<String>,
    duration: Option<f64>,
    position: Option<f64>,
    playing: bool,
) {
    with_controls(&app, move |controls| {
        let _ = controls.set_metadata(MediaMetadata {
            title: Some(&title),
            artist: artist.as_deref(),
            album: album.as_deref(),
            cover_url: cover_url.as_deref(),
            duration: duration
                .filter(|seconds| seconds.is_finite() && *seconds > 0.0)
                .map(Duration::from_secs_f64),
        });
        let progress = position
            .filter(|seconds| seconds.is_finite() && *seconds >= 0.0)
            .map(|seconds| MediaPosition(Duration::from_secs_f64(seconds)));
        let _ = controls.set_playback(if playing {
            MediaPlayback::Playing { progress }
        } else {
            MediaPlayback::Paused { progress }
        });
    });
}

/// Nothing plays any more: the overlay lets go.
#[tauri::command]
pub fn media_controls_clear<R: Runtime>(app: AppHandle<R>) {
    with_controls(&app, |controls| {
        let _ = controls.set_playback(MediaPlayback::Stopped);
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_the_keys_the_page_answers() {
        assert_eq!(event_name(&MediaControlEvent::Toggle).as_deref(), Some("toggle"));
        assert_eq!(
            event_name(&MediaControlEvent::SeekBy(SeekDirection::Backward, Duration::from_secs(10)))
                .as_deref(),
            Some("seek-backward")
        );
        assert_eq!(
            event_name(&MediaControlEvent::SetPosition(MediaPosition(Duration::from_millis(1500))))
                .as_deref(),
            Some("position:1.5")
        );
        assert_eq!(event_name(&MediaControlEvent::Raise), None);
    }
}
