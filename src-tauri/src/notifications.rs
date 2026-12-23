/// True only when Windows reports the app's toasts as off. An unknown state (for example, an app
/// id Windows has not registered yet) is not reported as blocked, to avoid a false warning.
#[cfg(windows)]
pub fn blocked(app_id: &str) -> bool {
    use windows::UI::Notifications::{NotificationSetting, ToastNotificationManager};
    use windows::core::HSTRING;

    ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(app_id))
        .and_then(|notifier| notifier.Setting())
        .is_ok_and(|setting| setting != NotificationSetting::Enabled)
}

#[cfg(not(windows))]
pub fn blocked(_app_id: &str) -> bool {
    false
}

pub fn open_settings() -> std::io::Result<()> {
    open("ms-settings:notifications")
}

/// Only fixed addresses are passed here; the webview cannot choose what gets opened.
pub fn open(address: &str) -> std::io::Result<()> {
    std::process::Command::new("explorer")
        .arg(address)
        .spawn()
        .map(|_| ())
}
