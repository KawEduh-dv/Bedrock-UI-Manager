use crate::storage::*;
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use std::{
    fs,
    io::{Cursor, Write},
    path::{Path, PathBuf},
};
use uuid::Uuid;

const MAX_DOCUMENT: usize = 8 * 1024 * 1024;
const ARCHIVE_CHUNK: usize = 256 * 1024;
const MAX_ARCHIVE: u64 = 1024 * 1024 * 1024;

struct ArchiveTransfer {
    id: Uuid,
    name: String,
    file: fs::File,
    size: u64,
    received: u64,
}

fn document_name(name: &str) -> Result<&str> {
    let extension = Path::new(name)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or_default();
    if name.len() > 180
        || name.contains(['/', '\\', ':'])
        || name.chars().any(char::is_control)
        || !["json", "jsonc", "lang"]
            .iter()
            .any(|ext| extension.eq_ignore_ascii_case(ext))
    {
        return Err("Escolha um arquivo JSON, JSONC ou LANG.".into());
    }
    Ok(name)
}

pub struct MobileDocuments {
    store: Store,
    documents: PathBuf,
    imports: PathBuf,
    transfer: Option<ArchiveTransfer>,
}

impl MobileDocuments {
    pub fn new(data: PathBuf) -> Result<Self> {
        let documents = data.join("documents");
        io(fs::create_dir_all(&documents))?;
        let imports = data.join("imports");
        io(fs::create_dir_all(&imports))?;
        Ok(Self {
            store: Store::new(data)?,
            documents: canonical(documents)?,
            imports: canonical(imports)?,
            transfer: None,
        })
    }

    fn new_file(&self, name: &str) -> Result<PathBuf> {
        let name = document_name(name)?;
        let dir = self.documents.join(Uuid::new_v4().to_string());
        io(fs::create_dir(&dir))?;
        safe_join(&dir, name)
    }

    fn authorize(&mut self, path: &str) -> Result<PathBuf> {
        let resolved = canonical(path)?;
        if self.store.protected(&resolved) {
            return self.store.authorized(&resolved);
        }
        if !(resolved.starts_with(&self.documents) || resolved.starts_with(&self.imports))
            || !resolved.is_file()
        {
            return Err("Arquivo fora dos documentos deste editor.".into());
        }
        document_name(
            resolved
                .file_name()
                .and_then(|p| p.to_str())
                .unwrap_or_default(),
        )?;
        self.store.allowed.insert(resolved.clone());
        Ok(resolved)
    }

    fn read(&mut self, path: &str) -> Result<Value> {
        let file = self.authorize(path)?;
        self.store.read(&file)
    }

    fn vanilla_root(&self) -> Option<PathBuf> {
        let root = canonical(self.store.settings["vanillaPath"].as_str()?).ok()?;
        let managed = canonical(self.store.data.join("vanilla")).ok()?;
        (root.starts_with(managed) && root.join("ui").is_dir()).then_some(root)
    }

    fn vanilla_source(&mut self) -> Result<Option<Value>> {
        let Some(root) = self.vanilla_root() else {
            return Ok(None);
        };
        self.store.folder(&root, "vanilla", None).map(Some)
    }

    pub fn activate_vanilla(&mut self, metadata: &Value) -> Result<Value> {
        let previous = self.store.settings.clone();
        self.store.settings["vanillaPath"] = metadata["root"].clone();
        self.store.settings["vanillaId"] = metadata["id"].clone();
        let result = (|| {
            let mut source = self
                .vanilla_source()?
                .ok_or("Biblioteca vanilla inválida.")?;
            source["label"] = metadata["label"].clone();
            self.store
                .persist("resource-sources.json", &self.store.settings)?;
            Ok(source)
        })();
        if result.is_err() {
            self.store.settings = previous;
        }
        result
    }

    fn archive_source(&mut self) -> Result<Option<Value>> {
        let entry = &self.store.settings["mobileArchive"];
        let Some(root) = entry["root"].as_str().and_then(|path| canonical(path).ok()) else {
            return Ok(None);
        };
        if root == self.imports || !root.starts_with(&self.imports) || !root.is_dir() {
            return Err("O pack importado não está disponível.".into());
        }
        let label = entry["label"].clone();
        let behaviors = entry["behaviorPacks"].clone();
        let mut source = self.store.folder(&root, "archive", Some(""))?;
        source["label"] = label;
        source["behaviorPacks"] = behaviors;
        Ok(Some(source))
    }

    fn save_imported_texture(&mut self, request: &Value) -> Result<Value> {
        let root = self
            .store
            .writable_root(&json!({"project": request["root"]}))?;
        let active = self.store.settings["mobileArchive"]["root"]
            .as_str()
            .and_then(|path| canonical(path).ok());
        if root == self.imports
            || !root.starts_with(&self.imports)
            || active.as_ref() != Some(&root)
        {
            return Err("Importe um Resource Pack antes de salvar a textura no Android.".into());
        }
        let encoded = request["png"]
            .as_str()
            .and_then(|data| data.strip_prefix("data:image/png;base64,"))
            .ok_or("PNG inválido.")?;
        if encoded.len() > 24 * 1024 * 1024 {
            return Err("Imagem muito grande.".into());
        }
        let bytes = STANDARD.decode(encoded).map_err(|_| "Base64 inválido.")?;
        let (width, height) =
            image::ImageReader::with_format(Cursor::new(&bytes), image::ImageFormat::Png)
                .into_dimensions()
                .map_err(|_| "PNG inválido.")?;
        if width > 4096 || height > 4096 || u64::from(width) * u64::from(height) > 1_048_576 {
            return Err("A textura excede o limite de edição de 1 milhão de pixels.".into());
        }
        image::load_from_memory_with_format(&bytes, image::ImageFormat::Png)
            .map_err(|_| "PNG inválido.")?;
        let extra = &request["metadata"];
        let metadata = if extra.is_null() {
            Value::Null
        } else if !extra.is_object() || extra.to_string().len() > 512 * 1024 {
            return Err("Metadados inválidos.".into());
        } else {
            extra.clone()
        };

        let automatic = request["relative"].is_null();
        let mut reference = if automatic {
            let name: String = request["name"]
                .as_str()
                .unwrap_or("imagem")
                .split('.')
                .next()
                .unwrap_or("imagem")
                .chars()
                .take(48)
                .map(|ch| {
                    if ch.is_ascii_alphanumeric() || ch == '-' {
                        ch.to_ascii_lowercase()
                    } else {
                        '_'
                    }
                })
                .collect();
            format!("textures/ui/importada_{}", name.trim_matches('_'))
        } else {
            request["relative"]
                .as_str()
                .and_then(|p| p.strip_suffix(".png"))
                .ok_or("Salve a textura no formato PNG.")?
                .to_owned()
        };
        if !reference.starts_with("textures/") || reference.ends_with('/') || reference.len() > 235
        {
            return Err("Textura deve ficar em textures/.".into());
        }
        let destinations = |name: &str| -> Result<(PathBuf, PathBuf)> {
            Ok((
                safe_join(&root, &format!("{name}.png"))?,
                safe_join(&root, &format!("{name}.json"))?,
            ))
        };
        let (mut png, mut sidecar) = destinations(&reference)?;
        if automatic && (png.exists() || sidecar.exists()) {
            reference = format!("{reference}_{}", &Uuid::new_v4().simple().to_string()[..8]);
            (png, sidecar) = destinations(&reference)?;
        }
        if png.exists() || sidecar.exists() {
            return Err("Já existe um arquivo neste caminho.".into());
        }
        let folder = png.parent().ok_or("Destino inválido.")?;
        io(fs::create_dir_all(folder))?;
        let write_new = |path: &Path, contents: &[u8]| -> Result<()> {
            let mut staged = io(tempfile::NamedTempFile::new_in(folder))?;
            io(staged.write_all(contents))?;
            io(staged.as_file().sync_all())?;
            staged
                .persist_noclobber(path)
                .map_err(|error| error.to_string())?;
            Ok(())
        };
        write_new(&png, &bytes)?;
        let sidecar_needed = metadata.as_object().is_some_and(|map| !map.is_empty());
        if sidecar_needed {
            let json = serde_json::to_vec_pretty(&metadata).map_err(|error| error.to_string())?;
            if let Err(error) = write_new(&sidecar, &json) {
                let _ = fs::remove_file(&png);
                return Err(error);
            }
        }
        let result = self
            .archive_source()
            .and_then(|source| source.ok_or("Pack não está aberto.".into()));
        if result.is_err() {
            let _ = fs::remove_file(&png);
            if sidecar_needed {
                let _ = fs::remove_file(&sidecar);
            }
        }
        Ok(
            json!({"texture":reference,"width":width,"height":height,"metadata":metadata,"folder":result?}),
        )
    }

    fn archive_transfer(&mut self, request: &Value) -> Result<Value> {
        if request["action"] == "start" {
            if self.transfer.is_some() {
                return Err("Já existe um pack sendo importado.".into());
            }
            let name = request["name"].as_str().ok_or("Arquivo sem nome.")?;
            let extension = Path::new(name).extension().and_then(|v| v.to_str());
            if name.len() > 180
                || name.contains(['/', '\\', ':'])
                || name.chars().any(char::is_control)
                || !extension.is_some_and(|v| {
                    ["zip", "mcpack", "mcaddon"]
                        .iter()
                        .any(|ext| ext.eq_ignore_ascii_case(v))
                })
            {
                return Err("Escolha um arquivo ZIP, MCPACK ou MCADDON.".into());
            }
            let size = request["size"]
                .as_u64()
                .filter(|n| *n > 0 && *n <= MAX_ARCHIVE)
                .ok_or("Arquivo vazio ou maior que 1 GiB.")?;
            let id = Uuid::new_v4();
            self.transfer = Some(ArchiveTransfer {
                id,
                name: name.to_owned(),
                file: io(tempfile::tempfile_in(&self.store.data))?,
                size,
                received: 0,
            });
            return Ok(json!(id.to_string()));
        }
        let id = request["id"].as_str().and_then(|v| Uuid::parse_str(v).ok());
        let transfer = self
            .transfer
            .as_mut()
            .filter(|v| Some(v.id) == id)
            .ok_or("Importação expirada. Selecione o pacote novamente.")?;
        match request["action"].as_str() {
            Some("append") => {
                let encoded = request["bytes"].as_str().ok_or("Pacote sem conteúdo.")?;
                if encoded.len() > ARCHIVE_CHUNK.div_ceil(3) * 4 {
                    return Err("Trecho do pacote excede 256 KiB.".into());
                }
                let bytes = STANDARD.decode(encoded).map_err(|_| "Pacote inválido.")?;
                if bytes.is_empty()
                    || bytes.len() > ARCHIVE_CHUNK
                    || request["offset"].as_u64() != Some(transfer.received)
                    || transfer.received + bytes.len() as u64 > transfer.size
                {
                    return Err("Trecho de pacote inválido.".into());
                }
                io(transfer.file.write_all(&bytes))?;
                transfer.received += bytes.len() as u64;
                Ok(json!(transfer.received))
            }
            Some("cancel") => {
                self.transfer = None;
                Ok(Value::Null)
            }
            Some("finish") => {
                if transfer.received != transfer.size {
                    return Err("Pacote incompleto.".into());
                }
                let transfer = self.transfer.take().ok_or("Importação expirada.")?;
                let (destination, resources, behaviors) =
                    crate::packs::import_archive_file(transfer.file, &self.imports)?;
                let Some(root) = resources.first() else {
                    io(fs::remove_dir_all(&destination))?;
                    return Err("O pacote não contém um Resource Pack.".into());
                };
                let previous = self.store.settings.clone();
                self.store.settings["mobileArchive"] = json!({
                    "root": path_string(root),
                    "label": transfer.name,
                    "behaviorPacks": behaviors.iter().map(|behavior| json!({
                        "root": path_string(behavior),
                        "label": behavior.file_name().unwrap_or_default().to_string_lossy()
                    })).collect::<Vec<_>>()
                });
                let result = self.archive_source().and_then(|source| {
                    let source = source.ok_or("Pack importado indisponível.")?;
                    self.store
                        .persist("resource-sources.json", &self.store.settings)?;
                    Ok(source)
                });
                if result.is_err() {
                    self.store.settings = previous;
                    let _ = fs::remove_dir_all(&destination);
                }
                result
            }
            _ => Err("Ação inválida para importar um pack.".into()),
        }
    }

    pub fn dispatch(&mut self, name: &str, args: &[Value]) -> Result<Value> {
        let arg = args.first().unwrap_or(&Value::Null);
        match name {
            "openFilesReady" | "watchResources" | "reloadResources" => Ok(json!([])),
            "setDirty" | "setLanguage" | "setEditorFocused" | "context" | "clickSound" => {
                Ok(Value::Null)
            }
            "defaults" => {
                let mut loaded: Vec<Value> = self.vanilla_source()?.into_iter().collect();
                let mut errors = Vec::new();
                match self.archive_source() {
                    Ok(archive) => loaded.extend(archive),
                    Err(error) => errors.push(error),
                }
                Ok(json!({"loaded":loaded,"errors":errors,"unavailable":[],"vanillaMissing":null}))
            }
            "thirdPartyNotices" => Ok(json!(include_str!(
                "../frontend-base/licenses/THIRD_PARTY_NOTICES.txt"
            ))),
            "recents" => Ok(json!(self
                .store
                .recents
                .iter()
                .filter_map(|row| row["path"].as_str())
                .collect::<Vec<_>>())),
            "recentEntries" => Ok(json!(crate::home::recent_entries(
                &self.store.recents,
                &self.store.data
            ))),
            "removeRecent" => {
                self.store.recents.retain(|row| row["path"] != *arg);
                self.store
                    .persist("recent-files.json", &json!(self.store.recents))?;
                Ok(json!(true))
            }
            "recentThumbnail" => Ok(json!(false)),
            "openRecent" | "openRequested" | "read" => {
                self.read(arg.as_str().ok_or("Arquivo inválido.")?)
            }
            "inspectFile" => {
                let file = self.authorize(arg.as_str().ok_or("Arquivo inválido.")?)?;
                self.store.inspect(&file)
            }
            "index" | "diskState" => {
                let values = arg.as_array().ok_or("Lista de arquivos inválida.")?;
                // The renderer batches resource-source reads in groups of up to 400.
                let limit = if name == "index" { 400 } else { 128 };
                if values.len() > limit {
                    return Err(format!("Selecione até {limit} documentos."));
                }
                let files = values
                    .iter()
                    .map(|row| self.authorize(row.as_str().ok_or("Arquivo inválido.")?))
                    .collect::<Result<Vec<_>>>()?;
                let partial =
                    name == "diskState" || args.get(1).is_some_and(|v| v["partial"] == true);
                Ok(json!(self.store.index_rows(&files, partial, 1)?))
            }
            "mobileImportDocument" => {
                let name = arg["name"].as_str().ok_or("Arquivo sem nome.")?;
                let encoded = arg["bytes"].as_str().ok_or("Arquivo sem conteúdo.")?;
                if encoded.len() > MAX_DOCUMENT.div_ceil(3) * 4 {
                    return Err("Arquivo acima de 8 MiB.".into());
                }
                let bytes = STANDARD.decode(encoded).map_err(|_| "Arquivo inválido.")?;
                if bytes.len() > MAX_DOCUMENT {
                    return Err("Arquivo acima de 8 MiB.".into());
                }
                let file = self.new_file(name)?;
                atomic_write(&file, &bytes, false)?;
                self.read(&path_string(&file))
            }
            "mobileArchive" => self.archive_transfer(arg),
            "derivedTexture" => self.save_imported_texture(arg),
            "textureDocument" => {
                let file = self
                    .store
                    .authorized(Path::new(arg["file"].as_str().ok_or("Arquivo ausente.")?))?;
                if !(self.store.protected(&file) || file.starts_with(&self.imports)) {
                    return Err("Imagem indisponível na biblioteca.".into());
                }
                crate::texture_document::dispatch(&self.store, arg)
            }
            "save" => {
                let text = arg["text"].as_str().ok_or("JSON sem conteúdo.")?;
                if text.len() > MAX_DOCUMENT {
                    return Err("JSON acima de 8 MiB.".into());
                }
                let original = arg["file"].as_str().filter(|p| !p.is_empty());
                let create = original.is_none() || arg["copy"] == true || arg["saveAs"] == true;
                let file = if create {
                    let hint = arg["hint"]
                        .as_str()
                        .or_else(|| original.and_then(|p| Path::new(p).file_name()?.to_str()))
                        .unwrap_or("minha_ui.json");
                    let name = if document_name(hint).is_ok() {
                        hint
                    } else {
                        "minha_ui.json"
                    };
                    self.new_file(name)?
                } else {
                    self.authorize(original.ok_or("Arquivo inválido.")?)?
                };
                if !create && self.store.protected(&file) {
                    return Err("A biblioteca vanilla é somente leitura. Salve uma cópia.".into());
                }
                let expected = if create {
                    None
                } else {
                    arg["expected"].as_str()
                };
                let result = atomic_save(&file, text, expected, create)?;
                if result["conflict"] != true {
                    self.store.record(&file)?;
                }
                Ok(result)
            }
            "library" if arg.is_null() => {
                let fallback = json!({"presets":[],"templates":[]});
                match fs::read(self.store.data.join("editor-library.json")) {
                    Ok(file) => serde_json::from_slice(&file).map_err(|e| e.to_string()),
                    Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(fallback),
                    Err(error) => Err(error.to_string()),
                }
            }
            "library" => {
                if !arg["presets"].is_array()
                    || !arg["templates"].is_array()
                    || arg.to_string().len() > 2 * 1024 * 1024
                {
                    return Err("Biblioteca inválida ou maior que 2 MiB.".into());
                }
                self.store.persist("editor-library.json", arg)?;
                Ok(arg.clone())
            }
            "vanillaBase" if arg["action"] == "status" => {
                Ok(json!({"root":self.vanilla_root(),"tried":[]}))
            }
            "gameFonts" if arg["action"] == "status" => Ok(json!({"available":false})),
            "samples" => {
                let Some(mut source) = self.vanilla_source()? else {
                    return Ok(Value::Null);
                };
                source["openAsProject"] = json!(true);
                Ok(source)
            }
            "image" | "imageSnapshot" | "imageHash" => {
                let path = arg.as_str().ok_or("Imagem inválida.")?;
                let file = self.store.authorized(Path::new(path))?;
                if !(self.store.protected(&file) || file.starts_with(&self.imports))
                    || io(fs::metadata(&file))?.len() > 32 * 1024 * 1024
                {
                    return Err("Imagem indisponível na biblioteca.".into());
                }
                let bytes = io(fs::read(&file))?;
                match name {
                    "imageHash" => Ok(json!(hash(&bytes))),
                    "imageSnapshot" => {
                        Ok(json!({"data":image_data(&file, &bytes)?,"hash":hash(&bytes)}))
                    }
                    _ => Ok(json!(image_data(&file, &bytes)?)),
                }
            }
            _ => Err("Esta ferramenta ainda está disponível somente na edição desktop.".into()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn imported_mobile_pack_preserves_assets_and_reopens_working_copy() {
        use std::collections::BTreeMap;

        let data = tempfile::tempdir().unwrap();
        let mut editor = MobileDocuments::new(data.path().join("app")).unwrap();
        let ui = br#"{"namespace":"preview","main":{"type":"panel"}}"#;
        let changed = r#"{"namespace":"changed","main":{"type":"panel"}}"#;
        let texture = b"test texture bytes";
        let resource = crate::packs::zip_bytes(&BTreeMap::from([
            (
                "manifest.json".into(),
                br#"{"modules":[{"type":"resources"}]}"#.to_vec(),
            ),
            ("ui/main.json".into(), ui.to_vec()),
            ("texts/en_US.lang".into(), b"menu.title=Hello".to_vec()),
            ("textures/ui/button.png".into(), texture.to_vec()),
        ]))
        .unwrap();
        let behavior = crate::packs::zip_bytes(&BTreeMap::from([(
            "manifest.json".into(),
            br#"{"modules":[{"type":"data"}]}"#.to_vec(),
        )]))
        .unwrap();
        let addon = crate::packs::zip_bytes(&BTreeMap::from([
            ("resources.mcpack".into(), resource),
            ("behavior.mcpack".into(), behavior),
        ]))
        .unwrap();
        let original = data.path().join("example.mcaddon");
        fs::write(&original, &addon).unwrap();
        let mut transfer = |request| editor.dispatch("mobileArchive", &[request]);
        let id = transfer(json!({"action":"start","name":"example.mcaddon","size":addon.len()}))
            .unwrap();
        assert!(transfer(json!({"action":"finish","id":id})).is_err());
        assert!(transfer(json!({"action":"append","id":id,"offset":1,"bytes":"AA=="})).is_err());
        for (index, bytes) in addon.chunks(73).enumerate() {
            let offset = index * 73;
            assert_eq!(transfer(json!({"action":"append","id":id,"offset":offset,"bytes":STANDARD.encode(bytes)})).unwrap(), offset + bytes.len());
        }
        let result = transfer(json!({"action":"finish","id":id})).unwrap();
        assert_eq!(result["role"], "archive");
        assert_eq!(result["label"], "example.mcaddon");
        assert_eq!(result["behaviorPacks"].as_array().unwrap().len(), 1);
        let files = result["files"].as_array().unwrap();
        let path = |relative: &str| {
            files.iter().find(|f| f["relative"] == relative).unwrap()["path"].clone()
        };
        let screen = path("ui/main.json");
        let image = path("textures/ui/button.png");
        assert_eq!(
            editor.dispatch("read", &[screen.clone()]).unwrap()["readOnly"],
            false
        );
        let result = editor
            .dispatch("save", &[json!({"file":screen,"text":changed})])
            .unwrap();
        assert_ne!(result["conflict"], true);
        assert_eq!(fs::read(original).unwrap(), addon);
        let mut reopened = MobileDocuments::new(data.path().join("app")).unwrap();
        assert_eq!(
            reopened.dispatch("defaults", &[]).unwrap()["loaded"][0]["role"],
            "archive"
        );
        assert_eq!(
            reopened.dispatch("read", &[screen]).unwrap()["text"],
            changed
        );
        assert_eq!(
            reopened.dispatch("imageHash", &[image]).unwrap(),
            hash(texture)
        );
        assert_eq!(
            reopened
                .dispatch("read", &[path("texts/en_US.lang")])
                .unwrap()["text"],
            "menu.title=Hello"
        );
        let id = reopened
            .dispatch(
                "mobileArchive",
                &[json!({"action":"start","name":"broken.zip","size":1})],
            )
            .unwrap();
        reopened
            .dispatch("mobileArchive", &[json!({"action":"cancel","id":id})])
            .unwrap();
        assert!(reopened
            .dispatch("mobileArchive", &[json!({"action":"finish","id":id})])
            .is_err());
        assert_eq!(
            reopened.dispatch("defaults", &[]).unwrap()["loaded"][0]["label"],
            "example.mcaddon"
        );
    }

    #[test]
    fn imported_texture_is_written_to_editable_pack_and_returned_in_resource_index() {
        let data = tempfile::tempdir().unwrap();
        let mut editor = MobileDocuments::new(data.path().join("app")).unwrap();
        let root = editor.imports.join("resource_pack");
        fs::create_dir(&root).unwrap();
        editor.store.settings["mobileArchive"] =
            json!({"root":path_string(&root),"label":"Test pack"});
        let source = editor.dispatch("defaults", &[]).unwrap();
        let mut png = std::io::Cursor::new(Vec::new());
        image::DynamicImage::new_rgba8(4, 3)
            .write_to(&mut png, image::ImageFormat::Png)
            .unwrap();
        let request = json!({
            "root": source["loaded"][0]["root"], "relative": "textures/ui/banner.png",
            "png": format!("data:image/png;base64,{}", STANDARD.encode(png.into_inner())),
            "metadata": {"base_size":[4,3]}
        });
        let result = editor
            .dispatch("derivedTexture", &[request.clone()])
            .unwrap();
        assert_eq!(result["texture"], "textures/ui/banner");
        assert_eq!(result["folder"]["label"], "Test pack");
        let files = result["folder"]["files"].as_array().unwrap();
        let saved = files
            .iter()
            .find(|row| row["relative"] == "textures/ui/banner.png")
            .unwrap();
        assert!(editor
            .dispatch("image", &[saved["path"].clone()])
            .unwrap()
            .as_str()
            .unwrap()
            .starts_with("data:image/png"));
        assert!(editor
            .dispatch("derivedTexture", &[request.clone()])
            .is_err());
        for (key, value) in [
            ("relative", json!("textures/../../escaped.png")),
            ("root", json!(data.path())),
        ] {
            let mut invalid = request.clone();
            invalid[key] = value;
            assert!(editor.dispatch("derivedTexture", &[invalid]).is_err());
        }
    }

    #[test]
    fn vanilla_files_are_restored_and_only_editable_as_a_copy() {
        let data = tempfile::tempdir().unwrap();
        let root = data.path().join("vanilla/library-1");
        fs::create_dir_all(root.join("ui")).unwrap();
        let original = root.join("ui/inventory.json");
        fs::write(&original, "{}").unwrap();
        let mut editor = MobileDocuments::new(data.path().to_path_buf()).unwrap();
        assert!(editor
            .dispatch("read", &[json!(path_string(&original))])
            .is_err());
        editor
            .activate_vanilla(&json!({
                "id":"library-1","root":path_string(&root),"label":"Bedrock Samples"
            }))
            .unwrap();
        let mut reopened = MobileDocuments::new(data.path().to_path_buf()).unwrap();
        assert_eq!(
            reopened.dispatch("defaults", &[]).unwrap()["loaded"][0]["role"],
            "vanilla"
        );
        let files: Vec<String> = (0..206)
            .map(|number| {
                let path = root.join(format!("ui/screen_{number}.json"));
                fs::write(&path, "{}").unwrap();
                path_string(&path)
            })
            .collect();
        reopened.dispatch("defaults", &[]).unwrap();
        let rows = reopened.dispatch("index", &[json!(files)]).unwrap();
        assert_eq!(rows.as_array().unwrap().len(), 206);
        assert!(rows
            .as_array()
            .unwrap()
            .iter()
            .all(|row| row["readOnly"] == true));
        let file = path_string(&original);
        assert_eq!(
            reopened.dispatch("read", &[json!(file)]).unwrap()["readOnly"],
            true
        );
        assert!(reopened
            .dispatch("save", &[json!({"file":file,"text":"{\"edited\":true}"})])
            .is_err());
        let copy = reopened
            .dispatch(
                "save",
                &[json!({"file":file,"text":"{\"edited\":true}","copy":true})],
            )
            .unwrap();
        assert_ne!(copy["path"], file);
        assert_eq!(fs::read_to_string(original).unwrap(), "{}");
    }

    #[test]
    fn mobile_import_owns_a_copy_and_save_preserves_conflicts_and_recents() {
        let data = tempfile::tempdir().unwrap();
        let mut editor = MobileDocuments::new(data.path().join("app")).unwrap();
        let source = data.path().join("outside.json");
        fs::write(&source, "{}").unwrap();
        assert!(editor
            .dispatch("read", &[json!(path_string(&source))])
            .is_err());
        assert!(editor
            .dispatch(
                "mobileImportDocument",
                &[json!({"name":"../outside.json","bytes":"e30="})]
            )
            .is_err());

        let imported = editor
            .dispatch(
                "mobileImportDocument",
                &[json!({"name":"my-ui.json","bytes":"e30="})],
            )
            .unwrap();
        let local = imported["path"].as_str().unwrap();
        assert_ne!(Path::new(local), source.as_path());
        assert_eq!(imported["text"], "{}");
        let conflict = editor
            .dispatch(
                "save",
                &[json!({"file":local,"text":"unexpected","expected":"previous"})],
            )
            .unwrap();
        assert_eq!(conflict["conflict"], true);
        editor
            .dispatch(
                "save",
                &[json!({"file":local,"text":"{\"namespace\":\"changed\"}","expected":"{}"})],
            )
            .unwrap();
        assert_eq!(fs::read_to_string(&source).unwrap(), "{}");
        let mut restarted = MobileDocuments::new(data.path().join("app")).unwrap();
        assert_eq!(
            restarted.dispatch("openRecent", &[json!(local)]).unwrap()["text"],
            "{\"namespace\":\"changed\"}"
        );
    }
}
