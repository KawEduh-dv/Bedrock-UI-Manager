//! Installation tasks have their own state and never hold the editor service lock.
use crate::storage::*;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::{HashMap, HashSet},
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};
use tokio::{io::AsyncWriteExt, sync::watch};
const CANCELLED: &str = "Instalação cancelada.";
const MAX_BYTES: u64 = 768 * 1024 * 1024;
const STATS_VERSION: u64 = 3;
const CUSTOM_LIBRARY_FOLDER: &str = "Bedrock UI Manager - Vanilla";
const STATS_FIELDS: [&str; 5] = ["count", "bytes", "ui", "textures", "uiTextures"];
const MOJANG_RELEASES: &str = "https://github.com/Mojang/bedrock-samples/releases";
const MOJANG_VERSION: &str =
    "https://raw.githubusercontent.com/Mojang/bedrock-samples/main/version.json";
#[cfg(test)]
#[path = "vanilla_tests.rs"]
mod tests;
#[derive(Clone)]
pub struct VanillaJobs {
    root: PathBuf,
    inner: Arc<Mutex<Inner>>,
    endpoint: String,
    test_origin: Option<String>,
}
struct Inner {
    state: Value,
    control: Option<Control>,
    releases: Option<(Instant, Vec<Value>)>,
}
#[derive(Clone)]
struct Control {
    id: String,
    destination: PathBuf,
    started: Instant,
    cancel: Arc<AtomicBool>,
    signal: watch::Sender<bool>,
}
enum Input {
    Folder(PathBuf),
    Zip {
        path: PathBuf,
        _guard: Option<tempfile::NamedTempFile>,
    },
}
impl Control {
    fn check(&self) -> Result<()> {
        if self.cancel.load(Ordering::Acquire) {
            Err(CANCELLED.into())
        } else {
            Ok(())
        }
    }
}
fn field<'a>(v: &'a Value, key: &str) -> Result<&'a str> {
    v[key].as_str().ok_or(format!("Parâmetro {key} inválido."))
}
fn supported(name: &str) -> bool {
    Path::new(name).extension().is_some_and(|ext| {
        [
            "json", "jsonc", "png", "jpg", "jpeg", "tga", "lang", "ttf", "otf", "woff", "woff2",
            "ogg", "wav", "fsb", "material", "bin", "hdr",
        ]
        .contains(&ext.to_string_lossy().to_lowercase().as_str())
    })
}
fn is_library_index(relative: &str) -> bool {
    relative.eq_ignore_ascii_case("library-index.json")
        || relative.eq_ignore_ascii_case("library-index.json.bak")
}

fn is_ui_file(relative: &str) -> bool {
    let path = relative.to_ascii_lowercase();
    path.starts_with("ui/") && (path.ends_with(".json") || path.ends_with(".jsonc"))
}

fn is_ui_texture(relative: &str) -> bool {
    relative
        .get(..12)
        .is_some_and(|prefix| prefix.eq_ignore_ascii_case("textures/ui/"))
}

fn has_library_stats(metadata: &Value) -> bool {
    metadata["metadataVersion"].as_u64() == Some(STATS_VERSION)
        && STATS_FIELDS
            .iter()
            .all(|key| metadata[key].as_u64().is_some())
}

fn release_version(tag: &Value) -> Option<Vec<u64>> {
    let tag = tag.as_str()?;
    let version = tag.strip_prefix(['v', 'V']).unwrap_or(tag);
    let version = version.strip_suffix("-preview").unwrap_or(version);
    if !version.contains('.') {
        return None;
    }
    let mut parts = version
        .split('.')
        .map(|part| {
            if part.is_empty() || !part.bytes().all(|byte| byte.is_ascii_digit()) {
                return None;
            }
            part.parse::<u64>().ok()
        })
        .collect::<Option<Vec<_>>>()?;
    while parts.last() == Some(&0) {
        parts.pop();
    }
    Some(parts)
}

fn can_auto_update(installed: &Value, latest: &Value) -> bool {
    let channel = &installed["official"];
    if channel["prerelease"].as_bool() != latest["prerelease"].as_bool()
        || channel["prerelease"].as_bool().is_none()
    {
        return false;
    }
    release_version(&channel["tag"])
        .zip(release_version(&latest["tag"]))
        .is_some_and(|(current, next)| next > current)
}

fn fallback_releases(feed: &str, stable: Option<&str>) -> Vec<Value> {
    let prefix = format!("{MOJANG_RELEASES}/tag/");
    let tags = stable
        .into_iter()
        .map(|version| format!("v{version}"))
        .chain(
            feed.split(&prefix)
                .skip(1)
                .filter_map(|entry| entry.split_once('"').map(|(tag, _)| tag.to_owned())),
        );
    let mut seen = HashSet::new();
    tags.filter_map(|tag| {
        if !tag.starts_with('v')
            || release_version(&json!(tag)).is_none()
            || !seen.insert(tag.clone())
        {
            return None;
        }
        let name = format!("bedrock-samples-{tag}-full.zip");
        Some(json!({
            "tag":tag,
            "name":name,
            "url":format!("{MOJANG_RELEASES}/download/{tag}/{name}"),
            "prerelease":tag.ends_with("-preview"),
            "repository":"Mojang/bedrock-samples"
        }))
    })
    .collect()
}

fn summarize_library(root: &Path) -> Result<Value> {
    let root = canonical(root)?;
    let mut pending = vec![(root.clone(), 0usize)];
    let (mut count, mut bytes, mut ui, mut textures, mut ui_textures) =
        (0u64, 0u64, 0u64, 0u64, 0u64);
    while let Some((directory, depth)) = pending.pop() {
        if depth > 64 {
            return Err("Biblioteca excede a profundidade maxima.".into());
        }
        for row in io(fs::read_dir(&directory))? {
            let row = io(row)?;
            let path = row.path();
            let kind = io(row.file_type())?;
            if kind.is_symlink()
                || [".git", "node_modules"].contains(&row.file_name().to_string_lossy().as_ref())
            {
                continue;
            }
            if kind.is_dir() {
                pending.push((path, depth + 1));
                continue;
            }
            if !kind.is_file() {
                continue;
            }
            let relative = path
                .strip_prefix(&root)
                .map_err(|e| e.to_string())?
                .to_string_lossy()
                .replace('\\', "/");
            if is_library_index(&relative) || !supported(&relative) {
                continue;
            }
            count += 1;
            if count > 40000 {
                return Err("Biblioteca excede 40 mil arquivos.".into());
            }
            bytes = bytes
                .checked_add(io(fs::metadata(&path))?.len())
                .ok_or("Tamanho da biblioteca excede o limite numerico.")?;
            let ext = Path::new(&relative)
                .extension()
                .unwrap_or_default()
                .to_string_lossy()
                .to_ascii_lowercase();
            if is_ui_file(&relative) {
                ui += 1;
            }
            if ["png", "jpg", "jpeg", "tga"].contains(&ext.as_str()) {
                textures += 1;
                if is_ui_texture(&relative) {
                    ui_textures += 1;
                }
            }
        }
    }
    Ok(
        json!({"metadataVersion":STATS_VERSION,"count":count,"bytes":bytes,"ui":ui,"textures":textures,"uiTextures":ui_textures}),
    )
}
impl VanillaJobs {
    pub fn new(data: &Path) -> Self {
        let endpoint = if std::env::var_os("BUI_RUST_TEST").is_some() {
            std::env::var("BUI_VANILLA_RELEASES_URL").ok()
        } else {
            None
        };
        Self::with_endpoint(data, endpoint)
    }
    fn with_endpoint(data: &Path, endpoint: Option<String>) -> Self {
        let test_origin = endpoint
            .as_ref()
            .and_then(|s| reqwest::Url::parse(s).ok())
            .filter(|u| u.host_str() == Some("127.0.0.1"))
            .map(|u| u.origin().ascii_serialization());
        Self {
            root: data.join("vanilla"),
            inner: Arc::new(Mutex::new(Inner {
                state: json!({"phase":"idle"}),
                control: None,
                releases: None,
            })),
            endpoint: endpoint.unwrap_or_else(|| {
                "https://api.github.com/repos/Mojang/bedrock-samples/releases?per_page=40".into()
            }),
            test_origin,
        }
    }
    pub fn status(&self) -> Result<Value> {
        Ok(self
            .inner
            .lock()
            .map_err(|_| "Estado da instalação indisponível.")?
            .state
            .clone())
    }
    fn destination(&self) -> Result<PathBuf> {
        let file = self.root.join("destination.json");
        match fs::read(file) {
            Ok(bytes) => {
                let selection: Option<PathBuf> =
                    serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
                Ok(selection.unwrap_or_else(|| self.root.clone()))
            }
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(self.root.clone()),
            Err(e) => Err(e.to_string()),
        }
    }
    #[cfg(any(feature = "desktop", test))]
    fn set_destination(&self, directory: Option<&Path>) -> Result<Value> {
        let inner = self.inner.lock().map_err(|_| "Estado indisponível.")?;
        if inner.control.is_some() {
            return Err("Aguarde ou cancele a instalação antes de mudar a pasta.".into());
        }
        let destination = directory
            .map(|directory| {
                let directory = canonical(directory)?;
                let target = safe_join(&directory, CUSTOM_LIBRARY_FOLDER)?;
                io(fs::create_dir_all(&target))?;
                let target = canonical(&target)?;
                io(tempfile::NamedTempFile::new_in(&target))?;
                Ok::<_, String>(target)
            })
            .transpose()?;
        io(fs::create_dir_all(&self.root))?;
        atomic_write(
            &self.root.join("destination.json"),
            &serde_json::to_vec(&destination).map_err(|e| e.to_string())?,
            false,
        )?;
        Ok(json!({"path":path_string(&self.destination()?),"custom":destination.is_some()}))
    }
    pub fn cancel(&self) -> Result<Value> {
        let mut inner = self
            .inner
            .lock()
            .map_err(|_| "Estado da instalação indisponível.")?;
        if let Some(c) = inner.control.take() {
            c.cancel.store(true, Ordering::Release);
            let _ = c.signal.send(true);
            inner.state = json!({"phase":"cancelled","id":c.id});
        }
        Ok(inner.state.clone())
    }
    fn progress(&self, c: &Control, phase: &str, received: u64, total: u64) {
        if let Ok(mut inner) = self.inner.lock() {
            if inner.control.as_ref().is_some_and(|job| job.id == c.id)
                && !c.cancel.load(Ordering::Acquire)
            {
                inner.state["phase"] = json!(phase);
                inner.state["id"] = json!(c.id);
                inner.state["received"] = json!(received);
                inner.state["total"] = json!(total);
                inner.state["elapsedMs"] = json!(c.started.elapsed().as_millis() as u64);
                if phase == "download" {
                    inner.state["bytesPerSecond"] =
                        json!(received as f64 / c.started.elapsed().as_secs_f64().max(0.1));
                }
            }
        }
    }
    fn describe(&self, c: &Control, label: &str, source: Option<&str>) {
        if let Ok(mut inner) = self.inner.lock() {
            if inner.control.as_ref().is_some_and(|job| job.id == c.id)
                && !c.cancel.load(Ordering::Acquire)
            {
                inner.state["file"] = json!(label);
                if let Some(source) = source {
                    inner.state["source"] = json!(source);
                }
            }
        }
    }
    pub fn libraries(&self) -> Result<Vec<Value>> {
        match fs::read(self.root.join("libraries.json")) {
            Ok(bytes) => serde_json::from_slice(&bytes)
                .map_err(|e| format!("Índice de bibliotecas inválido; arquivos preservados: {e}")),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(vec![]),
            Err(e) => Err(e.to_string()),
        }
    }
    fn repaired_libraries(&self) -> Result<Vec<Value>> {
        let libraries = self.libraries()?;
        if libraries.iter().all(has_library_stats) {
            return Ok(libraries);
        }
        let Some(managed) = canonical(&self.root).ok() else {
            return Ok(libraries);
        };
        let mut repairs = Vec::new();
        for metadata in &libraries {
            if has_library_stats(metadata) {
                continue;
            }
            let Some(path) = metadata["root"].as_str().map(PathBuf::from) else {
                continue;
            };
            let Ok(root) = canonical(path) else { continue };
            if root == managed || !root.starts_with(&managed) {
                continue;
            }
            repairs.push((metadata, summarize_library(&root)));
        }
        if repairs.is_empty() {
            return Ok(libraries);
        }
        self.persist_library_repairs(repairs)
    }

    fn persist_library_repairs(&self, repairs: Vec<(&Value, Result<Value>)>) -> Result<Vec<Value>> {
        // A download or removal can finish while the legacy resources are counted.
        let _guard = self.inner.lock().map_err(|_| "Estado indisponível.")?;
        let mut latest = self.libraries()?;
        let mut changed = false;
        for (old, summary) in repairs {
            let Some(metadata) = latest
                .iter_mut()
                .find(|metadata| metadata["id"] == old["id"] && metadata["root"] == old["root"])
            else {
                continue;
            };
            if has_library_stats(metadata) {
                continue;
            }
            let summary = summary?;
            metadata["metadataVersion"] = summary["metadataVersion"].clone();
            for key in STATS_FIELDS {
                metadata[key] = summary[key].clone();
            }
            changed = true;
        }
        if changed {
            let index = self.root.join("libraries.json");
            atomic_write(
                &index,
                &serde_json::to_vec_pretty(&latest).map_err(|e| e.to_string())?,
                true,
            )?;
        }
        Ok(latest)
    }
    pub fn metadata(&self, id: &str) -> Result<Value> {
        self.repaired_libraries()?
            .into_iter()
            .find(|m| m["id"] == id)
            .ok_or("Biblioteca não encontrada.".into())
    }
    fn active(&self) -> Value {
        self.root
            .parent()
            .and_then(|p| fs::read(p.join("resource-sources.json")).ok())
            .and_then(|b| serde_json::from_slice::<Value>(&b).ok())
            .map(|v| v["vanillaId"].clone())
            .unwrap_or(Value::Null)
    }
    pub async fn request(&self, a: Value) -> Result<Value> {
        // Recover a download completed by the previous build whose completion reply lacked id.
        if a["action"] == "install-official"
            && a["tag"].is_null()
            && a["channel"].is_null()
            && self.active().is_null()
        {
            if let Some(metadata) = self.libraries()?.into_iter().rev().find(|m| {
                m["official"]["tag"].is_string()
                    && m["root"]
                        .as_str()
                        .is_some_and(|r| Path::new(r).join("ui").is_dir())
            }) {
                let mut inner = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                if inner.control.is_none() {
                    inner.state = json!({"phase":"completed","id":metadata["id"],"metadata":metadata,"reused":true});
                    return Ok(inner.state.clone());
                }
            }
        }
        match a["action"].as_str().unwrap_or_default() {
            "status" => self.status(),
            "cancel" => self.cancel(),
            "active-metadata" => {
                let active = self.active();
                Ok(self
                    .libraries()?
                    .into_iter()
                    .find(|row| row["id"] == active)
                    .unwrap_or(Value::Null))
            }
            "retire-replaced" => self.retire_replaced(field(&a, "id")?),
            #[cfg(feature = "desktop")]
            "destination" => {
                let path = self.destination()?;
                Ok(json!({"path":path_string(&path),"custom":path!=self.root}))
            }
            #[cfg(feature = "desktop")]
            "choose-destination" => {
                let selected = tokio::task::spawn_blocking(|| {
                    crate::service::choose_folder("Pasta para novas bibliotecas vanilla")
                })
                .await
                .map_err(|e| e.to_string())?;
                selected.map_or(Ok(Value::Null), |path| self.set_destination(Some(&path)))
            }
            #[cfg(feature = "desktop")]
            "default-destination" => self.set_destination(None),
            "list" => {
                let jobs = self.clone();
                let libraries = tokio::task::spawn_blocking(move || jobs.repaired_libraries())
                    .await
                    .map_err(|error| error.to_string())??;
                Ok(json!({"active":self.active(),"libraries":libraries,"state":self.status()?}))
            }
            "releases" => Ok(json!(self.releases(None, a["refresh"] == true).await?)),
            "recommended" => self.recommended(a["channel"].as_str(), false, None).await,
            "check-updates" => {
                let active = self.active();
                let installed = self
                    .libraries()?
                    .into_iter()
                    .find(|m| m["id"] == active)
                    .unwrap_or(Value::Null);
                let channel = a["channel"].as_str().unwrap_or_else(|| {
                    if installed["official"]["prerelease"] == true {
                        "preview"
                    } else {
                        "release"
                    }
                });
                let latest = self
                    .recommended(Some(channel), a["refresh"] == true, None)
                    .await?;
                let can_auto_update = can_auto_update(&installed, &latest);
                Ok(
                    json!({"updateAvailable":can_auto_update||installed["official"]["tag"].is_null()||installed["official"]["prerelease"]!=latest["prerelease"],"canAutoUpdate":can_auto_update,"installed":installed,"latest":latest,"channel":channel}),
                )
            }
            "install-official" | "install-main" | "repair" => self.start(a),
            #[cfg(feature = "desktop")]
            "import" => {
                let mut request = a;
                if request["action"] == "import"
                    && ["folder", "zip"].contains(&request["kind"].as_str().unwrap_or_default())
                {
                    let folder = request["kind"] == "folder";
                    let selected = tokio::task::spawn_blocking(move || {
                        if folder {
                            crate::service::choose_folder("Importar biblioteca vanilla")
                        } else {
                            crate::service::choose_file("Importar biblioteca vanilla", &["zip"])
                        }
                    })
                    .await
                    .map_err(|e| e.to_string())?;
                    let Some(selected) = selected else {
                        return Ok(Value::Null);
                    };
                    request["source"] = json!(path_string(&selected));
                }
                self.start(request)
            }
            #[cfg(feature = "desktop")]
            "delete" => {
                let id = field(&a, "id")?.to_owned();
                if self.active() == id {
                    return Err(
                        "Esta biblioteca está ativa. Ative outra antes de excluir esta.".into(),
                    );
                }
                let metadata = self.metadata(&id)?;
                let label = metadata["label"]
                    .as_str()
                    .unwrap_or("Biblioteca vanilla")
                    .to_owned();
                let confirmed=tokio::task::spawn_blocking(move||rfd::MessageDialog::new().set_title("Excluir biblioteca vanilla").set_description(format!("Excluir {label}? Os recursos baixados desta biblioteca serão removidos. Seus projetos e arquivos JSON pessoais não serão alterados.")).set_buttons(rfd::MessageButtons::YesNo).show()==rfd::MessageDialogResult::Yes).await.map_err(|e|e.to_string())?;
                if !confirmed {
                    return Ok(json!(false));
                }
                let jobs = self.clone();
                tokio::task::spawn_blocking(move || jobs.remove_library(&id))
                    .await
                    .map_err(|e| e.to_string())?
            }
            _ => Err("Ação de biblioteca inválida.".into()),
        }
    }
    fn start(&self, request: Value) -> Result<Value> {
        let c = {
            let mut inner = self
                .inner
                .lock()
                .map_err(|_| "Estado da instalação indisponível.")?;
            if inner.control.is_some() {
                return Err("Já há uma instalação em andamento.".into());
            }
            let (signal, _) = watch::channel(false);
            let c = Control {
                id: format!("library-{}", uuid::Uuid::new_v4()),
                destination: self.destination()?,
                started: Instant::now(),
                cancel: Arc::new(AtomicBool::new(false)),
                signal,
            };
            inner.state = json!({"phase":"iniciando","id":c.id});
            inner.control = Some(c.clone());
            c
        };
        let state = json!({"phase":"iniciando","id":c.id});
        let jobs = self.clone();
        tokio::spawn(async move {
            if let Err(error) = jobs.run(request, &c).await {
                if let Ok(mut inner) = jobs.inner.lock() {
                    if inner
                        .control
                        .as_ref()
                        .is_some_and(|current| current.id == c.id)
                    {
                        inner.control = None;
                        inner.state = if c.cancel.load(Ordering::Acquire) {
                            json!({"phase":"cancelled","id":c.id})
                        } else {
                            json!({"phase":"failed","id":c.id,"error":error})
                        };
                    }
                }
            }
        });
        Ok(state)
    }
    fn remove_library(&self, id: &str) -> Result<Value> {
        let mut inner = self.inner.lock().map_err(|_| "Estado indisponível.")?;
        if inner.control.is_some() {
            return Err(
                "Aguarde ou cancele a instalação em andamento antes de excluir uma biblioteca."
                    .into(),
            );
        }
        if self.active() == id {
            return Err("A biblioteca está ativa.".into());
        }
        let mut libraries = self.libraries()?;
        let metadata = libraries
            .iter()
            .find(|m| m["id"] == id)
            .ok_or("Biblioteca não encontrada.")?;
        let root = if let Some(custom) = metadata["storageRoot"].as_str() {
            let path = canonical(custom)?;
            if path.file_name().and_then(|name| name.to_str()) != Some(CUSTOM_LIBRARY_FOLDER) {
                return Err("Pasta externa da biblioteca inválida.".into());
            }
            path
        } else {
            canonical(&self.root)?
        };
        let owned = safe_join(&root, id)?;
        let physical = canonical(field(metadata, "root")?)?;
        if !physical.starts_with(&owned) || owned == root {
            return Err(
                "O caminho da biblioteca não pertence ao cache gerenciado; nada foi apagado."
                    .into(),
            );
        }
        if metadata["storageRoot"].is_string() {
            let proof: Value =
                serde_json::from_slice(&io(fs::read(safe_join(&owned, "library-index.json")?))?)
                    .map_err(|error| error.to_string())?;
            if physical != owned || proof["id"] != id || proof["root"] != metadata["root"] {
                return Err("A pasta externa não possui o índice da biblioteca cadastrada.".into());
            }
        }
        let trash = safe_join(&root, &format!(".removed-{}", uuid::Uuid::new_v4()))?;
        io(fs::rename(&owned, &trash))?;
        libraries.retain(|m| m["id"] != id);
        if let Err(error) = atomic_write(
            &self.root.join("libraries.json"),
            &serde_json::to_vec_pretty(&libraries).map_err(|e| e.to_string())?,
            true,
        ) {
            let _ = fs::rename(&trash, &owned);
            return Err(error);
        }
        if inner.state["id"] == id {
            inner.state = json!({"phase":"idle"});
        }
        drop(inner);
        io(fs::remove_dir_all(trash))?;
        Ok(json!(true))
    }
    fn retire_replaced(&self, id: &str) -> Result<Value> {
        let active = self.active();
        if active.is_null() || active == id {
            return Ok(json!(false));
        }
        let libraries = self.libraries()?;
        let Some(old) = libraries.iter().find(|row| row["id"] == id) else {
            return Ok(json!(false));
        };
        let Some(current) = libraries.iter().find(|row| row["id"] == active) else {
            return Ok(json!(false));
        };
        if !can_auto_update(old, &current["official"])
            || !Path::new(field(current, "root")?).join("ui").is_dir()
        {
            return Ok(json!(false));
        }
        self.remove_library(id)
    }
    fn client(&self) -> Result<reqwest::Client> {
        reqwest::Client::builder()
            .https_only(self.test_origin.is_none())
            .user_agent("Bedrock-UI-Manager-Rust")
            .connect_timeout(Duration::from_secs(15))
            .timeout(Duration::from_secs(180))
            .redirect(reqwest::redirect::Policy::limited(5))
            .build()
            .map_err(|e| e.to_string())
    }
    fn validate_url(&self, url: &str) -> Result<reqwest::Url> {
        let parsed = reqwest::Url::parse(url).map_err(|e| e.to_string())?;
        if !parsed.username().is_empty()
            || parsed.password().is_some()
            || !(parsed.scheme() == "https"
                || self.test_origin.as_deref()
                    == Some(parsed.origin().ascii_serialization().as_str()))
        {
            return Err("Use HTTPS sem credenciais.".into());
        }
        Ok(parsed)
    }
    async fn fetch(&self, url: &str, control: Option<&Control>) -> Result<reqwest::Response> {
        let request = self.client()?.get(self.validate_url(url)?).send();
        let response = if let Some(c) = control { let mut rx = c.signal.subscribe(); c.check()?; tokio::select! { biased; _ = rx.changed() => return Err(CANCELLED.into()), reply = request => reply } } else { request.await }.map_err(|e| format!("Não foi possível conectar ao servidor: {e}"))?;
        if !response.status().is_success() {
            return Err(format!(
                "O servidor respondeu com HTTP {}.",
                response.status().as_u16()
            ));
        }
        Ok(response)
    }
    async fn body(
        &self,
        mut response: reqwest::Response,
        control: Option<&Control>,
        max: usize,
    ) -> Result<Vec<u8>> {
        let mut bytes = vec![];
        let mut receiver = control.map(|c| c.signal.subscribe());
        loop {
            let chunk = if let Some(c) = control { c.check()?; tokio::select! { biased; _ = receiver.as_mut().ok_or("Cancelamento indisponível.")?.changed() => return Err(CANCELLED.into()), chunk = response.chunk() => chunk } } else { response.chunk().await }.map_err(|e| e.to_string())?;
            let Some(chunk) = chunk else { break };
            if bytes.len() + chunk.len() > max {
                return Err("Resposta do servidor excede o limite.".into());
            }
            bytes.extend_from_slice(&chunk);
        }
        Ok(bytes)
    }
    async fn releases(&self, control: Option<&Control>, refresh: bool) -> Result<Vec<Value>> {
        if !refresh {
            let inner = self.inner.lock().map_err(|_| "Estado indisponível.")?;
            if let Some((time, rows)) = &inner.releases {
                if time.elapsed() < Duration::from_secs(300) {
                    return Ok(rows.clone());
                }
            }
        }
        let rows = match self.api_releases(control).await {
            Ok(rows) if !rows.is_empty() => rows,
            result if self.test_origin.is_some() => return result,
            Err(error) if error == CANCELLED => return Err(error),
            _ => self.public_releases(control).await?,
        };
        if let Ok(mut inner) = self.inner.lock() {
            inner.releases = Some((Instant::now(), rows.clone()));
        }
        Ok(rows)
    }
    async fn public_releases(&self, control: Option<&Control>) -> Result<Vec<Value>> {
        let feed_url = format!("{MOJANG_RELEASES}.atom");
        let (feed, version) = tokio::join!(
            async {
                let response = self.fetch(&feed_url, control).await?;
                self.body(response, control, 2 * 1024 * 1024).await
            },
            async {
                let response = self.fetch(MOJANG_VERSION, control).await?;
                self.body(response, control, 128 * 1024).await
            }
        );
        if let Some(c) = control {
            c.check()?;
        }
        let feed = feed
            .ok()
            .and_then(|bytes| String::from_utf8(bytes).ok())
            .unwrap_or_default();
        let version: Value = version
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default();
        let rows = fallback_releases(&feed, version["latest"]["version"].as_str());
        if rows.is_empty() {
            return Err("Não foi possível consultar as versões oficiais da Mojang.".into());
        }
        Ok(rows)
    }
    async fn api_releases(&self, control: Option<&Control>) -> Result<Vec<Value>> {
        let response = self.fetch(&self.endpoint, control).await?;
        let raw: Vec<Value> =
            serde_json::from_slice(&self.body(response, control, 8 * 1024 * 1024).await?)
                .map_err(|e| format!("Lista de releases inválida: {e}"))?;
        let mut rows = vec![];
        for r in raw {
            if r["draft"] == true {
                continue;
            }
            for asset in r["assets"].as_array().cloned().unwrap_or_default() {
                let url = asset["browser_download_url"].as_str().unwrap_or_default();
                let official = url
                    .starts_with("https://github.com/Mojang/bedrock-samples/releases/download/")
                    || self
                        .test_origin
                        .as_ref()
                        .is_some_and(|o| url.starts_with(&(o.clone() + "/")));
                if official
                    && asset["name"]
                        .as_str()
                        .is_some_and(|n| n.ends_with("-full.zip"))
                {
                    rows.push(json!({"tag":r["tag_name"],"name":asset["name"],"url":url,"size":asset["size"],"digest":asset["digest"],"prerelease":r["prerelease"],"published":r["published_at"],"repository":"Mojang/bedrock-samples"}));
                }
            }
        }
        Ok(rows)
    }
    async fn release(&self, tag: Option<&str>, control: Option<&Control>) -> Result<Value> {
        self.releases(control, false)
            .await?
            .into_iter()
            .filter(|r| tag.map_or(r["prerelease"] == false, |tag| r["tag"] == tag))
            .max_by_key(|r| release_version(&r["tag"]))
            .ok_or("Nenhuma release oficial completa correspondente foi encontrada.".into())
    }
    async fn recommended(
        &self,
        channel: Option<&str>,
        refresh: bool,
        control: Option<&Control>,
    ) -> Result<Value> {
        let preview = match channel.unwrap_or("release") {
            "release" => false,
            "preview" => true,
            _ => return Err("Canal vanilla inválido.".into()),
        };
        self.releases(control, refresh)
            .await?
            .into_iter()
            .filter(|row| row["prerelease"].as_bool() == Some(preview))
            .max_by_key(|row| release_version(&row["tag"]))
            .ok_or("Não há pacote completo disponível neste canal.".into())
    }
    async fn run(&self, request: Value, c: &Control) -> Result<()> {
        io(fs::create_dir_all(&self.root))?;
        if c.destination != self.root && !c.destination.is_dir() {
            return Err(
                "A pasta escolhida está indisponível. Reconecte o disco ou escolha outra pasta."
                    .into(),
            );
        }
        let mut official = Value::Null;
        let mut label = request["label"]
            .as_str()
            .unwrap_or("Biblioteca vanilla")
            .to_owned();
        let mut origin;
        let input = if request["action"] == "import" && request["kind"] == "folder" {
            let source = canonical(field(&request, "source")?)?;
            origin = path_string(&source);
            Input::Folder(source)
        } else if request["action"] == "import" && request["kind"] == "zip" {
            let path = canonical(field(&request, "source")?)?;
            origin = path_string(&path);
            Input::Zip { path, _guard: None }
        } else {
            let url = if request["action"] == "import" {
                field(&request, "url")?.to_owned()
            } else if request["action"] == "install-main" {
                let response = self
                    .fetch(
                        "https://api.github.com/repos/Mojang/bedrock-samples/commits/main",
                        Some(c),
                    )
                    .await?;
                let commit: Value =
                    serde_json::from_slice(&self.body(response, Some(c), 1024 * 1024).await?)
                        .map_err(|e| e.to_string())?;
                let sha = field(&commit, "sha")?;
                if sha.len() != 40 || !sha.chars().all(|ch| ch.is_ascii_hexdigit()) {
                    return Err("Commit inválido.".into());
                }
                label = format!("Main · {}", &sha[..8]);
                official = json!({"tag":"main","commit":sha});
                format!("https://codeload.github.com/Mojang/bedrock-samples/zip/{sha}")
            } else {
                let repaired = if request["action"] == "repair" {
                    Some(self.metadata(self.active().as_str().ok_or("Nenhuma biblioteca ativa.")?)?)
                } else {
                    None
                };
                let tag = repaired
                    .as_ref()
                    .and_then(|m| m["official"]["tag"].as_str())
                    .or(request["tag"].as_str());
                official = if tag.is_some() {
                    self.release(tag, Some(c)).await?
                } else {
                    self.recommended(request["channel"].as_str(), false, Some(c))
                        .await?
                };
                label = field(&official, "tag")?.to_owned();
                field(&official, "url")?.to_owned()
            };
            origin = url.clone();
            self.describe(c, &label, Some(&url));
            let temporary = io(tempfile::Builder::new()
                .prefix(".download-")
                .tempfile_in(&c.destination))?;
            let mut output = tokio::fs::File::from_std(io(temporary.reopen())?);
            let mut response = match self.fetch(&url, Some(c)).await {
                Err(error)
                    if matches!(
                        error.as_str(),
                        "O servidor respondeu com HTTP 403."
                            | "O servidor respondeu com HTTP 404."
                            | "O servidor respondeu com HTTP 429."
                    ) && request["digest"].is_null()
                        && url.starts_with(&format!("{MOJANG_RELEASES}/download/"))
                        && release_version(&official["tag"]).is_some() =>
                {
                    let tag = field(&official, "tag")?;
                    let source = format!(
                        "https://codeload.github.com/Mojang/bedrock-samples/zip/refs/tags/{tag}"
                    );
                    let response = self.fetch(&source, Some(c)).await?;
                    self.describe(c, &label, Some(&source));
                    origin = source.clone();
                    official["url"] = json!(source);
                    official["digest"] = Value::Null;
                    response
                }
                result => result?,
            };
            let total = response.content_length().unwrap_or_default();
            if total > 256 * 1024 * 1024 {
                return Err("ZIP excede 256 MiB.".into());
            }
            let mut received = 0;
            let mut digest = Sha256::new();
            let mut receiver = c.signal.subscribe();
            let mut last = Instant::now();
            self.progress(c, "download", 0, total);
            loop {
                c.check()?;
                let chunk = tokio::select! { biased; _ = receiver.changed() => return Err(CANCELLED.into()), chunk = response.chunk() => chunk }.map_err(|e| e.to_string())?;
                let Some(chunk) = chunk else { break };
                received += chunk.len() as u64;
                if received > 256 * 1024 * 1024 {
                    return Err("ZIP excede 256 MiB.".into());
                }
                output.write_all(&chunk).await.map_err(|e| e.to_string())?;
                digest.update(&chunk);
                if last.elapsed() > Duration::from_millis(100) {
                    self.progress(c, "download", received, total);
                    last = Instant::now();
                }
            }
            output.flush().await.map_err(|e| e.to_string())?;
            drop(output);
            self.progress(c, "verificando", received, total);
            if let Some(expected) = official["digest"].as_str().or(request["digest"].as_str()) {
                if expected != format!("sha256:{:x}", digest.finalize()) {
                    return Err("O SHA-256 do download não corresponde ao informado.".into());
                }
            }
            Input::Zip {
                path: temporary.path().to_path_buf(),
                _guard: Some(temporary),
            }
        };
        c.check()?;
        let jobs = self.clone();
        let c = c.clone();
        tokio::task::spawn_blocking(move || jobs.install(input, label, origin, official, &c))
            .await
            .map_err(|e| e.to_string())?
    }
    fn install(
        &self,
        input: Input,
        label: String,
        origin: String,
        official: Value,
        c: &Control,
    ) -> Result<()> {
        c.check()?;
        let stage = io(tempfile::Builder::new()
            .prefix(".install-")
            .tempdir_in(&c.destination))?;
        let mut files = vec![];
        let mut total = 0;
        let mut seen = HashSet::new();
        match &input {
            Input::Zip { path, .. } => {
                let mut archive =
                    zip::ZipArchive::new(io(fs::File::open(path))?).map_err(|e| e.to_string())?;
                if archive.len() > 60000 {
                    return Err("ZIP excede 60 mil entradas.".into());
                }
                let mut names = vec![];
                for i in 0..archive.len() {
                    c.check()?;
                    let entry = archive.by_index(i).map_err(|e| e.to_string())?;
                    let name = entry.name().to_owned();
                    if name.len() > 4096 || name.split('/').count() > 64 {
                        return Err(
                            "Caminho do ZIP excede os limites de tamanho ou profundidade.".into(),
                        );
                    }
                    let trimmed = name.trim_end_matches('/');
                    if !trimmed.is_empty() {
                        safe_join(stage.path(), trimmed)?;
                    }
                    names.push(name);
                }
                let mut ui_roots: HashMap<String, Vec<usize>> = HashMap::new();
                let mut texture_roots = HashSet::new();
                for (index, name) in names.iter().enumerate() {
                    let components = name.split('/').collect::<Vec<_>>();
                    for position in 0..components.len().saturating_sub(1) {
                        let prefix = if position == 0 {
                            String::new()
                        } else {
                            format!("{}/", components[..position].join("/"))
                        };
                        if components[position].eq_ignore_ascii_case("textures") {
                            texture_roots.insert(prefix.clone());
                        }
                        if components[position].eq_ignore_ascii_case("ui")
                            && !(position > 0
                                && components[position - 1].eq_ignore_ascii_case("textures"))
                            && is_ui_file(&name[prefix.len()..])
                        {
                            ui_roots.entry(prefix).or_default().push(index);
                        }
                    }
                }
                // textures/ui/ also contains JSON (nine-slice metadata). File
                // counts alone can select that directory and discard every layout.
                let mut roots = Vec::new();
                let mut inspected = 0u64;
                for (prefix, candidates) in ui_roots {
                    c.check()?;
                    let mut has_ui_document = false;
                    for index in &candidates {
                        c.check()?;
                        let mut entry = archive
                            .by_index(*index)
                            .map_err(|error| error.to_string())?;
                        if entry.size() > 8 * 1024 * 1024 {
                            continue;
                        }
                        let mut bytes = Vec::new();
                        io(entry
                            .by_ref()
                            .take(8 * 1024 * 1024 + 1)
                            .read_to_end(&mut bytes))?;
                        inspected += bytes.len() as u64;
                        if inspected > 32 * 1024 * 1024 {
                            return Err("Inspeção das raízes JSON UI excede 32 MiB.".into());
                        }
                        if bytes.len() > 8 * 1024 * 1024 {
                            continue;
                        }
                        let bytes = bytes.strip_prefix(&[0xef, 0xbb, 0xbf]).unwrap_or(&bytes);
                        let Ok(text) = std::str::from_utf8(bytes) else {
                            continue;
                        };
                        let Ok(value) = json5::from_str::<Value>(text) else {
                            continue;
                        };
                        if value["namespace"]
                            .as_str()
                            .is_some_and(|value| !value.trim().is_empty())
                            || value["ui_defs"].is_array()
                        {
                            has_ui_document = true;
                            break;
                        }
                    }
                    if has_ui_document {
                        let has_textures = texture_roots.contains(&prefix);
                        let has_ui_defs = candidates.iter().any(|index| {
                            names[*index].eq_ignore_ascii_case(&format!("{prefix}ui/_ui_defs.json"))
                        });
                        let pack_directory = prefix
                            .trim_end_matches('/')
                            .rsplit('/')
                            .next()
                            .is_some_and(|name| name.eq_ignore_ascii_case("resource_pack"));
                        roots.push((
                            prefix,
                            has_textures,
                            has_ui_defs,
                            pack_directory,
                            candidates.len(),
                        ));
                    }
                }
                let prefix = roots
                    .into_iter()
                    .max_by_key(|(prefix, textures, definitions, pack, count)| {
                        (
                            *textures,
                            *definitions,
                            *pack,
                            *count,
                            std::cmp::Reverse(prefix.len()),
                            prefix.clone(),
                        )
                    })
                    .map(|(prefix, _, _, _, _)| prefix)
                    .ok_or("Nenhuma biblioteca de JSON UI encontrada no ZIP.")?;
                let count = names
                    .iter()
                    .filter(|name| {
                        name.strip_prefix(&prefix).is_some_and(|relative| {
                            supported(relative) && !is_library_index(relative)
                        })
                    })
                    .count();
                self.progress(c, "extraindo", 0, count as u64);
                for (i, name) in names.iter().enumerate() {
                    c.check()?;
                    let Some(relative) = name.strip_prefix(&prefix).filter(|r| {
                        !r.is_empty() && !r.ends_with('/') && supported(r) && !is_library_index(r)
                    }) else {
                        continue;
                    };
                    let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
                    if entry.unix_mode().is_some_and(|m| m & 0o170000 == 0o120000) {
                        return Err("ZIP contém links não suportados.".into());
                    }
                    let size = entry.size();
                    self.copy_entry(
                        &mut entry,
                        relative,
                        size,
                        stage.path(),
                        &mut files,
                        &mut total,
                        &mut seen,
                        c,
                    )?;
                    if files.len() % 64 == 0 {
                        self.describe(c, relative, None);
                        self.progress(c, "extraindo", files.len() as u64, count as u64);
                    }
                }
            }
            Input::Folder(root) => {
                let root = find_folder(root, c)?;
                let mut pending = vec![root.clone()];
                let mut entries = vec![];
                while let Some(dir) = pending.pop() {
                    c.check()?;
                    if dir.components().count() > root.components().count() + 64 {
                        return Err("Pasta excede profundidade máxima.".into());
                    }
                    for entry in io(fs::read_dir(&dir))? {
                        c.check()?;
                        let entry = io(entry)?;
                        let kind = io(entry.file_type())?;
                        if kind.is_symlink()
                            || [".git", "node_modules"]
                                .contains(&entry.file_name().to_string_lossy().as_ref())
                        {
                            continue;
                        }
                        if kind.is_dir() {
                            pending.push(entry.path());
                        } else if kind.is_file() && supported(&entry.file_name().to_string_lossy())
                        {
                            entries.push(entry.path());
                            if entries.len() > 40000 {
                                return Err("Biblioteca excede 40 mil arquivos.".into());
                            }
                        }
                    }
                }
                for (i, file) in entries.iter().enumerate() {
                    c.check()?;
                    let relative = file
                        .strip_prefix(&root)
                        .map_err(|e| e.to_string())?
                        .to_string_lossy()
                        .replace('\\', "/");
                    if is_library_index(&relative) {
                        continue;
                    }
                    self.copy_entry(
                        &mut io(fs::File::open(file))?,
                        &relative,
                        io(fs::metadata(file))?.len(),
                        stage.path(),
                        &mut files,
                        &mut total,
                        &mut seen,
                        c,
                    )?;
                    if i % 64 == 0 {
                        self.describe(c, &relative, None);
                        self.progress(c, "copiando", (i + 1) as u64, entries.len() as u64);
                    }
                }
            }
        }
        c.check()?;
        let ui = files
            .iter()
            .filter(|file| file["relative"].as_str().is_some_and(is_ui_file))
            .count();
        if ui == 0 {
            return Err("A biblioteca não contém JSON UI.".into());
        }
        let textures = files.iter().filter(|file| file["image"] == true).count();
        let ui_textures = files
            .iter()
            .filter(|file| {
                file["image"] == true && file["relative"].as_str().is_some_and(is_ui_texture)
            })
            .count();
        self.progress(c, "indexando", files.len() as u64, files.len() as u64);
        let destination = c.destination.join(&c.id);
        let mut metadata = json!({"id":c.id,"root":path_string(&destination),"label":label,"origin":origin,"official":official,"created":now(),"metadataVersion":STATS_VERSION,"count":files.len(),"bytes":total,"ui":ui,"textures":textures,"uiTextures":ui_textures});
        if c.destination != self.root {
            metadata["storageRoot"] = json!(path_string(&c.destination));
        }
        let mut full = metadata.clone();
        full["files"] = json!(files);
        atomic_write(
            &stage.path().join("library-index.json"),
            &serde_json::to_vec(&full).map_err(|e| e.to_string())?,
            false,
        )?;
        let mut inner = self
            .inner
            .lock()
            .map_err(|_| "Estado da instalação indisponível.")?;
        c.check()?;
        if !inner.control.as_ref().is_some_and(|job| job.id == c.id) {
            return Err(CANCELLED.into());
        }
        let mut libraries = self.libraries()?;
        libraries.push(metadata.clone());
        io(fs::rename(stage.path(), &destination))?;
        if let Err(error) = atomic_write(
            &self.root.join("libraries.json"),
            &serde_json::to_vec_pretty(&libraries).map_err(|e| e.to_string())?,
            true,
        ) {
            let _ = fs::rename(&destination, stage.path());
            return Err(error);
        }
        inner.state = json!({"phase":"completed","id":c.id,"metadata":metadata});
        inner.control = None;
        Ok(())
    }
    #[allow(clippy::too_many_arguments)]
    fn copy_entry(
        &self,
        input: &mut impl Read,
        relative: &str,
        size: u64,
        root: &Path,
        files: &mut Vec<Value>,
        total: &mut u64,
        seen: &mut HashSet<String>,
        c: &Control,
    ) -> Result<()> {
        c.check()?;
        if size > 64 * 1024 * 1024 || *total + size > MAX_BYTES || files.len() >= 40000 {
            return Err("Biblioteca excede os limites de tamanho.".into());
        }
        if !seen.insert(relative.to_lowercase()) {
            return Err(format!("Caminho duplicado no ZIP: {relative}"));
        }
        let target = safe_join(root, relative)?;
        io(fs::create_dir_all(
            target.parent().ok_or("Destino inválido.")?,
        ))?;
        let mut out = io(fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(target))?;
        let mut bytes = 0;
        let mut buffer = [0u8; 32768];
        let mut digest = Sha256::new();
        loop {
            c.check()?;
            let n = io(input.read(&mut buffer))?;
            if n == 0 {
                break;
            }
            bytes += n as u64;
            if bytes > 64 * 1024 * 1024 || *total + bytes > MAX_BYTES {
                return Err("Biblioteca excede os limites de tamanho.".into());
            }
            io(out.write_all(&buffer[..n]))?;
            digest.update(&buffer[..n]);
        }
        if bytes != size {
            return Err("Arquivo extraído tem tamanho inconsistente.".into());
        }
        *total += bytes;
        files.push(json!({"relative":relative,"size":bytes,"sha256":format!("{:x}",digest.finalize()),"image":(["png","jpg","jpeg","tga"].contains(&Path::new(relative).extension().unwrap_or_default().to_string_lossy().to_lowercase().as_str()))}));
        Ok(())
    }
}
fn find_folder(root: &Path, c: &Control) -> Result<PathBuf> {
    if root.join("ui").is_dir() {
        return Ok(root.to_path_buf());
    }
    for name in [
        "resource_pack",
        "bedrock-samples-main/resource_pack",
        "bedrock-samples-main/bedrock-samples-main/resource_pack",
    ] {
        c.check()?;
        let path = root.join(name);
        if path.join("ui").is_dir() {
            return Ok(path);
        }
    }
    Err("Pasta não contém resource_pack/ui/.".into())
}
