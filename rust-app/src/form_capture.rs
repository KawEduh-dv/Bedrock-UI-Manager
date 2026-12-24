use serde::Serialize;
use std::{
    fs::{self, File},
    io::{Read, Seek, SeekFrom},
    path::{Path, PathBuf},
    time::SystemTime,
};

const TAIL_BYTES: u64 = 512 * 1024;
const MARKERS: [(&str, &str); 2] = [("[BUI-FORM:1] ", ""), ("[BUI-UI:1] ", "ui:")];

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CaptureLog {
    log_name: String,
    truncated: bool,
    records: Vec<String>,
}

pub fn read() -> crate::storage::Result<Option<CaptureLog>> {
    let mut roots = Vec::new();
    if let Some(roaming) = std::env::var_os("APPDATA").map(PathBuf::from) {
        roots.push(roaming.join("Minecraft Bedrock/logs"));
        roots.push(roaming.join("Minecraft Bedrock Preview/logs"));
    }
    if let Some(local) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) {
        for package in ["Microsoft.MinecraftUWP", "Microsoft.MinecraftWindowsBeta"] {
            roots.push(local.join(format!("Packages/{package}_8wekyb3d8bbwe/LocalState/logs")));
        }
    }
    read_roots(&roots)
}

fn latest_log(roots: &[PathBuf]) -> Option<PathBuf> {
    roots
        .iter()
        .filter_map(|root| fs::read_dir(root).ok())
        .flatten()
        .filter_map(|entry| {
            let entry = entry.ok()?;
            let name = entry.file_name();
            let name = name.to_str()?;
            if !name.starts_with("ContentLog")
                || !name.ends_with(".txt")
                || !entry.file_type().ok()?.is_file()
            {
                return None;
            }
            let modified = entry
                .metadata()
                .ok()?
                .modified()
                .unwrap_or(SystemTime::UNIX_EPOCH);
            Some((modified, entry.path()))
        })
        .max()
        .map(|(_, file)| file)
}

fn read_roots(roots: &[PathBuf]) -> crate::storage::Result<Option<CaptureLog>> {
    latest_log(roots).map(|path| read_log(&path)).transpose()
}

fn read_log(path: &Path) -> crate::storage::Result<CaptureLog> {
    use crate::storage::io;

    let mut file = io(File::open(path))?;
    let length = io(file.metadata())?.len();
    let start = length.saturating_sub(TAIL_BYTES);
    io(file.seek(SeekFrom::Start(start)))?;
    let mut bytes = Vec::new();
    io(file.take(TAIL_BYTES).read_to_end(&mut bytes))?;
    let text = String::from_utf8_lossy(&bytes);
    // The first line can start mid-record. Ignore incomplete writes at the other end.
    let mut lines = text.split_inclusive('\n');
    if start != 0 {
        lines.next();
    }
    let records = lines
        .filter_map(|line| {
            let line = line.strip_suffix('\n')?.trim_end_matches('\r');
            let (log_prefix, kind, record) = MARKERS.iter().find_map(|(marker, kind)| {
                line.split_once(marker)
                    .map(|(prefix, record)| (prefix, *kind, record))
            })?;
            if !log_prefix.ends_with("[Scripting][warning]-") || record.len() > 620 {
                return None;
            }
            Some(format!("{kind}{record}"))
        })
        .collect();
    Ok(CaptureLog {
        log_name: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned(),
        truncated: start != 0,
        records,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn returns_only_complete_bridge_lines_from_the_content_log() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("ContentLog2026-test.txt");
        fs::write(
            &file,
            "unrelated private text\n12:00:00[Scripting][warning]-[BUI-FORM:1] a open 1/1 {}\r\n\
             12:00:00[Scripting][warning]-[BUI-UI:1] ui-a open 1/1 {}\r\n\
             [UI][warning]-[BUI-FORM:1] invalid close\n12:00:01[Scripting][warning]-[BUI-FORM:1] a close",
        )
        .unwrap();
        assert_eq!(
            read_roots(&[dir.path().to_path_buf()])
                .unwrap()
                .unwrap()
                .records,
            ["a open 1/1 {}", "ui:ui-a open 1/1 {}"]
        );
    }

    #[test]
    fn does_not_read_non_content_log_files() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("other.txt"), "private").unwrap();
        assert!(read_roots(&[dir.path().to_path_buf()]).unwrap().is_none());
    }
}
