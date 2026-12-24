use crate::storage::*;
use serde_json::{json, Value};
use std::{
    collections::BTreeMap,
    fs,
    io::{Read, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
};
pub fn manifest(name: &str, description: &str) -> Value {
    json!({"format_version":2,"header":{"name":name,"description":description,"uuid":uuid::Uuid::new_v4().to_string(),"version":[1,0,0],"min_engine_version":[1,21,0]},"modules":[{"type":"resources","uuid":uuid::Uuid::new_v4().to_string(),"version":[1,0,0]}],"metadata":{"generated_with":{"bedrock_ui_manager_rust":[env!("CARGO_PKG_VERSION")]}}})
}
pub fn create_pack(parent: &Path, name: &str, description: &str, ui: &str) -> Result<PathBuf> {
    let folder: String = name
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || "_ -".contains(c) {
                c
            } else {
                '_'
            }
        })
        .take(70)
        .collect();
    let folder = folder.trim();
    if folder.is_empty() {
        return Err("Digite um nome para o pack.".into());
    }
    let target = safe_join(parent, folder)?;
    if target.exists() {
        return Err("Já existe uma pasta com esse nome.".into());
    }
    // All creation happens in a staging directory; never expose a half-created pack.
    let stage = io(tempfile::Builder::new()
        .prefix(".bui-pack-")
        .tempdir_in(parent))?;
    io(fs::create_dir(stage.path().join("ui")))?;
    let screen: String = ui
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '_' {
                c.to_ascii_lowercase()
            } else {
                '_'
            }
        })
        .take(60)
        .collect();
    let screen = if screen.is_empty() {
        "minha_tela"
    } else {
        &screen
    };
    let relative = format!("ui/{screen}.json");
    for (file, value) in [
        ("manifest.json".to_owned(), manifest(name, description)),
        ("ui/_ui_defs.json".to_owned(), json!({"ui_defs":[relative]})),
        (
            relative,
            json!({"namespace":screen,"main":{"type":"panel","size":[320,200],"controls":[]}}),
        ),
    ] {
        io(fs::write(
            stage.path().join(file),
            serde_json::to_vec_pretty(&value).map_err(|e| e.to_string())?,
        ))?;
    }
    io(fs::rename(stage.path(), &target))?;
    Ok(target)
}
fn extract_zip(
    reader: impl Read + Seek,
    target: &Path,
    total: &mut u64,
    count: &mut usize,
) -> Result<()> {
    let mut archive = zip::ZipArchive::new(reader).map_err(|e| e.to_string())?;
    *count = count
        .checked_add(archive.len())
        .ok_or("Contagem inválida.")?;
    if *count > 40000 {
        return Err("Arquivo excede 40 mil entradas.".into());
    }
    let mut names = std::collections::HashSet::new();
    for i in 0..archive.len() {
        let entry = archive.by_index(i).map_err(|e| e.to_string())?;
        let name = entry.name().trim_end_matches('/').to_owned();
        if name.is_empty() {
            continue;
        }
        if !names.insert(name.to_lowercase()) {
            return Err("Arquivo contém caminhos duplicados.".into());
        }
        let destination = safe_join(target, &name)?;
        if entry.unix_mode().is_some_and(|m| m & 0o170000 == 0o120000) {
            return Err("Links não são importados.".into());
        }
        *total = total.checked_add(entry.size()).ok_or("Tamanho inválido.")?;
        if entry.size() > 256 * 1024 * 1024 || *total > 1024 * 1024 * 1024 {
            return Err("Arquivo compactado excede os limites de extração.".into());
        }
        if entry.is_dir() {
            io(fs::create_dir_all(&destination))?;
            continue;
        }
        io(fs::create_dir_all(
            destination.parent().ok_or("Entrada inválida.")?,
        ))?;
        let size = entry.size();
        let mut f = io(fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(destination))?;
        if io(std::io::copy(&mut entry.take(size + 1), &mut f))? != size {
            return Err("Tamanho da entrada não corresponde ao declarado.".into());
        }
    }
    Ok(())
}
pub fn import_archive(
    file: &Path,
    imports: &Path,
) -> Result<(PathBuf, Vec<PathBuf>, Vec<PathBuf>)> {
    import_archive_file(io(fs::File::open(file))?, imports)
}

pub(crate) fn import_archive_file(
    mut file: fs::File,
    imports: &Path,
) -> Result<(PathBuf, Vec<PathBuf>, Vec<PathBuf>)> {
    if io(file.metadata())?.len() > 1024 * 1024 * 1024 {
        return Err("Arquivo maior que 1 GiB.".into());
    }
    io(file.seek(SeekFrom::Start(0)))?;
    io(fs::create_dir_all(imports))?;
    let stage = io(tempfile::Builder::new()
        .prefix("import-")
        .tempdir_in(imports))?;
    let (mut total, mut count) = (0, 0);
    extract_zip(file, stage.path(), &mut total, &mut count)?;
    let nested: Vec<_> = scan(stage.path(), true)?
        .iter()
        .filter_map(|f| f["path"].as_str())
        .filter(|p| {
            ["mcpack", "zip"].contains(
                &Path::new(p)
                    .extension()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_lowercase()
                    .as_str(),
            )
        })
        .map(PathBuf::from)
        .collect();
    for (i, nested) in nested.iter().enumerate().take(20) {
        let target = stage.path().join(format!("nested-{i}"));
        io(fs::create_dir(&target))?;
        extract_zip(io(fs::File::open(nested))?, &target, &mut total, &mut count)?;
    }
    let mut resources = Vec::new();
    let mut behaviors = Vec::new();
    for file in scan(stage.path(), true)? {
        let p = PathBuf::from(file["path"].as_str().ok_or("Entrada inválida.")?);
        if p.file_name().unwrap_or_default() != "manifest.json" {
            continue;
        }
        let manifest = parse_json(&io(fs::read_to_string(&p))?)?;
        let modules = manifest["modules"]
            .as_array()
            .ok_or("Manifest sem módulos.")?;
        let relative = p
            .parent()
            .ok_or("Manifest inválido.")?
            .strip_prefix(stage.path())
            .map_err(|e| e.to_string())?
            .to_path_buf();
        if modules.iter().any(|v| v["type"] == "resources") {
            resources.push(relative.clone());
        }
        if modules
            .iter()
            .any(|v| v["type"] == "data" || v["type"] == "script")
        {
            behaviors.push(relative);
        }
    }
    if resources.is_empty() && behaviors.is_empty() {
        if stage.path().join("ui").is_dir() {
            resources.push(PathBuf::new());
        } else {
            return Err("Nenhum resource pack ou behavior pack encontrado.".into());
        }
    }
    let destination = imports.join(uuid::Uuid::new_v4().to_string());
    io(fs::rename(stage.path(), &destination))?;
    Ok((
        destination.clone(),
        resources.into_iter().map(|p| destination.join(p)).collect(),
        behaviors.into_iter().map(|p| destination.join(p)).collect(),
    ))
}
pub fn export_entries(store: &Store, request: &Value) -> Result<BTreeMap<String, Vec<u8>>> {
    let mut entries = BTreeMap::new();
    let mut total = 0u64;
    let root = if request["project"].is_string() {
        Some(store.writable_root(request)?)
    } else {
        None
    };
    let files = request["files"].as_array().cloned().unwrap_or_default();
    if files.is_empty() {
        if let Some(root) = &root {
            let mount = store
                .sources
                .get(root)
                .and_then(|v| v["mount"].as_str())
                .unwrap_or_default();
            for file in scan(root, true)? {
                let file_path = PathBuf::from(file["path"].as_str().ok_or("Entrada inválida.")?);
                let rel = file["relative"].as_str().ok_or("Entrada inválida.")?;
                let relative = if mount.is_empty() {
                    rel.to_owned()
                } else {
                    format!("{mount}/{rel}")
                };
                if rel.ends_with(".bak") {
                    continue;
                }
                let ext = file_path
                    .extension()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_lowercase();
                let pack_file = !relative.split('/').any(|p| p.starts_with('.'))
                    && [
                        "json", "jsonc", "png", "jpg", "jpeg", "tga", "lang", "ogg", "fsb", "wav",
                        "mp3", "hdr", "ttf", "otf", "material", "bin",
                    ]
                    .contains(&ext.as_str());
                if !pack_file && request["includeOutside"] != true {
                    continue;
                }
                let size = io(fs::metadata(&file_path))?.len();
                total += size;
                if size > 256 * 1024 * 1024 || total > 768 * 1024 * 1024 {
                    return Err("Recurso maior que 256 MiB.".into());
                }
                entries.insert(relative, io(fs::read(file_path))?);
            }
        }
    } else {
        if files.len() > 40000 {
            return Err("Exportação excede 40 mil entradas.".into());
        }
        for file in files {
            let relative = file["relative"]
                .as_str()
                .ok_or("Recurso sem caminho relativo.")?;
            safe_join(&store.data, relative)?;
            let bytes = if let Some(text) = file["text"].as_str() {
                text.as_bytes().to_vec()
            } else {
                let source = store.authorized(Path::new(
                    file["path"].as_str().ok_or("Recurso sem origem.")?,
                ))?;
                let size = io(fs::metadata(&source))?.len();
                if size > 256 * 1024 * 1024 {
                    return Err("Recurso maior que 256 MiB.".into());
                }
                if store.sources.values().any(|s| {
                    s["role"] == "vanilla"
                        && source.starts_with(s["root"].as_str().unwrap_or_default())
                }) {
                    return Err("Recurso vanilla sem edição permanece dependência externa.".into());
                }
                io(fs::read(source))?
            };
            total += bytes.len() as u64;
            if total > 768 * 1024 * 1024 {
                return Err("Exportação excede 768 MiB.".into());
            }
            if entries
                .keys()
                .any(|key: &String| key.eq_ignore_ascii_case(relative))
            {
                return Err("Conflito de caminhos na exportação.".into());
            }
            if entries.insert(relative.to_owned(), bytes).is_some() {
                return Err("Conflito de caminhos na exportação.".into());
            }
        }
    }
    if let Some(changes) = request["changes"].as_array() {
        for change in changes {
            let root = root.as_ref().ok_or("Alteração sem projeto.")?;
            let source = store.authorized(Path::new(
                change["path"].as_str().ok_or("Arquivo inválido.")?,
            ))?;
            let relative = source
                .strip_prefix(root)
                .map_err(|_| "Alteração fora do projeto.")?
                .to_string_lossy()
                .replace('\\', "/");
            let mount = store
                .sources
                .get(root)
                .and_then(|v| v["mount"].as_str())
                .unwrap_or_default();
            let relative = if mount.is_empty() {
                relative
            } else {
                format!("{mount}/{relative}")
            };
            entries.insert(
                relative,
                change["text"]
                    .as_str()
                    .ok_or("Texto inválido.")?
                    .as_bytes()
                    .to_vec(),
            );
        }
    }
    if !entries.contains_key("manifest.json") {
        entries.insert(
            "manifest.json".into(),
            serde_json::to_vec_pretty(&manifest(
                request["title"].as_str().unwrap_or("Minha UI"),
                "Interface exportada pelo Bedrock UI Manager",
            ))
            .map_err(|e| e.to_string())?,
        );
    }
    let manifest =
        parse_json(&decode(entries.get("manifest.json").ok_or("Manifest ausente.")?).text)?;
    if !manifest["modules"]
        .as_array()
        .is_some_and(|rows| rows.iter().any(|v| v["type"] == "resources"))
    {
        return Err("O projeto não é um resource pack.".into());
    }
    let mut ui = vec![];
    for (relative, bytes) in &entries {
        if relative.starts_with("ui/")
            && (relative.ends_with(".json") || relative.ends_with(".jsonc"))
        {
            let data = parse_json(&decode(bytes).text).map_err(|e| format!("{relative}: {e}"))?;
            if !relative.ends_with("_ui_defs.json")
                && !relative.ends_with("_global_variables.json")
                && data["namespace"].is_string()
            {
                ui.push(relative.clone());
            }
        }
    }
    if let Some(required) = request["uiFiles"].as_array() {
        for file in required {
            if !file.as_str().is_some_and(|f| entries.contains_key(f)) {
                return Err("Definição UI ausente na exportação.".into());
            }
        }
    }
    let mut catalog = if let Some(bytes) = entries.get("ui/_ui_defs.json") {
        parse_json(&decode(bytes).text)?
    } else {
        json!({"ui_defs":[]})
    };
    let definitions = catalog["ui_defs"]
        .as_array_mut()
        .ok_or("_ui_defs precisa conter uma lista ui_defs.")?;
    let mut additions = vec![];
    for file in ui {
        let vanilla = store
            .sources
            .values()
            .filter(|s| s["role"] == "vanilla")
            .filter_map(|s| s["files"].as_array())
            .flatten()
            .any(|f| {
                f["relative"]
                    .as_str()
                    .is_some_and(|r| r.eq_ignore_ascii_case(&file))
            });
        if !vanilla
            && !definitions
                .iter()
                .any(|v| v.as_str().is_some_and(|r| r.eq_ignore_ascii_case(&file)))
        {
            definitions.push(json!(&file));
            additions.push(file);
        }
    }
    if !additions.is_empty() {
        let bytes = if let Some(bytes) = entries.get("ui/_ui_defs.json") {
            crate::catalog::append_ui_definitions(bytes, &additions)?
        } else {
            serde_json::to_vec_pretty(&catalog).map_err(|e| e.to_string())?
        };
        entries.insert("ui/_ui_defs.json".into(), bytes);
    }
    if entries.values().map(|v| v.len() as u64).sum::<u64>() > 1024 * 1024 * 1024 {
        return Err("Exportação excede 1 GiB.".into());
    }
    Ok(entries)
}
pub fn zip_bytes(entries: &BTreeMap<String, Vec<u8>>) -> Result<Vec<u8>> {
    let mut writer = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    for (name, bytes) in entries {
        writer
            .start_file(
                name,
                zip::write::SimpleFileOptions::default()
                    .compression_method(zip::CompressionMethod::Deflated),
            )
            .map_err(|e| e.to_string())?;
        io(writer.write_all(bytes))?;
    }
    Ok(writer.finish().map_err(|e| e.to_string())?.into_inner())
}
