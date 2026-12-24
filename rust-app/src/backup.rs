//! Saved revisions live in the adjacent .bak; legacy plain-text backups remain readable.
use crate::storage::*;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use flate2::{read::GzDecoder, write::GzEncoder, Compression};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
};
const LIMIT: usize = 32;
const MAX_BACKUP: usize = 16 * 1024 * 1024;
#[derive(Serialize, Deserialize)]
struct History {
    #[serde(rename = "$bedrock_ui_history")]
    version: u32,
    head: String,
    snapshots: Vec<Snapshot>,
}
#[derive(Serialize, Deserialize)]
struct Snapshot {
    sha256: String,
    time: String,
    gzip_base64: String,
}
pub fn backup_path(file: &Path) -> PathBuf {
    PathBuf::from(format!("{}.bak", file.display()))
}
fn snapshot(bytes: &[u8]) -> Result<Snapshot> {
    let mut gzip = GzEncoder::new(Vec::new(), Compression::fast());
    io(gzip.write_all(bytes))?;
    Ok(Snapshot {
        sha256: hash(bytes),
        time: now(),
        gzip_base64: B64.encode(io(gzip.finish())?),
    })
}
fn contents(snapshot: &Snapshot) -> Result<Vec<u8>> {
    let compressed = B64
        .decode(&snapshot.gzip_base64)
        .map_err(|_| "Histórico .bak contém dados inválidos.")?;
    let mut bytes = vec![];
    io(GzDecoder::new(compressed.as_slice())
        .take(128 * 1024 * 1024 + 1)
        .read_to_end(&mut bytes))?;
    if bytes.len() > 128 * 1024 * 1024 || hash(&bytes) != snapshot.sha256 {
        return Err("Histórico .bak inválido; o arquivo foi preservado.".into());
    }
    Ok(bytes)
}
fn load(file: &Path) -> Result<History> {
    let path = backup_path(file);
    let bytes = match fs::read(&path) {
        Ok(b) => b,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            return Ok(History {
                version: 1,
                head: String::new(),
                snapshots: vec![],
            })
        }
        Err(e) => return Err(e.to_string()),
    };
    if bytes.len() > 256 * 1024 * 1024 {
        return Err("O backup é grande demais para carregar com segurança.".into());
    }
    if let Ok(value) = serde_json::from_slice::<serde_json::Value>(&bytes) {
        if value.get("$bedrock_ui_history").is_some() {
            let history: History = serde_json::from_value(value)
                .map_err(|_| "Histórico .bak danificado; backup preservado.")?;
            if history.version != 1 || history.snapshots.len() > LIMIT {
                return Err("Versão de histórico .bak não suportada.".into());
            }
            return Ok(history);
        }
    }
    // A .bak from Electron is a verbatim previous file, including BOM/UTF-16.
    Ok(History {
        version: 1,
        head: String::new(),
        snapshots: vec![snapshot(&bytes)?],
    })
}
pub fn record(file: &Path, current: &[u8], next: &[u8]) -> Result<()> {
    let mut history = load(file)?;
    let digest = hash(current);
    if history.snapshots.last().is_none_or(|s| s.sha256 != digest) {
        history.snapshots.push(snapshot(current)?);
    }
    history.head = hash(next);
    while history.snapshots.len() > LIMIT {
        history.snapshots.remove(0);
    }
    let mut bytes = serde_json::to_vec_pretty(&history).map_err(|e| e.to_string())?;
    while bytes.len() > MAX_BACKUP && history.snapshots.len() > 1 {
        history.snapshots.remove(0);
        bytes = serde_json::to_vec_pretty(&history).map_err(|e| e.to_string())?;
    }
    atomic_write(&backup_path(file), &bytes, false)
}
pub fn previous(file: &Path, current: &[u8]) -> Result<Vec<String>> {
    let history = load(file)?;
    let current_hash = hash(current);
    let mut versions = vec![];
    let mut size = 0;
    for entry in history.snapshots.iter().rev() {
        if versions.is_empty() && entry.sha256 == current_hash {
            continue;
        }
        let text = decode(&contents(entry)?);
        if !text.lossless {
            continue;
        }
        if size + text.text.len() > 8 * 1024 * 1024 && !versions.is_empty() {
            break;
        }
        size += text.text.len();
        versions.push(text.text);
    }
    versions.reverse();
    Ok(versions)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn legacy_utf16_backup_is_migrated_without_losing_bytes() {
        let root = tempfile::tempdir().unwrap();
        let file = root.path().join("tela.json");
        let legacy = encode("primeiro 🐟", "utf-16le");
        fs::write(backup_path(&file), &legacy).unwrap();
        record(&file, b"segundo", b"terceiro").unwrap();
        assert_eq!(
            previous(&file, b"terceiro").unwrap(),
            vec!["primeiro 🐟", "segundo"]
        );
        let history = load(&file).unwrap();
        assert_eq!(contents(&history.snapshots[0]).unwrap(), legacy);
    }
    #[test]
    fn reopening_restores_multiple_saved_revisions() {
        let root = tempfile::tempdir().unwrap();
        let file = root.path().join("ui.json");
        record(&file, b"A", b"B").unwrap();
        record(&file, b"B", b"C").unwrap();
        assert_eq!(previous(&file, b"C").unwrap(), vec!["A", "B"]);
    }
    #[test]
    fn history_is_bounded_and_includes_most_recent_version() {
        let root = tempfile::tempdir().unwrap();
        let file = root.path().join("ui.json");
        for i in 0..50 {
            record(
                &file,
                i.to_string().as_bytes(),
                (i + 1).to_string().as_bytes(),
            )
            .unwrap();
        }
        let values = previous(&file, b"50").unwrap();
        assert_eq!(values.len(), 32);
        assert_eq!(values.last().unwrap(), "49");
    }
}
