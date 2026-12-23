use std::fs;
use std::io::{self, Write};
use std::path::Path;

/// Writes one dated copy and drops the oldest beyond `keep`. The folder belongs to the user, so it
/// is never created here and only files named like our copies are ever removed.
pub fn write_backup(dir: &Path, name: &str, json: &str, keep: usize) -> io::Result<()> {
    if !dir.is_dir() {
        return Err(io::Error::new(io::ErrorKind::NotFound, "la carpeta no existe"));
    }
    let partial = dir.join(format!("{name}.tmp"));
    let mut file = fs::File::create(&partial)?;
    file.write_all(json.as_bytes())?;
    file.sync_all()?;
    drop(file);
    fs::rename(&partial, dir.join(name))?;

    let mut copies: Vec<String> = fs::read_dir(dir)?
        .filter_map(|entry| entry.ok()?.file_name().into_string().ok())
        .filter(|file| is_copy_name(file))
        .collect();
    // ISO dates sort chronologically as text.
    copies.sort_by(|a, b| b.cmp(a));
    for old in copies.iter().skip(keep) {
        fs::remove_file(dir.join(old))?;
    }
    Ok(())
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
    use super::write_backup;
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
            write_backup(&dir, &format!("recordatorios-2026-12-{day:02}.json"), "a", 10).expect("write");
        }
        write_backup(&dir, "recordatorios-2026-12-11.json", "b", 10).expect("rewrite");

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
        assert!(write_backup(&dir, "recordatorios-2026-12-22.json", "a", 10).is_err());
    }
}
