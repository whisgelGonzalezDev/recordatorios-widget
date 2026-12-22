use std::fs;
use std::io::{self, Write};
use std::path::Path;

#[allow(unused_variables)]
pub fn load(dir: &Path) -> io::Result<Option<String>> {
    let path = dir.join("data.json");
    match fs::read_to_string(path) {
        Ok(contents) => Ok(Some(contents)),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(err) => Err(err),
    }
}

#[allow(unused_variables)]
pub fn save(dir: &Path, json: &str) -> io::Result<()> {
    fs::create_dir_all(dir)?;

    let data_path = dir.join("data.json");
    let tmp_path = dir.join("data.json.tmp");
    let bak_path = dir.join("data.json.bak");

    {
        let mut file = fs::File::create(&tmp_path)?;
        file.write_all(json.as_bytes())?;
        file.sync_all()?;
    }

    // Copy before rename so data.json stays intact if backing up or renaming fails.
    match fs::copy(&data_path, &bak_path) {
        Ok(_) => {}
        Err(err) if err.kind() == io::ErrorKind::NotFound => {}
        Err(err) => {
            let _ = fs::remove_file(&tmp_path);
            return Err(err);
        }
    }

    if let Err(err) = fs::rename(&tmp_path, &data_path) {
        let _ = fs::remove_file(&tmp_path);
        return Err(err);
    }

    Ok(())
}

/// Copies data.json to `name` once; an existing copy is the older, safer one.
pub fn backup(dir: &Path, name: &str) -> io::Result<()> {
    let source = dir.join("data.json");
    let target = dir.join(name);
    if target.exists() || !source.exists() {
        return Ok(());
    }
    // A copy cut short must never be mistaken for a finished backup.
    let partial = dir.join(format!("{name}.tmp"));
    fs::copy(source, &partial)?;
    fs::OpenOptions::new().write(true).open(&partial)?.sync_all()?;
    fs::rename(partial, target)
}

#[cfg(test)]
mod tests {
    use super::{backup, load, save};
    use std::fs;
    use std::path::{Path, PathBuf};
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};

    static COUNTER: AtomicU64 = AtomicU64::new(0);

    struct TempDir {
        path: PathBuf,
    }

    impl TempDir {
        fn new() -> Self {
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .expect("system clock before unix epoch")
                .as_nanos();
            let seq = COUNTER.fetch_add(1, Ordering::Relaxed);
            let dir_name = format!(
                "recordatorios-storage-test-{}-{}-{}",
                std::process::id(),
                nanos,
                seq
            );
            let path = std::env::temp_dir().join(dir_name);
            fs::create_dir_all(&path).expect("create temp test dir");
            Self { path }
        }

        fn path(&self) -> &Path {
            &self.path
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.path);
        }
    }

    #[test]
    fn load_returns_none_in_empty_dir() {
        let dir = TempDir::new();

        let loaded = load(dir.path()).expect("load in empty dir");

        assert_eq!(loaded, None);
    }

    #[test]
    fn save_then_load_returns_same_content() {
        let dir = TempDir::new();
        let json = r#"{"version":1,"items":[]}"#;

        save(dir.path(), json).expect("initial save");
        let loaded = load(dir.path()).expect("load after save");

        assert_eq!(loaded.as_deref(), Some(json));
        assert!(!dir.path().join("data.json.tmp").exists());
    }

    #[test]
    fn second_save_backs_up_previous_content_and_removes_tmp() {
        let dir = TempDir::new();
        let first = r#"{"version":1,"items":["first"]}"#;
        let second = r#"{"version":1,"items":["second"]}"#;

        save(dir.path(), first).expect("first save");
        save(dir.path(), second).expect("second save");

        let loaded = load(dir.path()).expect("load after second save");
        let backup = fs::read_to_string(dir.path().join("data.json.bak"))
            .expect("read data.json.bak");

        assert_eq!(loaded.as_deref(), Some(second));
        assert_eq!(backup, first);
        assert!(!dir.path().join("data.json.tmp").exists());
    }

    #[test]
    fn backup_copies_once_and_tolerates_missing_data() {
        let dir = TempDir::new();
        backup(dir.path(), "data.v1.json").expect("backup without data");
        assert!(!dir.path().join("data.v1.json").exists());

        save(dir.path(), "old").expect("save");
        backup(dir.path(), "data.v1.json").expect("first backup");
        save(dir.path(), "new").expect("save again");
        backup(dir.path(), "data.v1.json").expect("second backup");

        let kept = fs::read_to_string(dir.path().join("data.v1.json")).expect("read backup");
        assert_eq!(kept, "old");
    }
}
