//! JellyMax on the desktop: the app's web build (`dist-web/`) in a Tauri
//! window, with libmpv drawing the video into the window under the page.
//! No app logic lives here; the page drives mpv through the libmpv plugin.
use tauri::Manager;
use tauri_plugin_window_state::StateFlags;

mod media_controls;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // First, so a second start hands its link to the running app and
        // ends before it opens a window of its own.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_deep_link::init())
        // Not the title bar: a state saved by a version that had the system's
        // would bring it back over the page's own.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::all() & !StateFlags::DECORATIONS)
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_libmpv::init())
        .invoke_handler(tauri::generate_handler![
            media_controls::media_controls_update,
            media_controls::media_controls_clear
        ])
        .setup(|app| {
            media_controls::init(app.handle());
            // The page draws the window's buttons on Windows only
            // (utils/desktop/windowChrome.ts).
            #[cfg(not(windows))]
            if let Some(window) = app.get_webview_window("main") {
                window.set_decorations(true)?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running JellyMax");
}
