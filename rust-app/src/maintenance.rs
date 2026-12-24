use crate::storage::*;
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
};
const MARKER: &str = "reset-request.json";
pub fn preview(data: &Path) -> Result<Value> {
    Ok(
        json!({"removes":["Bibliotecas vanilla baixadas","Configurações e layout","Caches e lista de recentes"],"preserves":["Arquivos JSON e .bak dos projetos","Cópias de packs em imports","Backup dos rascunhos e biblioteca pessoal"],"imports":path_string(&data.join("imports")),"backups":path_string(&data.join("reset-backups"))}),
    )
}
pub fn request(data: &Path) -> Result<()> {
    io(fs::create_dir_all(data))?;
    atomic_write(
        &data.join(MARKER),
        &serde_json::to_vec(&json!({"id":uuid::Uuid::new_v4().to_string()}))
            .map_err(|e| e.to_string())?,
        false,
    )
}
pub fn browser_profile(data: &Path) -> PathBuf {
    let generation = fs::read_to_string(data.join("browser-generation.txt"))
        .ok()
        .filter(|s| uuid::Uuid::parse_str(s).is_ok());
    data.join(generation.map_or("webview".to_owned(), |s| format!("webview-{s}")))
}
fn erase_owned_cache(path: &Path) -> Result<()> {
    let metadata = io(fs::symlink_metadata(path))?;
    if metadata.file_type().is_symlink() {
        return if metadata.is_dir() {
            io(fs::remove_dir(path))
        } else {
            io(fs::remove_file(path))
        };
    }
    if metadata.is_dir() {
        for entry in io(fs::read_dir(path))? {
            erase_owned_cache(&io(entry)?.path())?;
        }
        io(fs::remove_dir(path))
    } else {
        io(fs::remove_file(path))
    }
}
pub fn apply_pending(data: &Path) -> Result<Option<Value>> {
    let request = match fs::read(data.join(MARKER)) {
        Ok(b) => b,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(e.to_string()),
    };
    let value: Value = serde_json::from_slice(&request).map_err(|e| e.to_string())?;
    let id = value["id"]
        .as_str()
        .filter(|s| uuid::Uuid::parse_str(s).is_ok())
        .ok_or("Pedido de restauração inválido.")?;
    let base = canonical(data)?;
    let backup = safe_join(&base, &format!("reset-backups/{id}"))?;
    io(fs::create_dir_all(&backup))?;
    // Copies of imported projects stay at the same paths. Only settings/drafts are archived.
    for name in [
        "resource-sources.json",
        "recent-files.json",
        "editor-library.json",
        "external-editor.json",
        "crafting-sources.json",
        "crafting-sources.json.bak",
        "crafting-presets.json",
        "recovery",
        "fonts",
    ] {
        let source = safe_join(&base, name)?;
        let dest = backup.join(name);
        if source.exists() && !dest.exists() {
            io(fs::rename(&source, dest))?;
        }
    }
    let vanilla = safe_join(&base, "vanilla")?;
    if vanilla.exists() {
        erase_owned_cache(&vanilla)?;
    }
    atomic_write(&base.join("browser-generation.txt"), id.as_bytes(), false)?;
    let result = json!({"id":id,"backup":path_string(&backup),"imports":path_string(&base.join("imports")),"previousBrowserProfile":"webview e gerações anteriores preservados no perfil","completed":now(),"pid":std::process::id()});
    atomic_write(
        &backup.join("preserved.json"),
        &serde_json::to_vec_pretty(&result).map_err(|e| e.to_string())?,
        false,
    )?;
    atomic_write(
        &base.join("last-reset.json"),
        &serde_json::to_vec_pretty(&result).map_err(|e| e.to_string())?,
        false,
    )?;
    io(fs::remove_file(base.join(MARKER)))?;
    Ok(Some(result))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reset_removes_vanilla_and_keeps_projects_backups_imports_and_drafts() {
        let dir = tempfile::tempdir().unwrap();
        let data = dir.path().join("profile");
        fs::create_dir_all(data.join("vanilla/lib/ui")).unwrap();
        fs::write(data.join("vanilla/lib/ui/base.json"), "vanilla").unwrap();
        fs::create_dir_all(data.join("imports/pack/ui")).unwrap();
        fs::write(data.join("imports/pack/ui/tela.json"), "project").unwrap();
        fs::write(data.join("imports/pack/ui/tela.json.bak"), "backup").unwrap();
        fs::create_dir(data.join("recovery")).unwrap();
        fs::write(data.join("recovery/draft.json"), "draft").unwrap();
        fs::write(data.join("resource-sources.json"), "{}").unwrap();
        fs::write(data.join("crafting-sources.json"), "{}").unwrap();
        fs::write(data.join("crafting-sources.json.bak"), "source backup").unwrap();
        fs::create_dir_all(data.join("crafting-imports/source/packs")).unwrap();
        fs::write(
            data.join("crafting-imports/source/packs/recipe.json"),
            "preserved recipe",
        )
        .unwrap();
        let outside = dir.path().join("original.json");
        fs::write(&outside, "original").unwrap();
        request(&data).unwrap();
        let receipt = apply_pending(&data).unwrap().unwrap();
        assert!(!data.join("vanilla").exists());
        assert!(!data.join("resource-sources.json").exists());
        assert!(!data.join("crafting-sources.json").exists());
        assert!(!data.join("crafting-sources.json.bak").exists());
        assert!(Path::new(receipt["backup"].as_str().unwrap())
            .join("crafting-sources.json")
            .is_file());
        assert_eq!(
            fs::read_to_string(data.join("crafting-imports/source/packs/recipe.json")).unwrap(),
            "preserved recipe"
        );
        assert_eq!(
            fs::read_to_string(data.join("imports/pack/ui/tela.json")).unwrap(),
            "project"
        );
        assert_eq!(
            fs::read_to_string(data.join("imports/pack/ui/tela.json.bak")).unwrap(),
            "backup"
        );
        assert_eq!(
            fs::read_to_string(
                Path::new(receipt["backup"].as_str().unwrap()).join("recovery/draft.json")
            )
            .unwrap(),
            "draft"
        );
        assert_eq!(fs::read_to_string(outside).unwrap(), "original");
        assert_ne!(browser_profile(&data), data.join("webview"));
        assert!(apply_pending(&data).unwrap().is_none());
    }
}
