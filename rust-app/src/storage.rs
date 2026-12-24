use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::{HashMap, HashSet},
    fs,
    io::Write,
    path::{Component, Path, PathBuf},
};

use base64::{engine::general_purpose::STANDARD as B64, Engine};

#[cfg(any(feature = "desktop", all(target_os = "android", feature = "mobile")))]
pub(crate) fn palette_export(request: &Value) -> Result<(&str, Vec<u8>)> {
    let format = request["format"]
        .as_str()
        .filter(|f| matches!(*f, "gpl" | "json" | "png"))
        .ok_or("Escolha o formato GPL, JSON ou PNG.")?;
    let text = request["text"]
        .as_str()
        .filter(|text| !text.is_empty() && text.len() <= 65_536)
        .ok_or("Paleta vazia ou maior que 64 KiB.")?;
    let bytes = if format == "png" {
        let encoded = text
            .strip_prefix("data:image/png;base64,")
            .ok_or("Imagem de paleta inválida.")?;
        let bytes = B64
            .decode(encoded)
            .map_err(|_| "Imagem de paleta inválida.")?;
        let reader =
            image::ImageReader::with_format(std::io::Cursor::new(&bytes), image::ImageFormat::Png);
        let (width, height) = reader
            .into_dimensions()
            .map_err(|_| "Imagem de paleta inválida.")?;
        if width == 0 || height == 0 || width > 256 || height > 256 {
            return Err("O PNG exportado deve ter até 256 × 256 pixels.".into());
        }
        bytes
    } else {
        text.as_bytes().to_vec()
    };
    Ok((format, bytes))
}

pub(crate) fn image_data(file: &Path, bytes: &[u8]) -> Result<String> {
    if bytes.len() > 32 * 1024 * 1024 {
        return Err("Imagem maior que 32 MB.".into());
    }
    let ext = file
        .extension()
        .unwrap_or_default()
        .to_string_lossy()
        .to_lowercase();
    let (mime, encoded) = if ext == "tga" {
        let image = image::load_from_memory_with_format(bytes, image::ImageFormat::Tga)
            .map_err(|e| e.to_string())?;
        let mut png = std::io::Cursor::new(Vec::new());
        image
            .write_to(&mut png, image::ImageFormat::Png)
            .map_err(|e| e.to_string())?;
        ("png", png.into_inner())
    } else if ["png", "jpg", "jpeg"].contains(&ext.as_str()) {
        (if ext == "png" { "png" } else { "jpeg" }, bytes.to_vec())
    } else {
        return Err("Formato de imagem inválido.".into());
    };
    Ok(format!("data:image/{mime};base64,{}", B64.encode(encoded)))
}

pub type Result<T> = std::result::Result<T, String>;
pub fn io<T>(r: std::io::Result<T>) -> Result<T> {
    r.map_err(|e| e.to_string())
}
pub fn path_string(p: &Path) -> String {
    p.to_string_lossy()
        .strip_prefix(r"\\?\")
        .unwrap_or(&p.to_string_lossy())
        .to_owned()
}
pub fn canonical(p: impl AsRef<Path>) -> Result<PathBuf> {
    io(fs::canonicalize(p)).map(|p| PathBuf::from(path_string(&p)))
}
pub fn hash(data: &[u8]) -> String {
    format!("{:x}", Sha256::digest(data))
}
pub fn now() -> String {
    time::OffsetDateTime::now_utc()
        .format(&time::format_description::well_known::Rfc3339)
        .unwrap_or_default()
}
pub fn parse_json(text: &str) -> Result<Value> {
    let text = text.trim_start_matches('\u{feff}');
    serde_json::from_str(text)
        .or_else(|_| json5::from_str(text).map_err(|e| format!("JSON inválido: {e}")))
}

#[derive(Debug, Clone)]
pub struct Text {
    pub text: String,
    pub encoding: &'static str,
    pub lossless: bool,
}
pub fn decode(data: &[u8]) -> Text {
    if data.starts_with(&[0xff, 0xfe]) || data.starts_with(&[0xfe, 0xff]) {
        let little = data[0] == 0xff;
        let words: Vec<u16> = data[2..]
            .as_chunks::<2>()
            .0
            .iter()
            .map(|b| {
                if little {
                    u16::from_le_bytes([b[0], b[1]])
                } else {
                    u16::from_be_bytes([b[0], b[1]])
                }
            })
            .collect();
        let decoded = String::from_utf16(&words);
        Text {
            lossless: decoded.is_ok() && data.len().is_multiple_of(2),
            text: decoded.unwrap_or_else(|_| String::from_utf16_lossy(&words)),
            encoding: if little { "utf-16le" } else { "utf-16be" },
        }
    } else {
        let bom = data.starts_with(&[0xef, 0xbb, 0xbf]);
        let bytes = if bom { &data[3..] } else { data };
        let text = String::from_utf8(bytes.to_vec());
        Text {
            lossless: text.is_ok(),
            text: text.unwrap_or_else(|_| String::from_utf8_lossy(bytes).into_owned()),
            encoding: if bom { "utf-8-bom" } else { "utf-8" },
        }
    }
}
pub fn encode(text: &str, encoding: &str) -> Vec<u8> {
    match encoding {
        "utf-16le" | "utf-16be" => {
            let little = encoding == "utf-16le";
            let mut out = if little {
                vec![0xff, 0xfe]
            } else {
                vec![0xfe, 0xff]
            };
            for unit in text.encode_utf16() {
                out.extend(if little {
                    unit.to_le_bytes()
                } else {
                    unit.to_be_bytes()
                });
            }
            out
        }
        "utf-8-bom" => [&[0xef, 0xbb, 0xbf][..], text.as_bytes()].concat(),
        _ => text.as_bytes().to_vec(),
    }
}
// Reject platform aliases, traversal, ADS and links, including existing ancestors.
pub fn safe_join(root: &Path, relative: &str) -> Result<PathBuf> {
    if relative.is_empty() || relative.contains(['\\', ':', '\0']) {
        return Err("Caminho relativo inválido.".into());
    }
    let rel = Path::new(relative);
    if rel.components().any(|c| !matches!(c, Component::Normal(_))) {
        return Err("Caminho fora do pack.".into());
    }
    let mut target = root.to_path_buf();
    for part in rel.components() {
        let name = part.as_os_str().to_string_lossy();
        if name.ends_with(['.', ' ']) {
            return Err("Nome de arquivo inválido.".into());
        }
        target.push(part);
        if fs::symlink_metadata(&target).is_ok_and(|m| m.file_type().is_symlink()) {
            return Err("Destino atravessa um link.".into());
        }
        if target.exists() && !canonical(&target)?.starts_with(canonical(root)?) {
            return Err("Destino externo ao pack.".into());
        }
    }
    Ok(target)
}
pub fn atomic_write(file: &Path, bytes: &[u8], backup: bool) -> Result<()> {
    let parent = file.parent().ok_or("Destino sem pasta.")?;
    let mut tmp = io(tempfile::Builder::new().prefix(".bui-").tempfile_in(parent))?;
    io(tmp.write_all(bytes))?;
    io(tmp.as_file().sync_all())?;
    if backup && file.exists() {
        let bak = PathBuf::from(format!("{}.bak", file.display()));
        io(fs::copy(file, bak))?;
    }
    tmp.persist(file).map_err(|e| e.to_string())?;
    Ok(())
}
pub fn atomic_save(file: &Path, text: &str, expected: Option<&str>, fresh: bool) -> Result<Value> {
    let current = match fs::read(file) {
        Ok(v) => Some(v),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
        Err(e) => return Err(e.to_string()),
    };
    let decoded = current.as_ref().map(|v| decode(v));
    if expected.is_some() && decoded.as_ref().map(|v| v.text.as_str()) != expected {
        return Ok(
            json!({"conflict":true,"path":path_string(file),"name":file.file_name().unwrap_or_default().to_string_lossy(),"exists":current.is_some(),"text":decoded.as_ref().map(|v|&v.text),"sha256":current.as_ref().map(|v|hash(v))}),
        );
    }
    if !fresh && decoded.as_ref().is_some_and(|v| !v.lossless) {
        return Err("Codificação inválida. Exporte uma cópia UTF-8.".into());
    }
    let encoding = if fresh {
        "utf-8"
    } else {
        decoded.as_ref().map_or("utf-8", |v| v.encoding)
    };
    let next = encode(text, encoding);
    if let Some(previous) = &current {
        crate::backup::record(file, previous, &next)?;
    }
    atomic_write(file, &next, false)?;
    Ok(
        json!({"path":path_string(file),"name":file.file_name().unwrap_or_default().to_string_lossy(),"text":text,"backupFailed":false}),
    )
}
pub fn scan(root: &Path, all: bool) -> Result<Vec<Value>> {
    fn visit(root: &Path, dir: &Path, all: bool, out: &mut Vec<Value>, depth: usize) -> Result<()> {
        if depth > 64 {
            return Err("Pack excede a profundidade máxima.".into());
        }
        for entry in io(fs::read_dir(dir))? {
            let entry = io(entry)?;
            let file = entry.path();
            let kind = io(entry.file_type())?;
            if kind.is_symlink()
                || [".git", "node_modules"].contains(&entry.file_name().to_string_lossy().as_ref())
            {
                continue;
            }
            if kind.is_dir() {
                visit(root, &file, all, out, depth + 1)?;
            } else if kind.is_file() {
                let ext = file
                    .extension()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_lowercase();
                if all
                    || ["json", "jsonc", "png", "jpg", "jpeg", "tga", "lang"]
                        .contains(&ext.as_str())
                {
                    let relative = file
                        .strip_prefix(root)
                        .map_err(|e| e.to_string())?
                        .to_string_lossy()
                        .replace('\\', "/");
                    out.push(json!({"path":path_string(&file),"relative":relative,"image":(["png","jpg","jpeg","tga"].contains(&ext.as_str()))}));
                    if out.len() > 40000 {
                        return Err("Pasta excede 40 mil arquivos.".into());
                    }
                }
            }
        }
        Ok(())
    }
    let mut out = Vec::new();
    visit(root, root, all, &mut out, 0)?;
    out.sort_by_key(|v| v["relative"].as_str().unwrap_or_default().to_owned());
    Ok(out)
}

fn vanilla_source_label(root: &Path, fallback: &str) -> String {
    let fallback = if fallback.starts_with("library-") {
        "Biblioteca Vanilla"
    } else {
        fallback
    };
    let index = root.join("library-index.json");
    if !fs::metadata(&index).is_ok_and(|entry| entry.len() <= 4_000_000) {
        return fallback.to_owned();
    }
    let Ok(bytes) = fs::read(index) else {
        return fallback.to_owned();
    };
    let Ok(metadata) = serde_json::from_slice::<Value>(&bytes) else {
        return fallback.to_owned();
    };
    let label = metadata
        .pointer("/official/tag")
        .and_then(Value::as_str)
        .filter(|_| {
            metadata
                .pointer("/official/repository")
                .and_then(Value::as_str)
                == Some("Mojang/bedrock-samples")
        })
        .map(|tag| format!("Bedrock Samples {tag}"))
        .or_else(|| {
            metadata
                .get("label")
                .and_then(Value::as_str)
                .map(str::to_owned)
        });
    label
        .filter(|value| {
            !value.is_empty() && value.len() <= 80 && !value.chars().any(char::is_control)
        })
        .unwrap_or_else(|| fallback.to_owned())
}

pub struct Store {
    pub data: PathBuf,
    pub allowed: HashSet<PathBuf>,
    pub readonly: HashSet<PathBuf>,
    pub sources: HashMap<PathBuf, Value>,
    pub parents: HashSet<PathBuf>,
    pub settings: Value,
    pub recents: Vec<Value>,
}

impl Store {
    pub fn new(data: PathBuf) -> Result<Self> {
        io(fs::create_dir_all(&data))?;
        let load = |name: &str, default: Value| -> Value {
            fs::read_to_string(data.join(name))
                .ok()
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or(default)
        };
        let settings = load("resource-sources.json", json!({"sources":[]}));
        let recents = load("recent-files.json", json!([]))
            .as_array()
            .cloned()
            .unwrap_or_default();
        Ok(Self {
            data,
            allowed: HashSet::new(),
            readonly: HashSet::new(),
            sources: HashMap::new(),
            parents: HashSet::new(),
            settings,
            recents,
        })
    }
    pub fn persist(&self, name: &str, value: &Value) -> Result<()> {
        atomic_write(
            &self.data.join(name),
            &serde_json::to_vec_pretty(value).map_err(|e| e.to_string())?,
            true,
        )
    }
    pub fn protected(&self, p: &Path) -> bool {
        self.readonly.iter().any(|r| p.starts_with(r))
    }
    pub fn authorized(&self, p: &Path) -> Result<PathBuf> {
        let physical = canonical(p)?;
        if !self.allowed.contains(&physical) {
            return Err("Selecione o arquivo pelo aplicativo.".into());
        }
        Ok(physical)
    }
    pub fn index_file(&self, p: &Path) -> Result<Value> {
        let file = self.authorized(p)?;
        let metadata = io(fs::metadata(&file))?;
        if metadata.len() > 128 * 1024 * 1024 {
            return Err("Arquivo maior que 128 MB.".into());
        }
        let bytes = io(fs::read(&file))?;
        let decoded = decode(&bytes);
        Ok(
            json!({"path":path_string(&file),"text":decoded.text,"encoding":decoded.encoding,"lossless":decoded.lossless,"bytes":bytes.len(),"sha256":hash(&bytes)}),
        )
    }
    /// Read independent files with bounded concurrency, retaining request order.
    /// Every read still canonicalizes and authorizes its physical target.
    pub fn index_rows(
        &self,
        files: &[PathBuf],
        partial: bool,
        workers: usize,
    ) -> Result<Vec<Value>> {
        let read = |chunk: &[PathBuf]| -> Result<Vec<Value>> {
            let mut rows = Vec::with_capacity(chunk.len());
            for p in chunk {
                if !self.allowed.contains(p) {
                    continue;
                }
                match self.index_file(p) {
                    Ok(mut row) => {
                        let readonly = self.protected(p) || row["lossless"] == false;
                        row["exists"] = json!(true);
                        row["readOnly"] = json!(readonly);
                        if let Some(object) = row.as_object_mut() {
                            object.remove("bytes");
                        }
                        rows.push(row);
                    }
                    Err(error) if partial => {
                        rows.push(json!({"path":path_string(p),"error":error,"exists":p.exists()}))
                    }
                    Err(error) => return Err(error),
                }
            }
            Ok(rows)
        };
        let workers = workers.clamp(1, 8).min(files.len().max(1));
        if workers == 1 {
            return read(files);
        }
        std::thread::scope(|scope| {
            let handles = files
                .chunks(files.len().div_ceil(workers))
                .map(|chunk| scope.spawn(move || read(chunk)))
                .collect::<Vec<_>>();
            let batches = handles
                .into_iter()
                .map(|handle| {
                    handle
                        .join()
                        .map_err(|_| "Falha interna ao indexar arquivos.".to_owned())
                })
                .collect::<Vec<_>>();
            let mut rows = Vec::with_capacity(files.len());
            for batch in batches {
                rows.extend(batch??);
            }
            Ok(rows)
        })
    }
    pub fn inspect(&self, p: &Path) -> Result<Value> {
        let mut identity = self.index_file(p)?;
        let file = PathBuf::from(identity["path"].as_str().ok_or("Identidade inválida.")?);
        let metadata = io(fs::metadata(&file))?;
        let mut pack = Value::Null;
        for ancestor in file.ancestors().skip(1).take(8) {
            if let Ok(manifest) = fs::read_to_string(ancestor.join("manifest.json"))
                .map_err(|e| e.to_string())
                .and_then(|s| parse_json(&s))
            {
                pack = json!({"root":path_string(ancestor),"name":manifest["header"]["name"],"uuid":manifest["header"]["uuid"],"version":manifest["header"]["version"]});
                break;
            }
        }
        let relative = pack["root"]
            .as_str()
            .and_then(|r| file.strip_prefix(r).ok())
            .map(|r| r.to_string_lossy().replace('\\', "/"));
        let modified = time::OffsetDateTime::from(io(metadata.modified())?)
            .format(&time::format_description::well_known::Rfc3339)
            .unwrap_or_default();
        identity["requestedPath"] = json!(path_string(p));
        identity["modified"] = json!(modified);
        identity["pack"] = pack;
        identity["relative"] = json!(relative);
        Ok(identity)
    }
    pub fn record(&mut self, file: &Path) -> Result<()> {
        let p = path_string(file);
        let mut row = self
            .recents
            .iter()
            .find(|r| r["path"] == p)
            .cloned()
            .unwrap_or_else(|| json!({}));
        row["path"] = json!(p);
        row["name"] = json!(file.file_name().unwrap_or_default().to_string_lossy());
        row["time"] = json!(now());
        row["opened"] = row["time"].clone();
        row["exists"] = json!(true);
        self.recents.retain(|r| r["path"] != p);
        self.recents.insert(0, row);
        self.recents.truncate(40);
        self.persist("recent-files.json", &json!(self.recents))
    }
    pub fn read(&mut self, p: &Path) -> Result<Value> {
        let identity = self.inspect(p)?;
        let file = PathBuf::from(identity["path"].as_str().ok_or("Identidade inválida.")?);
        self.record(&file)?;
        let history = if identity["lossless"] == true {
            crate::backup::previous(
                &file,
                &encode(
                    identity["text"].as_str().unwrap_or_default(),
                    identity["encoding"].as_str().unwrap_or("utf-8"),
                ),
            )
        } else {
            Ok(vec![])
        };
        let history_warning = history.as_ref().err().cloned();
        let undo_history = history.unwrap_or_default();
        Ok(
            json!({"path":path_string(&file),"name":file.file_name().unwrap_or_default().to_string_lossy(),"text":identity["text"],"lossless":identity["lossless"],"readOnly":self.protected(&file)||identity["lossless"]==false,"identity":identity,"undoHistory":undo_history,"historyWarning":history_warning}),
        )
    }
    pub fn folder(&mut self, p: &Path, role: &str, mount: Option<&str>) -> Result<Value> {
        let root = canonical(p)?;
        let name = root
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string();
        let mount = mount.unwrap_or(if ["ui", "textures", "texts"].contains(&name.as_str()) {
            &name
        } else {
            ""
        });
        let mut files = scan(&root, false)?;
        for file in &mut files {
            self.allowed.insert(PathBuf::from(
                file["path"].as_str().ok_or("Arquivo inválido.")?,
            ));
            if !mount.is_empty() {
                file["relative"] = json!(format!(
                    "{mount}/{}",
                    file["relative"].as_str().unwrap_or_default()
                ));
            }
            file["source"] = json!(path_string(&root));
            file["role"] = json!(role);
        }
        if !["project", "archive"].contains(&role) {
            self.readonly.insert(root.clone());
        }
        let pack_links = if ["project", "archive"].contains(&role) {
            crate::pack_links::discover(&root)
        } else {
            json!({"links":[],"issues":[]})
        };
        let label = if role == "vanilla" {
            vanilla_source_label(&root, &name)
        } else {
            name.clone()
        };
        let result = json!({"id":path_string(&root),"root":path_string(&root),"files":files,"links":[],"role":role,"mount":mount,"label":label,"packLinks":pack_links,"behaviorPacks":pack_links["links"],"itemSources":[]});
        self.sources.insert(root, result.clone());
        Ok(result)
    }
    pub fn writable_root(&self, request: &Value) -> Result<PathBuf> {
        let root = canonical(
            request["project"]
                .as_str()
                .ok_or("Abra um pack de projeto.")?,
        )?;
        let source = self.sources.get(&root).ok_or("Pack não está aberto.")?;
        if !["project", "archive"].contains(&source["role"].as_str().unwrap_or_default())
            || self.protected(&root)
        {
            return Err("Pack somente leitura.".into());
        }
        Ok(root)
    }
}

#[cfg(test)]
mod vanilla_label_tests {
    use super::vanilla_source_label;
    use serde_json::json;
    use std::{fs, path::Path};

    #[test]
    fn shows_official_samples_release_instead_of_library_id() {
        let root =
            std::env::temp_dir().join(format!("bedrock-vanilla-label-{}", std::process::id()));
        let _ = fs::create_dir_all(&root);
        let metadata =
            json!({"official":{"repository":"Mojang/bedrock-samples","tag":"v1.26.60.5"}});
        fs::write(root.join("library-index.json"), metadata.to_string()).expect("write fixture");
        assert_eq!(
            vanilla_source_label(&root, "library-abc"),
            "Bedrock Samples v1.26.60.5"
        );
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn falls_back_to_readable_label_when_index_is_absent() {
        assert_eq!(
            vanilla_source_label(Path::new("missing"), "library-abc"),
            "Biblioteca Vanilla"
        );
    }
}
