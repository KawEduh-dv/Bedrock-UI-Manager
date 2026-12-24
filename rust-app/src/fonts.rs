//! User-local font acquisition; never registers fonts globally or changes game files.
use crate::storage::*;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FontEntry {
    pub file: String,
    pub family: String,
    pub alias: Option<String>,
    pub sha256: String,
    pub bytes: u64,
    pub score: i32,
}

pub fn identify(bytes: &[u8], filename: &str) -> Result<(String, Option<String>, i32)> {
    if bytes.len() > 32 * 1024 * 1024 {
        return Err("Fonte maior que 32 MiB.".into());
    }
    let mut names = vec![filename.to_owned()];
    let family = if bytes.starts_with(b"wOFF") || bytes.starts_with(b"wOF2") {
        if bytes.len() < 48
            || u32::from_be_bytes(bytes[8..12].try_into().map_err(|_| "Cabeçalho inválido.")?)
                as usize
                != bytes.len()
            || u32::from_be_bytes(
                bytes[16..20]
                    .try_into()
                    .map_err(|_| "Cabeçalho inválido.")?,
            ) > 128 * 1024 * 1024
        {
            return Err("Cabeçalho WOFF inválido.".into());
        }
        filename.split('.').next().unwrap_or(filename).to_owned()
    } else {
        let face = ttf_parser::Face::parse(bytes, 0).map_err(|_| "Fonte TTF/OTF inválida.")?;
        let mut family = None;
        for name in face.names() {
            if let Some(text) = name.to_string() {
                if name.name_id == 1 || name.name_id == 16 {
                    family = Some(text.clone());
                }
                names.push(text);
            }
        }
        family.ok_or("Fonte sem nome de família.")?
    };
    let normalized: String = names
        .join(" ")
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect();
    let alias = [
        ("minecraftseven", "MinecraftSeven"),
        ("minecraftfive", "MinecraftFive"),
        ("minecraftten", "MinecraftTen"),
    ]
    .into_iter()
    .find(|(key, _)| normalized.contains(key))
    .map(|(_, name)| name.to_owned());
    let lower = filename.to_lowercase();
    let score = if lower.contains("bold") || lower.contains("italic") {
        -100
    } else if lower.contains("v4") {
        100
    } else if lower.contains("v3") {
        90
    } else if lower.contains("pixel-perfect") {
        80
    } else if lower.contains("v2") {
        70
    } else {
        50
    };
    Ok((family, alias, score))
}

#[cfg(windows)]
fn installed_roots() -> Vec<(String, PathBuf)> {
    use std::os::windows::process::CommandExt;
    let result=std::process::Command::new("powershell.exe").args(["-NoProfile","-NonInteractive","-Command","@(Get-AppxPackage -Name *Minecraft* | Where-Object {$_.Name -match 'MinecraftUWP|MinecraftWindowsBeta'} | Select-Object Name,Version,InstallLocation) | ConvertTo-Json -Compress"]).creation_flags(0x08000000).output();
    let Ok(result) = result else { return vec![] };
    let value: Value = serde_json::from_slice(&result.stdout).unwrap_or(Value::Null);
    let rows = if value.is_array() {
        value.as_array().cloned().unwrap_or_default()
    } else {
        vec![value]
    };
    let mut rows = rows
        .into_iter()
        .filter_map(|r| {
            Some((
                r["Name"].as_str()? != "Microsoft.MinecraftUWP",
                r["Version"].as_str()?.to_owned(),
                PathBuf::from(r["InstallLocation"].as_str()?),
            ))
        })
        .collect::<Vec<_>>();
    rows.sort_by(|a, b| {
        let version = |v: &str| {
            v.split('.')
                .filter_map(|x| x.parse::<u32>().ok())
                .collect::<Vec<_>>()
        };
        a.0.cmp(&b.0)
            .then_with(|| version(&b.1).cmp(&version(&a.1)))
    });
    rows.into_iter()
        .map(|(_, version, path)| (version, path))
        .collect()
}
#[cfg(not(windows))]
fn installed_roots() -> Vec<(String, PathBuf)> {
    vec![]
}

pub fn synchronize(data: &Path) -> Result<Value> {
    let folder = data.join("fonts/automatic");
    io(fs::create_dir_all(&folder))?;
    let manifest = folder.join("index.json");
    let previous: Value = fs::read(&manifest)
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or(Value::Null);
    if std::env::var_os("BUI_FONT_SOURCE").is_none()
        && previous["selectionVersion"] == 2
        && fs::metadata(&manifest)
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.elapsed().ok())
            .is_some_and(|age| age < std::time::Duration::from_secs(600))
        && previous["files"].as_array().is_some_and(|files| {
            !files.is_empty()
                && files.iter().all(|f| {
                    f["file"]
                        .as_str()
                        .is_some_and(|name| folder.join(name).is_file())
                })
        })
    {
        return Ok(previous);
    }
    let mut roots = if let Some(root) = std::env::var_os("BUI_FONT_SOURCE") {
        vec![("custom".into(), PathBuf::from(root))]
    } else {
        installed_roots()
    };
    roots.retain(|(_, root)| root.exists());
    let mut candidates = vec![];
    for (version, root) in &roots {
        for relative in [
            "data/gui/dist/hbui/fonts",
            "data/resource_packs/vanilla/font",
            "data/font",
            "",
        ] {
            let dir = root.join(relative);
            if let Ok(entries) = fs::read_dir(&dir) {
                for entry in entries.flatten().take(256) {
                    let p = entry.path();
                    if entry.file_type().is_ok_and(|t| t.is_file())
                        && ["ttf", "otf", "woff", "woff2"].contains(
                            &p.extension()
                                .unwrap_or_default()
                                .to_string_lossy()
                                .to_lowercase()
                                .as_str(),
                        )
                    {
                        // Only one installed version is used, avoiding old duplicate font sets.
                        candidates.push((version.clone(), p));
                    }
                }
            }
        }
        if !candidates.is_empty() {
            break;
        }
    }
    let identity=json!(candidates.iter().map(|(v,p)|json!({"version":v,"path":path_string(p),"size":fs::metadata(p).map(|m|m.len()).unwrap_or_default(),"modified":fs::metadata(p).and_then(|m|m.modified()).ok().and_then(|t|t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d|d.as_nanos().to_string())})).collect::<Vec<_>>());
    if previous["identity"] == identity
        && previous["files"].as_array().is_some_and(|files| {
            files
                .iter()
                .all(|f| f["file"].as_str().is_some_and(|p| folder.join(p).exists()))
        })
    {
        return Ok(previous);
    }
    let mut files = vec![];
    let mut rejected = vec![];
    let mut total = 0u64;
    for (_, file) in &candidates {
        let size = io(fs::metadata(file))?.len();
        total += size;
        if size > 32 * 1024 * 1024 || total > 128 * 1024 * 1024 {
            rejected.push(path_string(file));
            continue;
        }
        let bytes = io(fs::read(file))?;
        let name = file.file_name().unwrap_or_default().to_string_lossy();
        match identify(&bytes, &name) {
            Ok((family, alias, score)) => {
                let digest = hash(&bytes);
                let cached = format!(
                    "{}.{}",
                    &digest[..24],
                    file.extension().unwrap_or_default().to_string_lossy()
                );
                let target = folder.join(&cached);
                if !target.exists() {
                    atomic_write(&target, &bytes, false)?;
                }
                files.push(FontEntry {
                    file: cached,
                    family,
                    alias,
                    sha256: digest,
                    bytes: size,
                    score,
                });
            }
            Err(_) => rejected.push(name.into_owned()),
        }
    }
    // Offline fallback retains previously acquired fonts if the game was uninstalled.
    if files.is_empty() && !previous.is_null() {
        return Ok(previous);
    }
    let result = json!({"selectionVersion":2,"identity":identity,"files":files,"source":"installed-game","gameVersion":roots.first().map(|r|&r.0),"updated":now(),"rejected":rejected});
    atomic_write(
        &manifest,
        &serde_json::to_vec_pretty(&result).map_err(|e| e.to_string())?,
        false,
    )?;
    Ok(result)
}

pub fn selected_fonts(index: &Value) -> Result<Vec<FontEntry>> {
    let files: Vec<FontEntry> = serde_json::from_value(index["files"].clone()).unwrap_or_default();
    let mut selected = vec![];
    for family in ["MinecraftSeven", "MinecraftFive", "MinecraftTen"] {
        if let Some(font) = files
            .iter()
            .filter(|f| f.alias.as_deref() == Some(family))
            .max_by_key(|f| f.score)
        {
            selected.push(font.clone());
        }
    }
    Ok(selected)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn invalid_font_and_broken_woff_are_rejected() {
        assert!(identify(b"not a font", "MinecraftSeven.ttf").is_err());
        assert!(identify(b"wOF2", "MinecraftFive.woff2").is_err());
    }
    #[test]
    fn latest_regular_variants_have_priority() {
        let rows = vec![
            FontEntry {
                file: "old".into(),
                family: "Five".into(),
                alias: Some("MinecraftFive".into()),
                sha256: "a".into(),
                bytes: 1,
                score: 50,
            },
            FontEntry {
                file: "v3".into(),
                family: "Five".into(),
                alias: Some("MinecraftFive".into()),
                sha256: "b".into(),
                bytes: 1,
                score: 90,
            },
            FontEntry {
                file: "bold".into(),
                family: "Five".into(),
                alias: Some("MinecraftFive".into()),
                sha256: "c".into(),
                bytes: 1,
                score: -100,
            },
        ];
        assert_eq!(
            selected_fonts(&json!({"files":rows})).unwrap()[0].file,
            "v3"
        );
    }
}
