use crate::{
    service::{choose_file, choose_folder, data_bytes, Service},
    storage::*,
};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde_json::{json, Value};
use std::{
    fs,
    io::{Read, Write},
    path::Path,
};

fn field<'a>(a: &'a Value, key: &str) -> Result<&'a str> {
    a[key].as_str().ok_or(format!("Parâmetro {key} inválido."))
}
fn client() -> Result<reqwest::blocking::Client> {
    reqwest::blocking::Client::builder()
        .user_agent("Bedrock-UI-Manager-Rust")
        .timeout(std::time::Duration::from_secs(120))
        .build()
        .map_err(|e| e.to_string())
}
fn read_limited(url: &str, max: usize) -> Result<Vec<u8>> {
    let parsed = reqwest::Url::parse(url).map_err(|e| e.to_string())?;
    if parsed.scheme() != "https" || !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("Use HTTPS sem credenciais.".into());
    }
    let response = client()?
        .get(parsed)
        .send()
        .and_then(|r| r.error_for_status())
        .map_err(|e| e.to_string())?;
    if response.content_length().is_some_and(|n| n > max as u64) {
        return Err("Download excede o limite.".into());
    }
    let mut bytes = Vec::new();
    response
        .take(max as u64 + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    if bytes.len() > max {
        return Err("Download excede o limite.".into());
    }
    Ok(bytes)
}
impl Service {
    pub(crate) fn extended(&mut self, name: &str, a: &Value) -> Result<Value> {
        match name {
            "oreUi" => crate::ore_ui::dispatch(self, a),
            "documentation" => {
                let target = a.as_str().unwrap_or_default();
                let url = if target.starts_with("https:") {
                    let u = reqwest::Url::parse(target).map_err(|e| e.to_string())?;
                    let official_docs = ["wiki.bedrock.dev", "github.com", "learn.microsoft.com"]
                        .contains(&u.host_str().unwrap_or_default());
                    let support = u.as_str() == "https://discord.com/users/1470777757406466092";
                    if (!official_docs && !support)
                        || !u.username().is_empty()
                        || u.password().is_some()
                    {
                        return Err("Endereço de documentação não permitido.".into());
                    }
                    u.to_string()
                } else {
                    if !target
                        .chars()
                        .all(|c| c.is_ascii_alphabetic() || "_#$".contains(c))
                    {
                        return Err("Propriedade inválida.".into());
                    }
                    "https://wiki.bedrock.dev/json-ui/json-ui-documentation".into()
                };
                opener::open(url).map_err(|e| e.to_string())?;
                Ok(json!(true))
            }
            "paletteResource" => {
                if a["action"] == "browse" {
                    opener::open("https://lospec.com/palette-list").map_err(|e| e.to_string())?;
                    return Ok(json!(true));
                }
                if a["action"] != "load" {
                    return Err("Ação de paleta inválida.".into());
                }
                let slug = field(a, "slug")?;
                if slug.is_empty()
                    || slug.len() > 120
                    || !slug.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
                {
                    return Err("Nome de paleta inválido.".into());
                }
                let data: Value = serde_json::from_slice(&read_limited(
                    &format!("https://lospec.com/palette-list/{slug}.json"),
                    1024 * 1024,
                )?)
                .map_err(|e| e.to_string())?;
                if !data["colors"].as_array().is_some_and(|colors| {
                    !colors.is_empty()
                        && colors.len() <= 1024
                        && colors.iter().all(|c| {
                            c.as_str().is_some_and(|s| {
                                s.len() == 6 && s.chars().all(|c| c.is_ascii_hexdigit())
                            })
                        })
                }) {
                    return Err("A paleta recebida é inválida.".into());
                }
                Ok(data)
            }
            "gameFonts" => self.game_fonts(a),
            "copyResources" => {
                let root = self.store.writable_root(a)?;
                let files = a["files"].as_array().ok_or("Lista inválida.")?;
                if files.len() > 2048 {
                    return Err("Lista excede 2048 recursos.".into());
                }
                let mut plan = vec![];
                let mut conflicts = vec![];
                let mut bytes = 0;
                for file in files {
                    let p = self.store.authorized(Path::new(field(file, "path")?))?;
                    if self
                        .store
                        .sources
                        .iter()
                        .any(|(root, s)| s["role"] == "vanilla" && p.starts_with(root))
                    {
                        return Err("Recursos vanilla permanecem dependências externas.".into());
                    }
                    let relative = field(file, "relative")?;
                    let target = safe_join(&root, relative)?;
                    let data = io(fs::read(p))?;
                    bytes += data.len();
                    if data.len() > 64 * 1024 * 1024 || bytes > 256 * 1024 * 1024 {
                        return Err("Recursos excedem o limite de cópia.".into());
                    }
                    if target.exists() {
                        if io(fs::read(&target))? != data {
                            conflicts.push(relative.to_owned());
                        }
                        continue;
                    }
                    plan.push((relative.to_owned(), target, data));
                }
                let mut result = json!({"files":plan.iter().map(|(r,_,_)|r).collect::<Vec<_>>(),"bytes":bytes,"conflicts":conflicts});
                if a["dryRun"] == true {
                    return Ok(result);
                }
                if !conflicts.is_empty() {
                    return Err(format!("Conflito de recursos: {}", conflicts.join(", ")));
                }
                let mut created = vec![];
                for (_, target, data) in plan {
                    let outcome = (|| -> Result<()> {
                        io(fs::create_dir_all(
                            target.parent().ok_or("Destino inválido.")?,
                        ))?;
                        let mut f = io(fs::OpenOptions::new()
                            .create_new(true)
                            .write(true)
                            .open(&target))?;
                        created.push(target.clone());
                        io(f.write_all(&data))?;
                        Ok(())
                    })();
                    if let Err(e) = outcome {
                        for file in created {
                            let _ = fs::remove_file(file);
                        }
                        return Err(e);
                    }
                }
                result["folder"] = self.refresh(&root)?;
                Ok(result)
            }
            "textureDocument" => crate::texture_document::dispatch(&self.store, a),
            "derivedTexture" => {
                let bytes = data_bytes(field(a, "png")?, "image/png", 24 * 1024 * 1024)?;
                let image = image::load_from_memory_with_format(&bytes, image::ImageFormat::Png)
                    .map_err(|e| e.to_string())?;
                if image.width() > 4096 || image.height() > 4096 {
                    return Err("PNG excede 4096 px.".into());
                }
                let root = if let Some(root) = a["root"]
                    .as_str()
                    .filter(|r| self.store.sources.contains_key(Path::new(r)))
                {
                    canonical(root)?
                } else {
                    let Some(root) = choose_folder("Pack de destino da textura derivada") else {
                        return Ok(Value::Null);
                    };
                    canonical(root)?
                };
                if self.store.protected(&root) {
                    return Err("Escolha um pack editável.".into());
                }
                let relative = a["relative"]
                    .as_str()
                    .filter(|r| !r.is_empty())
                    .map(|r| r.trim_end_matches(".png").to_owned())
                    .unwrap_or_else(|| {
                        format!("textures/studio_generated/texture_{}", uuid::Uuid::new_v4())
                    });
                if !relative.starts_with("textures/") {
                    return Err("Textura deve ficar em textures/.".into());
                }
                let png = safe_join(&root, &format!("{relative}.png"))?;
                let sidecar = safe_join(&root, &format!("{relative}.json"))?;
                if png.exists() || sidecar.exists() {
                    return Err("Já existe um arquivo neste caminho.".into());
                }
                if !a["metadata"].is_null()
                    && (!a["metadata"].is_object() || a["metadata"].to_string().len() > 512 * 1024)
                {
                    return Err("Metadados inválidos.".into());
                }
                io(fs::create_dir_all(png.parent().ok_or("Destino inválido.")?))?;
                let mut out = io(fs::OpenOptions::new()
                    .write(true)
                    .create_new(true)
                    .open(&png))?;
                io(out.write_all(&bytes))?;
                if a["metadata"].as_object().is_some_and(|v| !v.is_empty()) {
                    if let Err(e) = atomic_write(
                        &sidecar,
                        &serde_json::to_vec_pretty(&a["metadata"]).map_err(|e| e.to_string())?,
                        false,
                    ) {
                        let _ = fs::remove_file(&png);
                        return Err(e);
                    }
                }
                let folder = if self.store.sources.contains_key(&root) {
                    self.refresh(&root)?
                } else {
                    self.store.folder(&root, "project", None)?
                };
                Ok(
                    json!({"texture":relative,"destination":path_string(&root),"width":image.width(),"height":image.height(),"metadata":a["metadata"],"folder":folder}),
                )
            }
            "externalTexture" => {
                let config = self.store.data.join("external-editor.json");
                let mut saved = fs::read_to_string(config)
                    .ok()
                    .and_then(|s| serde_json::from_str::<Value>(&s).ok())
                    .unwrap_or(json!({}));
                let action = a["action"].as_str().unwrap_or_default();
                if action == "choose"
                    || action == "edit"
                        && !saved["editor"]
                            .as_str()
                            .is_some_and(|p| Path::new(p).is_file())
                {
                    let Some(editor) = choose_file(
                        "Escolher editor externo",
                        if cfg!(windows) { &["exe"] } else { &[] },
                    ) else {
                        return Ok(Value::Null);
                    };
                    saved["editor"] = json!(path_string(&canonical(editor)?));
                    self.store.persist("external-editor.json", &saved)?;
                }
                let Some(editor) = saved["editor"].as_str() else {
                    return Ok(Value::Null);
                };
                if action == "choose" || action == "status" {
                    return Ok(
                        json!({"file":editor,"label":Path::new(editor).file_name().unwrap_or_default().to_string_lossy()}),
                    );
                }
                if action != "edit" {
                    return Err("Ação inválida.".into());
                }
                let source = self.store.authorized(Path::new(field(a, "file")?))?;
                let provider = self
                    .store
                    .sources
                    .iter()
                    .find(|(r, _)| source.starts_with(r))
                    .ok_or("Imagem não pertence às fontes abertas.")?;
                let mut target = source.clone();
                let mut copied = false;
                if self.store.protected(&source) {
                    let root = self.store.writable_root(a)?;
                    let relative = source
                        .strip_prefix(provider.0)
                        .map_err(|e| e.to_string())?
                        .to_string_lossy()
                        .replace('\\', "/");
                    target = safe_join(&root, &relative)?;
                    if !target.exists() {
                        io(fs::create_dir_all(
                            target.parent().ok_or("Destino inválido.")?,
                        ))?;
                        let mut f = io(fs::OpenOptions::new()
                            .write(true)
                            .create_new(true)
                            .open(&target))?;
                        io(f.write_all(&io(fs::read(&source))?))?;
                        copied = true;
                    }
                }
                let mut command = std::process::Command::new(editor);
                command.arg(&target);
                #[cfg(windows)]
                {
                    use std::os::windows::process::CommandExt;
                    command.creation_flags(0x08000000);
                }
                command.spawn().map_err(|e| e.to_string())?;
                Ok(
                    json!({"path":path_string(&target),"copied":copied,"source":path_string(&source)}),
                )
            }
            "vanillaLibrary" => self.vanilla_library(a),
            "importedCopies" => {
                let root = self.store.data.join("imports");
                io(fs::create_dir_all(&root))?;
                if a["action"] == "open" {
                    opener::open(&root).map_err(|e| e.to_string())?;
                    return Ok(json!(true));
                }
                let files = scan(&root, true)?;
                let bytes = files
                    .iter()
                    .filter_map(|v| v["path"].as_str())
                    .filter_map(|p| fs::metadata(p).ok())
                    .map(|m| m.len())
                    .sum::<u64>();
                if a["action"] == "summary" {
                    return Ok(
                        json!({"copies":io(fs::read_dir(&root))?.count(),"bytes":bytes,"folder":path_string(&root),"protected":self.store.sources.keys().filter(|p|p.starts_with(&root)).count()}),
                    );
                }
                // Automatic deletion is deliberately absent until dirty-copy metadata is ported.
                Err("A limpeza de cópias importadas aguarda a migração do rastreamento de alterações; as cópias foram preservadas.".into())
            }
            "vanillaSound" => {
                let Some(root) = self.base_root() else {
                    return Ok(Value::Null);
                };
                let definitions = parse_json(
                    &fs::read_to_string(root.join("sounds/sound_definitions.json"))
                        .unwrap_or_else(|_| "{}".into()),
                )?;
                let event = a.as_str().unwrap_or_default();
                let sound = &definitions["sound_definitions"][event]["sounds"][0];
                let sound = sound.as_str().or(sound["name"].as_str());
                let Some(sound) = sound else {
                    return Ok(Value::Null);
                };
                for ext in ["ogg", "wav", "mp3"] {
                    let p = safe_join(&root, &format!("{sound}.{ext}"))?;
                    if p.exists() {
                        let bytes = io(fs::read(p))?;
                        return Ok(json!(format!(
                            "data:audio/{ext};base64,{}",
                            B64.encode(bytes)
                        )));
                    }
                }
                Ok(Value::Null)
            }
            _ => Err(format!("Operação desconhecida: {name}")),
        }
    }
    fn game_fonts(&mut self, a: &Value) -> Result<Value> {
        let root = self.store.data.join("fonts");
        io(fs::create_dir_all(&root))?;
        if a["action"] == "open" {
            opener::open(&root).map_err(|e| e.to_string())?;
            return Ok(json!(true));
        }
        let families = [
            ("MinecraftSeven", "Minecraft Seven"),
            ("MinecraftFive", "Minecraft Five"),
            ("MinecraftTen", "Minecraft Ten"),
        ];
        let mut added = vec![];
        let mut rejected = vec![];
        if a["action"] == "add" {
            let Some(files) = rfd::FileDialog::new()
                .add_filter("Fontes", &["ttf", "otf", "woff", "woff2"])
                .pick_files()
            else {
                return Ok(Value::Null);
            };
            for file in files {
                let result = (|| -> Result<String> {
                    if io(fs::metadata(&file))?.len() > 16 * 1024 * 1024 {
                        return Err("Fonte maior que 16 MiB.".into());
                    }
                    let bytes = io(fs::read(&file))?;
                    let (_, alias, _) = crate::fonts::identify(
                        &bytes,
                        &file.file_name().unwrap_or_default().to_string_lossy(),
                    )?;
                    let family = alias.ok_or(
                        "Não foi possível identificar Minecraft Seven/Five/Ten no arquivo.",
                    )?;
                    let ext = file.extension().unwrap_or_default().to_string_lossy();
                    atomic_write(&root.join(format!("{family}.{ext}")), &bytes, true)?;
                    Ok(family.to_owned())
                })();
                match result {
                    Ok(v) => added.push(v),
                    Err(e) => rejected.push(e),
                }
            }
        }
        if !["list", "add", "all"].contains(&a["action"].as_str().unwrap_or_default()) {
            return Err("Ação de fontes inválida.".into());
        }
        let index = crate::fonts::synchronize(&self.store.data)
            .unwrap_or_else(|e| json!({"files":[],"error":e}));
        if let Some(error) = index["error"].as_str() {
            rejected.push(format!("Aquisição das fontes do jogo: {error}"));
        }
        if a["action"] == "all" {
            return Ok(index);
        }
        let automatic = crate::fonts::selected_fonts(&index)?;
        let online = root.join("official");
        io(fs::create_dir_all(&online))?;
        let mut fonts = vec![];
        for (family, label) in families {
            let mut selected = None;
            for ext in ["ttf", "otf", "woff", "woff2"] {
                let file = root.join(format!("{family}.{ext}"));
                if file.exists() {
                    selected = Some((file, "user"));
                    break;
                }
            }
            if selected.is_none() {
                if let Some(font) = automatic
                    .iter()
                    .find(|f| f.alias.as_deref() == Some(family))
                {
                    selected = Some((root.join("automatic").join(&font.file), "installed-game"));
                }
            }
            if selected.is_none() {
                let target = online.join(format!("{family}.ttf"));
                let stale = fs::metadata(&target)
                    .and_then(|m| m.modified())
                    .ok()
                    .and_then(|t| t.elapsed().ok())
                    .is_none_or(|age| age > std::time::Duration::from_secs(7 * 24 * 3600));
                if stale && family != "MinecraftFive" && std::env::var_os("BUI_RUST_TEST").is_none()
                {
                    let url=format!("https://raw.githubusercontent.com/Mojang/web-theme-bootstrap/main/assets/fonts/{family}.ttf");
                    let download = (|| -> Result<()> {
                        let client = reqwest::blocking::Client::builder()
                            .timeout(std::time::Duration::from_secs(5))
                            .connect_timeout(std::time::Duration::from_secs(3))
                            .user_agent("Bedrock-UI-Manager-Rust")
                            .build()
                            .map_err(|e| e.to_string())?;
                        let response = client
                            .get(&url)
                            .send()
                            .and_then(|r| r.error_for_status())
                            .map_err(|e| e.to_string())?;
                        let mut bytes = vec![];
                        response
                            .take(16 * 1024 * 1024 + 1)
                            .read_to_end(&mut bytes)
                            .map_err(|e| e.to_string())?;
                        crate::fonts::identify(&bytes, &format!("{family}.ttf"))?;
                        atomic_write(&target, &bytes, false)?;
                        atomic_write(
                            &online.join(format!("{family}.source.json")),
                            &serde_json::to_vec_pretty(
                                &json!({"url":url,"sha256":hash(&bytes),"downloaded":now()}),
                            )
                            .map_err(|e| e.to_string())?,
                            false,
                        )?;
                        Ok(())
                    })();
                    if let Err(e) = download {
                        rejected.push(format!("Download automático de {label}: {e}"));
                    }
                }
                if target.exists() {
                    selected = Some((target, "official-download"));
                }
            }
            if let Some((file, origin)) = selected {
                fonts.push(json!({"family":family,"label":label,"file":file.file_name().unwrap_or_default().to_string_lossy(),"origin":origin,"data":{"$bytes":B64.encode(io(fs::read(&file))?)}}));
            }
        }
        Ok(
            json!({"fonts":fonts,"ignored":[],"folder":path_string(&root),"added":added,"rejected":rejected,"automatic":{"count":index["files"].as_array().map_or(0,Vec::len),"gameVersion":index["gameVersion"],"source":index["source"]}}),
        )
    }
    fn vanilla_library(&mut self, a: &Value) -> Result<Value> {
        if a["action"] != "activate" {
            return Err("A instalação deve usar o gerenciador de tarefas.".into());
        }
        let metadata = self.vanilla.metadata(field(a, "id")?)?;
        let mut source =
            self.store
                .folder(Path::new(field(&metadata, "root")?), "vanilla", None)?;
        source["label"] = metadata["label"].clone();
        self.store.settings["vanillaId"] = metadata["id"].clone();
        self.store.settings["vanillaPath"] = metadata["root"].clone();
        self.store
            .persist("resource-sources.json", &self.store.settings)?;
        Ok(source)
    }
}
