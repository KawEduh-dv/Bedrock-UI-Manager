use crate::storage::*;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    fs,
    io::Read,
    path::{Path, PathBuf},
    sync::atomic::AtomicBool,
};
#[derive(Default, Serialize, Deserialize, Clone)]
pub struct SavedSources {
    pub roots: Vec<PathBuf>,
    pub archives: HashMap<String, PathBuf>,
}
impl SavedSources {
    pub fn load(data: &Path) -> Self {
        for name in ["crafting-sources.json", "crafting-sources.json.bak"] {
            let file = data.join(name);
            if fs::metadata(&file).is_ok_and(|m| m.len() <= 1024 * 1024) {
                if let Ok(bytes) = fs::read(file) {
                    if let Ok(state) = serde_json::from_slice::<Self>(&bytes) {
                        if state.roots.len() <= 32 && state.archives.len() <= 128 {
                            return state;
                        }
                    }
                }
            }
        }
        Self::default()
    }
    pub fn save(&self, data: &Path) -> Result<()> {
        io(fs::create_dir_all(data))?;
        atomic_write(
            &data.join("crafting-sources.json"),
            &serde_json::to_vec_pretty(self).map_err(|e| e.to_string())?,
            true,
        )
    }
}
pub fn fingerprint(file: &Path, cancel: &AtomicBool) -> Result<String> {
    if io(fs::metadata(file))?.len() > 512 * 1024 * 1024 {
        return Err("Arquivo compactado excede 512 MiB.".into());
    }
    let mut input = io(fs::File::open(file))?;
    let mut hash = Sha256::new();
    let mut buffer = [0u8; 65536];
    loop {
        super::archive::check(cancel)?;
        let count = io(input.read(&mut buffer))?;
        if count == 0 {
            break;
        }
        hash.update(&buffer[..count]);
    }
    Ok(format!("{:x}", hash.finalize()))
}
pub fn reusable(root: &Path, data: &Path) -> bool {
    let base = data.join("crafting-imports");
    let Ok(base) = canonical(base) else {
        return false;
    };
    let Ok(root) = canonical(root) else {
        return false;
    };
    root.is_dir() && root.starts_with(base)
}
pub fn linked_roots(roots: &[PathBuf]) -> Vec<PathBuf> {
    let mut result = roots.to_vec();
    for root in roots {
        if root.join("manifest.json").is_file() {
            let linked = crate::pack_links::discover(root);
            if let Some(links) = linked["links"].as_array() {
                for link in links {
                    if let Some(root) = link["root"].as_str().and_then(|p| canonical(p).ok()) {
                        if !result.contains(&root) {
                            result.push(root);
                        }
                    }
                }
            }
        }
    }
    result
}
