use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// Writes one dated copy and drops the oldest beyond `keep`. The folder belongs to the user, so it
/// is never created here and only files named like our copies are ever removed.
pub fn write_backup(
    dir: &Path,
    name: &str,
    json: &str,
    keep: usize,
    keep_existing: bool,
) -> io::Result<()> {
    if !dir.is_dir() {
        return Err(io::Error::new(io::ErrorKind::NotFound, "la carpeta no existe"));
    }
    let target = dir.join(name);
    if keep_existing && target.exists() {
        fs::rename(&target, dir.join(format!("anterior-{}-{name}", stamp())))?;
    }
    write_atomic(&target, json.as_bytes())?;

    let others = copy_names(dir)?.into_iter().filter(|copy| copy != name);
    for old in others.skip(keep.saturating_sub(1)) {
        fs::remove_file(dir.join(old))?;
    }
    Ok(())
}

/// Replaces `path` only once the new content is safely on disk.
pub fn write_atomic(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut partial = path.as_os_str().to_owned();
    partial.push(".tmp");
    let partial = PathBuf::from(partial);
    let mut file = fs::File::create(&partial)?;
    file.write_all(bytes)?;
    file.sync_all()?;
    drop(file);
    fs::rename(&partial, path)
}

/// Our copies in the folder, newest first (ISO dates sort chronologically as text).
fn copy_names(dir: &Path) -> io::Result<Vec<String>> {
    let mut copies: Vec<String> = fs::read_dir(dir)?
        .filter_map(|entry| entry.ok()?.file_name().into_string().ok())
        .filter(|file| is_copy_name(file))
        .collect();
    copies.sort_by(|a, b| b.cmp(a));
    Ok(copies)
}

fn stamp() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_nanos())
}

pub fn latest_backup(dir: &Path) -> io::Result<Option<PathBuf>> {
    Ok(copy_names(dir)?.first().map(|name| dir.join(name)))
}

/// Saves what is about to be replaced by a restore, without discarding earlier snapshots.
pub fn rotate_snapshot(dir: &Path, json: &str) -> io::Result<()> {
    fs::create_dir_all(dir)?;
    let latest = dir.join("data.antes-de-restaurar.json");
    if latest.exists() {
        fs::rename(&latest, dir.join(format!("data.antes-de-restaurar-{}.json", stamp())))?;
    }
    write_atomic(&latest, json.as_bytes())
}

fn is_copy_name(name: &str) -> bool {
    let Some(date) = name
        .strip_prefix("recordatorios-")
        .and_then(|rest| rest.strip_suffix(".json"))
    else {
        return false;
    };
    date.len() == 10
        && date.bytes().enumerate().all(|(i, b)| match i {
            4 | 7 => b == b'-',
            _ => b.is_ascii_digit(),
        })
}

#[cfg(test)]
mod tests {
    use super::{latest_backup, rotate_snapshot, write_backup};
    use std::fs;
    use std::path::PathBuf;

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("recordatorios-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("temp dir");
        dir
    }

    #[test]
    fn replaces_the_day_and_keeps_only_its_own_newest_files() {
        let dir = temp_dir("prune");
        let foreign = ["notas.txt", "recordatorios-viejo.json", "recordatorios-2026-01-01.json.bak"];
        for name in foreign {
            fs::write(dir.join(name), "mine").expect("foreign");
        }
        for day in 1..=11 {
            write_backup(&dir, &format!("recordatorios-2026-12-{day:02}.json"), "a", 10, false).expect("write");
        }
        write_backup(&dir, "recordatorios-2026-12-11.json", "b", 10, false).expect("rewrite");

        assert!(!dir.join("recordatorios-2026-12-01.json").exists());
        assert!(dir.join("recordatorios-2026-12-02.json").exists());
        assert_eq!(fs::read_to_string(dir.join("recordatorios-2026-12-11.json")).unwrap(), "b");
        for name in foreign {
            assert!(dir.join(name).exists(), "{name}");
        }
        fs::remove_dir_all(&dir).expect("cleanup");
    }

    #[test]
    fn fails_when_the_folder_is_gone() {
        let dir = temp_dir("missing");
        fs::remove_dir_all(&dir).expect("remove");
        assert!(write_backup(&dir, "recordatorios-2026-12-22.json", "a", 10, false).is_err());
    }

    #[test]
    fn keeps_what_it_did_not_write_and_the_copy_just_written() {
        let dir = temp_dir("keep");
        fs::write(dir.join("recordatorios-2026-12-22.json"), "old install").expect("old");
        write_backup(&dir, "recordatorios-2026-12-22.json", "new", 10, true).expect("write");
        let preserved = fs::read_dir(&dir)
            .unwrap()
            .filter_map(|e| e.ok())
            .find(|e| e.file_name().to_string_lossy().starts_with("anterior-"))
            .expect("preserved copy");
        assert_eq!(fs::read_to_string(preserved.path()).unwrap(), "old install");

        // A wrong clock makes the new file the oldest one; it must survive the pruning.
        write_backup(&dir, "recordatorios-2019-01-01.json", "c", 1, false).expect("write");
        assert!(dir.join("recordatorios-2019-01-01.json").exists());
        assert_eq!(latest_backup(&dir).unwrap(), Some(dir.join("recordatorios-2019-01-01.json")));
        fs::remove_dir_all(&dir).expect("cleanup");
    }

    #[test]
    fn a_second_restore_keeps_the_first_snapshot() {
        let dir = temp_dir("snapshot");
        rotate_snapshot(&dir, "original").expect("first");
        rotate_snapshot(&dir, "wrong file").expect("second");
        let contents: Vec<String> = fs::read_dir(&dir)
            .unwrap()
            .map(|e| fs::read_to_string(e.unwrap().path()).unwrap())
            .collect();
        assert_eq!(contents.len(), 2);
        assert!(contents.contains(&"original".to_string()));
        fs::remove_dir_all(&dir).expect("cleanup");
    }
}
