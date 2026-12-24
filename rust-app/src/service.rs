use crate::{packs::*, storage::*};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
};

pub struct Service {
    pub store: Store,
    pub(crate) ore_roots: std::collections::HashSet<PathBuf>,
    pub(crate) watched: Vec<PathBuf>,
    stamps: HashMap<PathBuf, String>,
    requested: Vec<String>,
    ui_world: Option<PathBuf>,
    pub vanilla: crate::vanilla::VanillaJobs,
}
pub fn resource_snapshot(roots: &[PathBuf]) -> HashMap<PathBuf, String> {
    fn visit(dir: &Path, depth: usize, next: &mut HashMap<PathBuf, String>) -> Result<()> {
        if depth > 64 {
            return Err("Pack excede a profundidade máxima.".into());
        }
        for entry in fs::read_dir(dir).map_err(|e| e.to_string())? {
            let entry = entry.map_err(|e| e.to_string())?;
            let kind = entry.file_type().map_err(|e| e.to_string())?;
            if kind.is_symlink()
                || [".git", "node_modules"].contains(&entry.file_name().to_string_lossy().as_ref())
            {
                continue;
            }
            let file = entry.path();
            if kind.is_dir() {
                visit(&file, depth + 1, next)?;
            } else if kind.is_file() {
                let ext = file
                    .extension()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_lowercase();
                if !["json", "jsonc", "png", "jpg", "jpeg", "tga", "lang"].contains(&ext.as_str()) {
                    continue;
                }
                // Windows directory entries already contain size and timestamps.
                // Avoid a second filesystem query and JSON rows for every file
                // on every two-second monitor tick.
                if let Ok(meta) = entry.metadata() {
                    next.insert(file, format!("{}:{:?}", meta.len(), meta.modified()));
                    if next.len() > 40000 {
                        return Err("Pasta excede 40 mil arquivos.".into());
                    }
                }
            }
        }
        Ok(())
    }
    let mut next = HashMap::new();
    for root in roots {
        if root.is_file() {
            if let Ok(meta) = fs::metadata(root) {
                next.insert(
                    root.clone(),
                    format!("{}:{:?}", meta.len(), meta.modified()),
                );
            }
        } else {
            let mut source = HashMap::new();
            if visit(root, 0, &mut source).is_ok() {
                next.extend(source);
            }
        }
    }
    next
}
fn argstr(v: &Value) -> Result<&str> {
    v.as_str().ok_or("Parâmetro de texto inválido.".into())
}
fn field<'a>(v: &'a Value, key: &str) -> Result<&'a str> {
    argstr(&v[key])
}
fn array(v: &Value) -> Result<&Vec<Value>> {
    v.as_array().ok_or("Lista inválida.".into())
}

pub(crate) fn choose_folder(title: &str) -> Option<PathBuf> {
    rfd::FileDialog::new().set_title(title).pick_folder()
}
pub(crate) fn choose_file(title: &str, extensions: &[&str]) -> Option<PathBuf> {
    rfd::FileDialog::new()
        .set_title(title)
        .add_filter(title, extensions)
        .pick_file()
}
fn save_file(name: &str, extensions: &[&str]) -> Option<PathBuf> {
    rfd::FileDialog::new()
        .set_file_name(name)
        .add_filter("Arquivo", extensions)
        .save_file()
}
pub(crate) fn data_bytes(data: &str, mime: &str, max: usize) -> Result<Vec<u8>> {
    if data.len() > max * 2 {
        return Err("Imagem muito grande.".into());
    }
    let prefix = format!("data:{mime};base64,");
    let bytes = B64
        .decode(data.strip_prefix(&prefix).ok_or("Formato incompatível.")?)
        .map_err(|_| "Base64 inválido.")?;
    if bytes.len() > max {
        return Err("Arquivo muito grande.".into());
    }
    Ok(bytes)
}
impl Service {
    fn select_ui_world(&mut self, world: PathBuf, relative: &str) -> Result<Value> {
        let vanilla = self.base_root();
        let roots = self.crafting_sources();
        let result = if relative.is_empty() {
            crate::world_ui_source::list_ui_files(&world, &roots, vanilla.as_deref())?
        } else {
            crate::world_ui_source::resolve(&world, relative, &roots, vanilla.as_deref())?
        };
        self.ui_world = Some(world);
        Ok(result)
    }

    fn world_ui_source(&mut self, request: &Value) -> Result<Value> {
        let action = field(request, "action")?;
        if action == "list" {
            let vanilla = self.base_root();
            let Some(world) = self.ui_world.as_ref() else {
                return crate::world_ui_source::list_vanilla_ui_files(vanilla.as_deref());
            };
            let roots = self.crafting_sources();
            return crate::world_ui_source::list_ui_files(world, &roots, vanilla.as_deref());
        }
        if action == "choose" {
            let Some(root) = choose_folder("Selecione a pasta do mundo Bedrock (com level.dat)")
            else {
                return Ok(Value::Null);
            };
            return self
                .select_ui_world(canonical(root)?, request["relative"].as_str().unwrap_or(""));
        }
        let relative = field(request, "relative")?;
        if self.ui_world.is_none() && matches!(action, "resolve" | "open") {
            let vanilla = self
                .base_root()
                .ok_or("Instale ou selecione a biblioteca vanilla para procurar arquivos.")?;
            let resolution = crate::world_ui_source::resolve_vanilla_ui_file(&vanilla, relative)?;
            if action == "resolve" {
                return Ok(resolution);
            }
            let requested_path = field(request, "candidate")?;
            let candidate = resolution["candidates"]
                .as_array()
                .and_then(|rows| rows.iter().find(|row| row["path"] == requested_path))
                .ok_or("O arquivo vanilla n\u{00e3}o est\u{00e1} mais dispon\u{00ed}vel. Atualize a lista e tente novamente.")?;
            let root = Path::new(field(candidate, "packRoot")?);
            let source = self.store.folder(root, "vanilla", None)?;
            let file = self.store.read(Path::new(requested_path))?;
            return Ok(json!({"file":file,"source":source,"candidate":candidate}));
        }
        let world = self
            .ui_world
            .as_ref()
            .ok_or("Selecione primeiro a pasta do mundo.")?;
        let vanilla = self.base_root();
        let roots = self.crafting_sources();
        let resolution =
            crate::world_ui_source::resolve(world, relative, &roots, vanilla.as_deref())?;
        match action {
            "resolve" => Ok(resolution),
            "open" => {
                let requested_path = field(request, "candidate")?;
                let candidate = resolution["candidates"]
                    .as_array()
                    .and_then(|rows| rows.iter().find(|row| row["path"] == requested_path))
                    .ok_or("A pilha mudou. Procure o arquivo novamente.")?;
                let root = Path::new(field(candidate, "packRoot")?);
                let role = if candidate["source"] == "vanilla" {
                    "vanilla"
                } else {
                    "project"
                };
                let source = self.store.folder(root, role, None)?;
                let file = self.store.read(Path::new(requested_path))?;
                Ok(json!({"file":file,"source":source,"candidate":candidate}))
            }
            _ => Err("Ação desconhecida.".into()),
        }
    }

    fn captured_ui_source(&mut self, link: &Value) -> Result<Value> {
        let mut locations = crate::world_ui_source::capture_catalogs();
        locations.extend(self.crafting_sources());
        if let Some(files) = link["files"].as_array() {
            if files.is_empty() || files.len() > 32 {
                return Err("A captura deve registrar entre 1 e 32 telas.".into());
            }
            let mut results = Vec::with_capacity(files.len());
            let mut missing = Vec::new();
            for entry in files {
                let mut exact = link.clone();
                exact["file"] = entry["file"].clone();
                exact["root"] = entry["root"].clone();
                let candidate = crate::world_ui_source::resolve_form_capture(&exact, &locations)?;
                if candidate.is_null() {
                    missing.push(json!({"file": entry["file"], "root": entry["root"]}));
                    continue;
                }
                let root = Path::new(field(&candidate, "packRoot")?);
                let source = self.store.folder(root, "project", None)?;
                let file = self.store.read(Path::new(field(&candidate, "path")?))?;
                results.push(json!({"file":file,"source":source,"candidate":candidate}));
            }
            return Ok(json!({"files":results,"missing":missing}));
        }
        let candidate = crate::world_ui_source::resolve_form_capture(link, &locations)?;
        if candidate.is_null() {
            return Ok(Value::Null);
        }
        let root = Path::new(field(&candidate, "packRoot")?);
        let source = self.store.folder(root, "project", None)?;
        let file = self.store.read(Path::new(field(&candidate, "path")?))?;
        Ok(json!({"file":file,"source":source,"candidate":candidate}))
    }

    pub fn crafting_assets(&self) -> Vec<PathBuf> {
        let mut roots = vec![];
        if let Some(base) = self.base_root() {
            roots.push(base.clone());
            if let Some(parent) = base.parent() {
                let bp = parent.join("behavior_pack");
                if bp.is_dir() {
                    roots.push(bp);
                }
            }
        }
        roots
    }
    pub fn crafting_sources(&self) -> Vec<PathBuf> {
        let mut roots = vec![];
        let mut sources: Vec<_> = self.store.sources.iter().collect();
        sources.sort_by_key(|(root, _)| path_string(root));
        for (root, source) in sources {
            if source["role"] == "vanilla" {
                continue;
            }
            if !roots.contains(root) {
                roots.push(root.clone());
            }
            if let Some(links) = source["packLinks"]["links"].as_array() {
                for link in links {
                    if let Some(path) = link["root"].as_str() {
                        let p = PathBuf::from(path);
                        if p.is_dir() && !roots.contains(&p) {
                            roots.push(p);
                        }
                    }
                }
            }
        }
        roots
    }
    pub fn clear_open_requests(&mut self) {
        self.requested.clear();
    }
    pub fn new(data: PathBuf) -> Result<Self> {
        let mut service = Self {
            ore_roots: std::collections::HashSet::new(),
            vanilla: crate::vanilla::VanillaJobs::new(&data),
            store: Store::new(data)?,
            watched: vec![],
            stamps: HashMap::new(),
            requested: vec![],
            ui_world: None,
        };
        #[cfg(debug_assertions)]
        if std::env::var_os("BUI_RUST_TEST").is_some() {
            if let Some(root) = std::env::var_os("BUI_RUST_TEST_ROOT") {
                service.store.folder(Path::new(&root), "project", None)?;
            }
        }
        for file in std::env::args().skip(1) {
            let p = Path::new(&file);
            if p.is_file()
                && ["json", "jsonc", "lang"].contains(
                    &p.extension()
                        .unwrap_or_default()
                        .to_string_lossy()
                        .to_lowercase()
                        .as_str(),
                )
            {
                let p = canonical(p)?;
                service.store.allowed.insert(p.clone());
                service.requested.push(path_string(&p));
            }
        }
        Ok(service)
    }
    pub(crate) fn base_root(&self) -> Option<PathBuf> {
        self.store.settings["vanillaPath"]
            .as_str()
            .map(PathBuf::from)
            .filter(|p| p.exists())
            .or_else(|| {
                if std::env::var_os("BUI_RUST_TEST").is_some() {
                    return None;
                }
                dirs::document_dir()
                    .map(|p| p.join("bedrock-samples-main/bedrock-samples-main/resource_pack"))
                    .filter(|p| p.exists())
            })
    }
    fn defaults(&mut self) -> Result<Value> {
        let mut loaded = vec![];
        let mut errors = vec![];
        let mut unavailable = vec![];
        let base = self.base_root();
        if let Some(root) = &base {
            match self.store.folder(root, "vanilla", None) {
                Ok(v) => loaded.push(v),
                Err(e) => errors.push(e),
            }
        }
        for source in self.store.settings["sources"]
            .as_array()
            .cloned()
            .unwrap_or_default()
        {
            match field(&source, "root").and_then(|p| {
                self.store
                    .folder(Path::new(p), "extra", source["mount"].as_str())
            }) {
                Ok(v) => loaded.push(v),
                Err(e) => {
                    errors.push(e);
                    unavailable.push(source);
                }
            }
        }
        Ok(
            json!({"loaded":loaded,"errors":errors,"unavailable":unavailable,"vanillaMissing":if base.is_none(){json!({"root":null,"tried":[]})}else{Value::Null}}),
        )
    }
    pub(crate) fn refresh(&mut self, root: &Path) -> Result<Value> {
        let old = self
            .store
            .sources
            .get(root)
            .cloned()
            .ok_or("Pack não está aberto.")?;
        self.store.folder(
            root,
            old["role"].as_str().unwrap_or("project"),
            old["mount"].as_str(),
        )
    }
    pub fn resource_changes(&mut self) -> Result<Value> {
        let roots = self.watched.clone();
        self.apply_resource_snapshot(&roots, resource_snapshot(&roots))
    }
    pub fn watched_roots(&self) -> Vec<PathBuf> {
        self.watched.clone()
    }
    pub fn apply_resource_snapshot(
        &mut self,
        roots: &[PathBuf],
        next: HashMap<PathBuf, String>,
    ) -> Result<Value> {
        if roots != self.watched {
            return Ok(json!([]));
        }
        let mut changes = vec![];
        for (file, stamp) in &next {
            if self.stamps.get(file) != Some(stamp) {
                self.store.allowed.insert(file.clone());
                let root = self
                    .watched
                    .iter()
                    .filter(|r| file.starts_with(r))
                    .max_by_key(|p| p.components().count());
                let relative = root
                    .and_then(|r| file.strip_prefix(r).ok())
                    .map(|p| p.to_string_lossy().replace('\\', "/"));
                let source = root.and_then(|r| self.store.sources.get(r));
                changes.push(json!({"path":path_string(file),"source":root.filter(|r|self.store.sources.contains_key(*r)).map(|r|path_string(r)),"relative":relative,"image":(["png","jpg","jpeg","tga"].contains(&file.extension().unwrap_or_default().to_string_lossy().as_ref())),"role":source.map(|v|&v["role"]),"type":if self.stamps.contains_key(file){"changed"}else{"created"}}));
            }
        }
        for file in self.stamps.keys() {
            if !next.contains_key(file) {
                let source = self.store.sources.iter().find(|(r, _)| file.starts_with(r));
                changes.push(json!({"path":path_string(file),"source":source.map(|(r,_)|path_string(r)),"relative":source.and_then(|(r,_)|file.strip_prefix(r).ok()).map(|p|p.to_string_lossy().replace('\\',"/")),"type":"deleted"}));
            }
        }
        self.stamps = next;
        Ok(json!(changes))
    }
    pub fn dispatch(&mut self, name: &str, args: &[Value]) -> Result<Value> {
        let null = Value::Null;
        let a = args.first().unwrap_or(&null);
        match name {
            "openFilesReady" => Ok(json!(std::mem::take(&mut self.requested))),
            "worldUiSource" => self.world_ui_source(a),
            "capturedUiSource" => self.captured_ui_source(a),
            "defaults" => self.defaults(),
            "open" => {
                let files = rfd::FileDialog::new()
                    .add_filter("JSON UI", &["json", "jsonc", "lang"])
                    .pick_files()
                    .unwrap_or_default();
                let mut result = vec![];
                for file in files {
                    let file = canonical(file)?;
                    self.store.allowed.insert(file.clone());
                    result.push(self.store.read(&file)?);
                }
                Ok(json!(result))
            }
            "folder" | "addSource" => {
                let Some(root) = choose_folder(if name == "folder" {
                    "Abrir resource pack"
                } else {
                    "Adicionar fonte de recursos"
                }) else {
                    return Ok(Value::Null);
                };
                let role = if name == "folder" { "project" } else { "extra" };
                let source = self.store.folder(&root, role, a["mount"].as_str())?;
                if name == "addSource" {
                    let mut sources = self.store.settings["sources"]
                        .as_array()
                        .cloned()
                        .unwrap_or_default();
                    sources.retain(|v| v["root"] != source["root"]);
                    sources.push(json!({"root":source["root"],"mount":source["mount"]}));
                    self.store.settings["sources"] = json!(sources);
                    self.store
                        .persist("resource-sources.json", &self.store.settings)?;
                }
                Ok(source)
            }
            "removeSource" => {
                let id = argstr(a)?;
                if let Some(sources) = self.store.settings["sources"].as_array_mut() {
                    sources.retain(|v| v["root"] != id);
                }
                self.store.sources.remove(Path::new(id));
                self.store
                    .persist("resource-sources.json", &self.store.settings)?;
                Ok(json!(true))
            }
            "samples" => {
                if let Some(root) = self.base_root() {
                    let mut source = self.store.folder(&root, "vanilla", None)?;
                    source["openAsProject"] = json!(true);
                    Ok(source)
                } else {
                    Ok(Value::Null)
                }
            }
            "vanillaBase" => {
                if a["action"] == "status" {
                    return Ok(json!({"root":self.base_root().map(|p|path_string(&p)),"tried":[]}));
                }
                if a["action"] != "choose" {
                    return Err("Ação de base vanilla inválida.".into());
                }
                let Some(selected) = choose_folder("Escolher samples do Minecraft") else {
                    return Ok(Value::Null);
                };
                let root = [
                    selected.clone(),
                    selected.join("resource_pack"),
                    selected.join("bedrock-samples-main/resource_pack"),
                    selected.join("bedrock-samples-main/bedrock-samples-main/resource_pack"),
                ]
                .into_iter()
                .find(|p| p.join("ui").is_dir() && p.join("textures").is_dir())
                .ok_or("Não foi encontrado um resource_pack válido.")?;
                self.store.settings["vanillaPath"] = json!(path_string(&root));
                self.store
                    .persist("resource-sources.json", &self.store.settings)?;
                self.store.folder(&root, "vanilla", None)
            }
            "choosePackFolder" => {
                let Some(root) = choose_folder("Pasta onde o pack será criado") else {
                    return Ok(Value::Null);
                };
                let root = canonical(root)?;
                if self.store.protected(&root) {
                    return Err("Escolha uma pasta fora das referências.".into());
                }
                self.store.parents.insert(root.clone());
                Ok(json!(path_string(&root)))
            }
            "createPack" => {
                let parent = canonical(field(a, "parent")?)?;
                if !self.store.parents.contains(&parent) {
                    return Err("Escolha a pasta pelo diálogo do aplicativo.".into());
                }
                let root = create_pack(
                    &parent,
                    field(a, "name")?,
                    a["description"]
                        .as_str()
                        .unwrap_or("Interface criada no Bedrock UI Manager"),
                    field(a, "ui")?,
                )?;
                let folder = self.store.folder(&root, "project", None)?;
                let file = folder["files"]
                    .as_array()
                    .and_then(|rows| {
                        rows.iter().find(|r| {
                            r["relative"].as_str().is_some_and(|p| {
                                p.starts_with("ui/") && !p.ends_with("_ui_defs.json")
                            })
                        })
                    })
                    .cloned()
                    .unwrap_or(Value::Null);
                Ok(json!({"folder":folder,"file":file["relative"]}))
            }
            "read" | "inspectFile" | "openRequested" | "openRecent" => {
                let p = PathBuf::from(argstr(a)?);
                if name == "openRecent" {
                    if !self
                        .store
                        .recents
                        .iter()
                        .any(|r| r["path"] == path_string(&p))
                    {
                        return Err("Arquivo não está nos recentes.".into());
                    }
                    self.store.allowed.insert(canonical(&p)?);
                }
                if name == "openRequested" {
                    self.store.authorized(&p)?;
                }
                if name == "inspectFile" {
                    self.store.inspect(&p)
                } else {
                    self.store.read(&p)
                }
            }
            "index" | "diskState" => {
                let files = array(a)?;
                if files.len() > 5000 {
                    return Err("Seleção excede 5 mil arquivos.".into());
                }
                let files = files
                    .iter()
                    .map(|file| argstr(file).map(PathBuf::from))
                    .collect::<Result<Vec<_>>>()?;
                let workers = if files.len() >= 64 {
                    std::thread::available_parallelism()
                        .map(usize::from)
                        .unwrap_or(1)
                        .min(8)
                } else {
                    1
                };
                let partial =
                    name == "diskState" || args.get(1).is_some_and(|v| v["partial"] == true);
                Ok(json!(self.store.index_rows(&files, partial, workers)?))
            }
            "context" => {
                let p = self.store.authorized(Path::new(argstr(a)?))?;
                for ancestor in p.ancestors().skip(1).take(8) {
                    if self.store.sources.contains_key(ancestor) {
                        return self.refresh(ancestor);
                    }
                    if ancestor.join("manifest.json").exists() {
                        return self.store.folder(ancestor, "project", None);
                    }
                }
                Ok(Value::Null)
            }
            "reindexProject" => self.refresh(&canonical(argstr(a)?)?),
            "save" => {
                let text = field(a, "text")?;
                let original = a["file"]
                    .as_str()
                    .filter(|p| !p.is_empty())
                    .map(PathBuf::from);
                let choose = original.is_none()
                    || a["copy"] == true
                    || a["saveAs"] == true
                    || original.as_ref().is_some_and(|p| self.store.protected(p));
                let target = if choose {
                    let default = original
                        .as_ref()
                        .and_then(|p| p.file_name())
                        .and_then(|n| n.to_str())
                        .or(a["hint"].as_str())
                        .unwrap_or("minha_ui.json");
                    let Some(file) = save_file(default, &["json", "jsonc", "lang"]) else {
                        return Ok(Value::Null);
                    };
                    file
                } else {
                    self.store
                        .authorized(original.as_ref().ok_or("Arquivo inválido.")?)?
                };
                if self.store.protected(&target) {
                    return Err("As referências são somente leitura.".into());
                }
                if a["copy"] != true
                    && a["openElsewhere"].as_array().is_some_and(|rows| {
                        rows.iter().any(|v| {
                            v.as_str()
                                .is_some_and(|p| canonical(p).ok() == canonical(&target).ok())
                        })
                    })
                {
                    return Err("Este arquivo já está aberto em outra aba.".into());
                }
                let same = original
                    .as_ref()
                    .is_some_and(|p| canonical(p).ok() == canonical(&target).ok());
                let result = atomic_save(
                    &target,
                    text,
                    if same { a["expected"].as_str() } else { None },
                    !same,
                )?;
                if result["conflict"] != true {
                    let target = canonical(target)?;
                    self.store.allowed.insert(target.clone());
                    self.store.record(&target)?;
                }
                Ok(result)
            }
            "acceptDependency" => {
                let p = self.store.authorized(Path::new(field(a, "file")?))?;
                Ok(json!(decode(&io(fs::read(p))?).text == field(a, "text")?))
            }
            "recents" => Ok(json!(self
                .store
                .recents
                .iter()
                .filter_map(|r| r["path"].as_str())
                .collect::<Vec<_>>())),
            "recentEntries" => Ok(json!(crate::home::recent_entries(
                &self.store.recents,
                &self.store.data
            ))),
            "removeRecent" => {
                self.store.recents.retain(|r| r["path"] != *a);
                self.store
                    .persist("recent-files.json", &json!(self.store.recents))?;
                Ok(json!(true))
            }
            "recentThumbnail" => {
                let file = field(a, "file")?;
                if !self.store.recents.iter().any(|r| r["path"] == file) {
                    return Err("Abra o arquivo antes de salvar sua thumbnail.".into());
                }
                let (bytes, extension) = crate::home::thumbnail(field(a, "image")?)?;
                let dir = self.store.data.join("thumbnails");
                io(fs::create_dir_all(&dir))?;
                atomic_write(
                    &dir.join(format!("{}.{extension}", hash(file.as_bytes()))),
                    &bytes,
                    false,
                )?;
                for row in &mut self.store.recents {
                    if row["path"] == file {
                        row["thumbnail"] = a["image"].clone();
                    }
                }
                self.store
                    .persist("recent-files.json", &json!(self.store.recents))?;
                Ok(json!(true))
            }
            "library" => {
                if a.is_null() {
                    return Ok(
                        fs::read_to_string(self.store.data.join("editor-library.json"))
                            .ok()
                            .and_then(|s| serde_json::from_str::<Value>(&s).ok())
                            .unwrap_or(json!({"presets":[],"templates":[]})),
                    );
                }
                if !a["presets"].is_array()
                    || !a["templates"].is_array()
                    || a.to_string().len() > 2 * 1024 * 1024
                {
                    return Err("Biblioteca inválida ou maior que 2 MB.".into());
                }
                self.store.persist("editor-library.json", a)?;
                Ok(a.clone())
            }
            "image" | "imageSnapshot" | "imageHash" => {
                let p = self.store.authorized(Path::new(argstr(a)?))?;
                let bytes = io(fs::read(&p))?;
                if name == "imageHash" {
                    Ok(json!(hash(&bytes)))
                } else if name == "imageSnapshot" {
                    Ok(json!({"data":image_data(&p,&bytes)?,"hash":hash(&bytes)}))
                } else {
                    Ok(json!(image_data(&p, &bytes)?))
                }
            }
            "exportTexturePalette" => {
                let (extension, text) = crate::storage::palette_export(a)?;
                let filename = format!("bedrock-ui-manager-palette.{extension}");
                let Some(path) = save_file(&filename, &[extension]) else {
                    return Ok(Value::Null);
                };
                if self.store.protected(&path) {
                    return Err("Destino somente leitura.".into());
                }
                atomic_write(&path, text.as_bytes(), true)?;
                Ok(json!(true))
            }
            "renderExport" | "saveTextureProject" => {
                let (filename, extension, bytes) = if name == "renderExport" {
                    let format = field(a, "format")?;
                    if !["png", "gif"].contains(&format) {
                        return Err("Formato inválido.".into());
                    }
                    let bytes = data_bytes(
                        field(a, "data")?,
                        &format!("image/{format}"),
                        48 * 1024 * 1024,
                    )?;
                    image::load_from_memory(&bytes).map_err(|_| "Imagem inválida.")?;
                    let filename = a["filename"].as_str().filter(|value| {
                        !value.is_empty()
                            && value.len() <= 180
                            && !value.starts_with(['.', ' '])
                            && !value.ends_with(['.', ' '])
                            && !value.contains(['/', '\\', ':', '*', '?', '"', '<', '>', '|'])
                            && !value.chars().any(char::is_control)
                    });
                    (
                        format!("{}.{format}", filename.unwrap_or("ui-render")),
                        format.to_owned(),
                        bytes,
                    )
                } else {
                    (
                        format!(
                            "{}.bedrock-ui-texture.json",
                            a["name"].as_str().unwrap_or("textura")
                        ),
                        "json".into(),
                        field(a, "text")?.as_bytes().to_vec(),
                    )
                };
                let destination =
                    if std::env::var_os("BUI_RUST_TEST").is_some() && a["testPath"].is_string() {
                        let p = PathBuf::from(field(a, "testPath")?);
                        let base = std::env::var_os("BUI_RUST_TEST_ROOT")
                            .ok_or("Raiz de teste ausente.")?;
                        if !canonical(p.parent().ok_or("Pasta ausente.")?)?
                            .starts_with(canonical(base)?)
                        {
                            return Err("Pasta de teste não autorizada.".into());
                        }
                        if !p
                            .extension()
                            .is_some_and(|ext| ext.eq_ignore_ascii_case(&extension))
                        {
                            return Err("Extensão de teste incompatível.".into());
                        }
                        Some(p)
                    } else {
                        save_file(&filename, &[&extension])
                    };
                let Some(p) = destination else {
                    return Ok(Value::Null);
                };
                if self.store.protected(&p) {
                    return Err("Destino somente leitura.".into());
                }
                atomic_write(&p, &bytes, true)?;
                Ok(
                    json!({"path":path_string(&p),"name":p.file_name().unwrap_or_default().to_string_lossy(),"bytes":bytes.len()}),
                )
            }
            "entityAsset" | "clickSound" => {
                let kind = a.as_str().unwrap_or_default();
                let images = ["skin", "reference"].contains(&kind);
                let extensions = if name == "clickSound" {
                    vec!["ogg", "wav", "mp3"]
                } else if images {
                    vec!["png"]
                } else {
                    vec!["json", "jsonc"]
                };
                let Some(p) = choose_file("Selecionar recurso", &extensions) else {
                    return Ok(Value::Null);
                };
                if io(fs::metadata(&p))?.len() > 16 * 1024 * 1024 {
                    return Err("Recurso maior que 16 MB.".into());
                }
                let bytes = io(fs::read(&p))?;
                let mut result = json!({"path":path_string(&p),"name":p.file_name().unwrap_or_default().to_string_lossy()});
                if name == "clickSound" {
                    let ext = p.extension().unwrap_or_default().to_string_lossy();
                    result["data"] = json!(format!(
                        "data:audio/{};base64,{}",
                        if ext == "mp3" { "mpeg" } else { &ext },
                        B64.encode(bytes)
                    ));
                } else if images {
                    result["image"] = json!(image_data(&p, &bytes)?);
                } else {
                    result["text"] = json!(decode(&bytes).text);
                }
                Ok(result)
            }
            "entityDefaults" => {
                for file in [
                    "horse_v3.geo.json",
                    "horse_v2.geo.json",
                    "horse_v1.geo.json",
                ] {
                    if let Some(base) = self.base_root() {
                        let relative = format!("models/entity/{file}");
                        if let Ok(text) = fs::read_to_string(base.join(&relative)) {
                            return Ok(json!({"horse":parse_json(&text)?,"source":relative}));
                        }
                    }
                }
                Ok(json!({"horse":null,"source":null}))
            }
            "recipeLibrary" => {
                let Some(base) = self.base_root() else {
                    return Ok(json!([]));
                };
                let folder = base
                    .parent()
                    .ok_or("Base inválida.")?
                    .join("behavior_pack/recipes");
                let rows=scan(&folder,false).unwrap_or_default().into_iter().filter(|f|f["path"].as_str().is_some_and(|p|p.ends_with(".json"))).take(3000).map(|f|json!({"name":f["relative"],"text":fs::read_to_string(f["path"].as_str().unwrap_or_default()).unwrap_or_default()})).collect::<Vec<_>>();
                Ok(json!(rows))
            }
            "behaviorSource" => {
                let root = if let Some(root) = a["root"].as_str() {
                    canonical(root)?
                } else {
                    let Some(root) = choose_folder("Behavior Pack — análise estática") else {
                        return Ok(Value::Null);
                    };
                    canonical(root)?
                };
                if a["root"].is_string()
                    && !self.store.sources.contains_key(&root)
                    && !self.watched.contains(&root)
                    && !self.store.sources.values().any(|s| {
                        s["packLinks"]["links"].as_array().is_some_and(|links| {
                            links
                                .iter()
                                .any(|p| p["root"].as_str().is_some_and(|p| Path::new(p) == root))
                        })
                    })
                {
                    return Err("Selecione o Behavior Pack pelo diálogo.".into());
                }
                let mut files = vec![];
                let mut total = 0;
                for row in scan(&root, true)? {
                    let file = PathBuf::from(field(&row, "path")?);
                    let ext = file.extension().unwrap_or_default().to_string_lossy();
                    if !["js", "mcfunction"].contains(&ext.as_ref())
                        && file.file_name().unwrap_or_default() != "manifest.json"
                    {
                        continue;
                    }
                    let bytes = io(fs::read(&file))?;
                    total += bytes.len();
                    if bytes.len() > 32 * 1024 * 1024
                        || total > 128 * 1024 * 1024
                        || files.len() >= 5000
                    {
                        return Err("BP excede os limites de análise.".into());
                    }
                    files.push(json!({"name":row["relative"],"text":decode(&bytes).text}));
                }
                Ok(json!({"root":path_string(&root),"files":files}))
            }
            "watchResources" => {
                let roots = array(&a["sources"])?;
                let docs = a["documents"].as_array().cloned().unwrap_or_default();
                let mut sources: Vec<PathBuf> = roots
                    .iter()
                    .filter_map(Value::as_str)
                    .map(PathBuf::from)
                    .filter(|r| self.store.sources.contains_key(r))
                    // The bundled Vanilla library is immutable from the editor.
                    // Scanning its thousands of files on every watcher refresh
                    // adds seconds to startup and recurring filesystem work.
                    .filter(|r| {
                        self.store
                            .sources
                            .get(r)
                            .is_some_and(|source| source["role"] != "vanilla")
                    })
                    .collect();
                sources.sort();
                sources.dedup();
                let vanilla_roots: Vec<PathBuf> = self
                    .store
                    .sources
                    .iter()
                    .filter(|(_, source)| source["role"] == "vanilla")
                    .map(|(root, _)| root.clone())
                    .collect();
                let mut watched = sources.clone();
                watched.extend(
                    docs.iter()
                        .filter_map(Value::as_str)
                        .map(PathBuf::from)
                        .filter(|p| self.store.allowed.contains(p))
                        .filter(|p| !sources.iter().any(|root| p.starts_with(root)))
                        .filter(|p| !vanilla_roots.iter().any(|root| p.starts_with(root))),
                );
                watched.sort();
                watched.dedup();
                if watched == self.watched {
                    return Ok(
                        json!({"sources":watched.len(),"documents":docs.len(),"reusedSnapshot":true}),
                    );
                }
                let added: Vec<PathBuf> = watched
                    .iter()
                    .filter(|root| !self.watched.contains(root))
                    .cloned()
                    .collect();
                self.stamps
                    .retain(|file, _| watched.iter().any(|root| file.starts_with(root)));
                // Preserve old baselines: registering a new tab must not absorb
                // an external edit before the poller has reported it.
                for (file, stamp) in resource_snapshot(&added) {
                    self.stamps.entry(file).or_insert(stamp);
                }
                self.watched = watched;
                Ok(
                    json!({"sources":self.watched.len(),"documents":docs.len(),"reusedSnapshot":false}),
                )
            }
            "reloadResources" => self.resource_changes(),
            "archive" => {
                let Some(p) = choose_file(
                    "Abrir ZIP / MCPACK / MCADDON",
                    &["zip", "mcpack", "mcaddon"],
                ) else {
                    return Ok(Value::Null);
                };
                let (_, roots, behaviors) = import_archive(&p, &self.store.data.join("imports"))?;
                let root=roots.first().ok_or("O pacote contém apenas Behavior Packs; a seleção de BP será implementada em seguida.")?;
                let mut result = self.store.folder(root, "archive", None)?;
                result["label"] = json!(p.file_name().unwrap_or_default().to_string_lossy());
                result["warnings"] = json!([]);
                result["behaviorPacks"] = json!(behaviors
                    .iter()
                    .map(
                        |r| json!({"root":path_string(r),"label":r.file_name().unwrap_or_default().to_string_lossy()})
                    )
                    .collect::<Vec<_>>());
                Ok(result)
            }
            "exportPreview" | "exportZip" | "exportFolder" => {
                let entries = export_entries(&self.store, a)?;
                let summary = json!({"files":entries.len(),"bytes":entries.values().map(Vec::len).sum::<usize>(),"entries":entries.iter().map(|(name,bytes)|json!({"relative":name,"bytes":bytes.len(),"sha256":hash(bytes)})).collect::<Vec<_>>(),"outside":[],"warnings":[]});
                if name == "exportPreview" {
                    return Ok(summary);
                }
                if name == "exportZip" {
                    let Some(p) = save_file("meu_resource_pack.zip", &["zip", "mcpack"]) else {
                        return Ok(Value::Null);
                    };
                    if self.store.protected(&p)
                        || a["project"]
                            .as_str()
                            .is_some_and(|root| p.starts_with(root))
                    {
                        return Err("Escolha um destino fora do pack e das referências.".into());
                    }
                    atomic_write(&p, &zip_bytes(&entries)?, true)?;
                    Ok(json!(path_string(&p)))
                } else {
                    let Some(parent) = choose_folder("Criar pasta de exportação aqui") else {
                        return Ok(Value::Null);
                    };
                    if self.store.protected(&parent)
                        || a["project"]
                            .as_str()
                            .is_some_and(|root| parent.starts_with(root))
                    {
                        return Err("Escolha um destino fora do pack e das referências.".into());
                    }
                    let stage = io(tempfile::Builder::new()
                        .prefix("ui-export-")
                        .tempdir_in(&parent))?;
                    for (name, bytes) in &entries {
                        let file = safe_join(stage.path(), name)?;
                        io(fs::create_dir_all(
                            file.parent().ok_or("Destino inválido.")?,
                        ))?;
                        io(fs::write(file, bytes))?;
                    }
                    let p = stage.keep();
                    let mut result = summary;
                    result["path"] = json!(path_string(&p));
                    Ok(result)
                }
            }
            "saveProjectText" | "saveProjectUi" | "registerUi" => {
                let root = self.store.writable_root(a)?;
                let relative = if name == "registerUi" {
                    "ui/_ui_defs.json"
                } else {
                    field(a, "relative")?
                };
                if name == "saveProjectText" && !relative.starts_with("texts/") {
                    return Err("Localização deve ficar em texts/.".into());
                }
                if name != "saveProjectText" && !relative.starts_with("ui/") {
                    return Err("UI deve ficar em ui/.".into());
                }
                let text = field(a, "text")?;
                if text.len() > 32 * 1024 * 1024 {
                    return Err("Texto maior que 32 MiB.".into());
                }
                if name != "saveProjectText" {
                    parse_json(text)?;
                }
                let target = safe_join(&root, relative)?;
                io(fs::create_dir_all(
                    target.parent().ok_or("Destino inválido.")?,
                ))?;
                if a["expected"].is_null() && target.exists() {
                    return Err("O arquivo já existe. Abra-o antes de substituir.".into());
                }
                let outcome = atomic_save(&target, text, a["expected"].as_str(), false)?;
                if outcome["conflict"] == true {
                    return Ok(outcome);
                }
                self.store.allowed.insert(canonical(&target)?);
                Ok(json!({"folder":self.refresh(&root)?,"path":path_string(&target)}))
            }
            "importImage" => {
                let root = self.store.writable_root(a)?;
                let relative = field(a, "relative")?;
                if !relative.starts_with("textures/") {
                    return Err("Imagem deve ficar em textures/.".into());
                }
                let target = safe_join(&root, relative)?;
                if target.exists() {
                    return Err("Já existe uma imagem com esse nome.".into());
                }
                let Some(source) = choose_file("Imagem", &["png", "jpg", "jpeg", "tga"]) else {
                    return Ok(Value::Null);
                };
                if source.extension() != target.extension() {
                    return Err("Extensões de origem e destino devem ser iguais.".into());
                }
                io(fs::create_dir_all(
                    target.parent().ok_or("Destino inválido.")?,
                ))?;
                let bytes = io(fs::read(source))?;
                image_data(&target, &bytes)?;
                use std::io::Write;
                let mut out = io(fs::OpenOptions::new()
                    .write(true)
                    .create_new(true)
                    .open(&target))?;
                io(out.write_all(&bytes))?;
                Ok(
                    json!({"folder":self.refresh(&root)?,"texture":relative.rsplit_once('.').map(|v|v.0).unwrap_or(relative)}),
                )
            }
            "recovery" => self.recovery(a),
            "thirdPartyNotices" => Ok(json!(include_str!(
                "../frontend/licenses/THIRD_PARTY_NOTICES.txt"
            ))),
            "logFailure" => {
                use std::io::Write;
                let mut f = io(fs::OpenOptions::new()
                    .create(true)
                    .append(true)
                    .open(self.store.data.join("technical.log")))?;
                io(writeln!(f, "{} {}", now(), a))?;
                Ok(Value::Null)
            }
            _ => self.extended(name, a),
        }
    }
    fn recovery(&mut self, a: &Value) -> Result<Value> {
        let root = self.store.data.join("recovery");
        io(fs::create_dir_all(&root))?;
        let draft_path = |id: &str| -> Result<PathBuf> {
            if id.is_empty()
                || id.len() > 120
                || !id
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
            {
                return Err("Identificador de rascunho inválido.".into());
            }
            Ok(root.join(format!("{id}.json")))
        };
        match a["action"].as_str().unwrap_or_default() {
            "write" | "import" => {
                for mut draft in a["drafts"].as_array().cloned().unwrap_or_default() {
                    if a["action"] == "import" {
                        draft["id"] = json!(format!(
                            "legacy-{}",
                            &hash(draft.to_string().as_bytes())[..32]
                        ));
                        draft["path"] = Value::Null;
                    }
                    if draft["path"]
                        .as_str()
                        .is_some_and(|p| !self.store.allowed.contains(Path::new(p)))
                    {
                        draft["origin"] = draft["path"].clone();
                        draft["path"] = Value::Null;
                    }
                    draft["version"] = json!(1);
                    draft["time"] = json!(now());
                    if draft.to_string().len() > 64 * 1024 * 1024 {
                        return Err("Rascunho maior que 64 MiB.".into());
                    }
                    atomic_write(
                        &draft_path(field(&draft, "id")?)?,
                        &serde_json::to_vec(&draft).map_err(|e| e.to_string())?,
                        false,
                    )?;
                }
                for id in a["remove"].as_array().cloned().unwrap_or_default() {
                    let file = draft_path(argstr(&id)?)?;
                    if file.exists() {
                        io(fs::remove_file(file))?;
                    }
                }
                Ok(json!(true))
            }
            "remove" => {
                for id in array(&a["ids"])? {
                    let file = draft_path(argstr(id)?)?;
                    if file.exists() {
                        io(fs::remove_file(file))?;
                    }
                }
                Ok(json!(true))
            }
            "list" => {
                let mut drafts = vec![];
                let mut damaged = 0;
                for entry in io(fs::read_dir(&root))? {
                    let p = io(entry)?.path();
                    if p.extension().unwrap_or_default() != "json" {
                        continue;
                    }
                    match fs::read_to_string(&p)
                        .ok()
                        .and_then(|s| serde_json::from_str::<Value>(&s).ok())
                    {
                        Some(mut draft) => {
                            let disk = draft["path"]
                                .as_str()
                                .and_then(|p| fs::read(p).ok())
                                .map(|v| decode(&v).text);
                            if disk.as_deref() == draft["text"].as_str()
                                && disk.is_some()
                                && draft["formBundle"].is_null()
                            {
                                continue;
                            }
                            draft["disk"] = json!(if draft["path"].is_null() {
                                "none"
                            } else if disk.is_none() {
                                "missing"
                            } else if disk.as_deref() == draft["saved"].as_str() {
                                "same"
                            } else {
                                "changed"
                            });
                            if let Some(v) = draft.as_object_mut() {
                                v.remove("text");
                                v.remove("saved");
                            }
                            drafts.push(draft);
                        }
                        None => damaged += 1,
                    }
                }
                Ok(json!({"drafts":drafts,"damaged":damaged,"damagedFolder":path_string(&root)}))
            }
            "restore" => {
                let mut draft: Value =
                    serde_json::from_str(&io(fs::read_to_string(draft_path(field(a, "id")?)?))?)
                        .map_err(|e| e.to_string())?;
                let mut identity = Value::Null;
                if let Some(path) = draft["path"].as_str() {
                    if let Ok(p) = canonical(path) {
                        self.store.allowed.insert(p.clone());
                        identity = self.store.inspect(&p).unwrap_or(Value::Null);
                    }
                }
                draft["linked"] = json!(!identity.is_null() && a["link"] != false);
                draft["identity"] = identity;
                draft["readOnly"] = json!(false);
                draft["projectFolder"] = Value::Null;
                Ok(draft)
            }
            _ => Err("Ação de recuperação inválida.".into()),
        }
    }
}

#[cfg(test)]
mod watcher_tests {
    use super::*;

    #[test]
    fn choose_world_before_screen_returns_catalog_and_preserves_state_on_failure() {
        let temp = tempfile::tempdir().unwrap();
        let world = temp.path().join("world");
        let vanilla = temp.path().join("vanilla");
        fs::create_dir_all(&world).unwrap();
        fs::write(world.join("level.dat"), []).unwrap();
        fs::create_dir_all(vanilla.join("ui")).unwrap();
        fs::write(
            vanilla.join("ui/start_screen.json"),
            r#"{"namespace":"start"}"#,
        )
        .unwrap();
        let mut service = Service::new(temp.path().join("profile")).unwrap();
        service.store.settings["vanillaPath"] = json!(path_string(&canonical(&vanilla).unwrap()));
        let world = canonical(&world).unwrap();
        let catalog = service.select_ui_world(world.clone(), "").unwrap();
        assert_eq!(service.ui_world.as_ref(), Some(&world));
        assert_eq!(catalog["gameStateConfirmed"], false);
        assert!(catalog["screens"]
            .as_array()
            .unwrap()
            .iter()
            .any(|row| row["relativePath"] == "ui/start_screen.json"));
        let invalid = temp.path().join("not-a-world");
        fs::create_dir_all(&invalid).unwrap();
        assert!(service.select_ui_world(invalid, "").is_err());
        assert_eq!(service.ui_world.as_ref(), Some(&world));
    }

    #[test]
    fn world_ui_source_lists_local_vanilla_screens_without_world_selected() {
        let temp = tempfile::tempdir().unwrap();
        let vanilla = temp.path().join("vanilla");
        fs::create_dir_all(vanilla.join("ui")).unwrap();
        fs::write(
            vanilla.join("ui/start_screen.json"),
            r#"{"namespace":"start"}"#,
        )
        .unwrap();
        let mut service = Service::new(temp.path().join("profile")).unwrap();
        service.store.settings["vanillaPath"] = json!(path_string(&canonical(&vanilla).unwrap()));

        let catalog = service
            .dispatch("worldUiSource", &[json!({"action":"list"})])
            .unwrap();

        assert_eq!(catalog["gameStateConfirmed"], false);
        assert!(catalog["screens"]
            .as_array()
            .unwrap()
            .iter()
            .any(|screen| screen["relativePath"] == "ui/start_screen.json"
                && screen["sources"][0]["source"] == "vanilla"));

        let resolved = service
            .dispatch(
                "worldUiSource",
                &[json!({"action":"resolve","relative":"ui/start_screen.json"})],
            )
            .unwrap();
        assert_eq!(resolved["status"], "vanilla_fallback");
        assert_eq!(resolved["gameStateConfirmed"], false);
        let candidate = resolved["candidates"][0]["path"].clone();
        let opened = service
            .dispatch(
                "worldUiSource",
                &[json!({
                    "action":"open",
                    "relative":"ui/start_screen.json",
                    "candidate":candidate,
                })],
            )
            .unwrap();
        assert_eq!(opened["candidate"]["confidence"], "local_library_candidate");
        assert_eq!(opened["file"]["text"], r#"{"namespace":"start"}"#);
    }

    fn legacy_snapshot(root: &Path) -> HashMap<PathBuf, String> {
        scan(root, false)
            .unwrap()
            .into_iter()
            .filter_map(|row| {
                let file = PathBuf::from(row["path"].as_str()?);
                let meta = fs::metadata(&file).ok()?;
                Some((file, format!("{}:{:?}", meta.len(), meta.modified())))
            })
            .collect()
    }

    #[test]
    fn watcher_snapshot_matches_catalog_filters_and_metadata() {
        let temp = tempfile::tempdir().unwrap();
        for relative in [
            "ui/main.JSON",
            "ui/nested/second.jsonc",
            "textures/a.PNG",
            "texts/pt_BR.lang",
            "items/item.json",
            "ui/a.jpg",
            "ui/a.jpeg",
            "ui/a.tga",
            "ignored.txt",
            ".git/a.json",
            "node_modules/a.json",
        ] {
            let file = temp.path().join(relative);
            fs::create_dir_all(file.parent().unwrap()).unwrap();
            fs::write(file, relative).unwrap();
        }
        let root = canonical(temp.path()).unwrap();
        let expected = legacy_snapshot(&root);
        let actual = resource_snapshot(std::slice::from_ref(&root));
        assert_eq!(actual.len(), 8);
        assert_eq!(actual, expected);
        let outside = root.join("ignored.txt");
        assert!(resource_snapshot(std::slice::from_ref(&outside)).contains_key(&outside));
        fs::remove_file(root.join("ui/main.JSON")).unwrap();
        fs::write(root.join("ui/new.json"), "new").unwrap();
        assert_eq!(
            resource_snapshot(std::slice::from_ref(&root)),
            legacy_snapshot(&root)
        );
    }

    #[test]
    #[ignore = "manual timing against the installed vanilla library"]
    fn watcher_snapshot_benchmark() {
        let root =
            PathBuf::from(std::env::var_os("BUI_SNAPSHOT_BENCH_ROOT").expect("benchmark root"));
        let mut old = Vec::new();
        let mut new = Vec::new();
        for _ in 0..3 {
            let start = std::time::Instant::now();
            let expected = legacy_snapshot(&root);
            old.push(start.elapsed().as_secs_f64() * 1000.0);
            let start = std::time::Instant::now();
            let actual = resource_snapshot(std::slice::from_ref(&root));
            new.push(start.elapsed().as_secs_f64() * 1000.0);
            assert_eq!(actual, expected);
        }
        println!("snapshot timings milliseconds: legacy={old:?}; directory_metadata={new:?}");
    }

    #[test]
    fn watcher_repeated_registration_preserves_pending_external_changes() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("pack");
        fs::create_dir_all(root.join("ui")).unwrap();
        let file = root.join("ui/screen.json");
        fs::write(&file, "{\"namespace\":\"before\"}").unwrap();
        let root = canonical(&root).unwrap();
        let file = canonical(&file).unwrap();
        let mut service = Service::new(temp.path().join("profile")).unwrap();
        service.store.folder(&root, "project", None).unwrap();
        let request = json!({"sources":[path_string(&root)],"documents":[path_string(&file)]});
        service
            .dispatch("watchResources", std::slice::from_ref(&request))
            .unwrap();
        fs::write(&file, "{\"namespace\":\"externally_changed\"}").unwrap();
        service.dispatch("watchResources", &[request]).unwrap();
        let changes = service.resource_changes().unwrap();
        assert!(changes
            .as_array()
            .unwrap()
            .iter()
            .any(|row| row["path"] == path_string(&file)));
    }

    #[test]
    fn watcher_documents_inside_sources_do_not_duplicate_directory_scans() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("pack");
        fs::create_dir_all(root.join("ui")).unwrap();
        let file = root.join("ui/screen.json");
        fs::write(&file, "{\"namespace\":\"fixture\"}").unwrap();
        let root = canonical(&root).unwrap();
        let file = canonical(&file).unwrap();
        let mut service = Service::new(temp.path().join("profile")).unwrap();
        service.store.folder(&root, "project", None).unwrap();
        service.dispatch("watchResources", &[json!({"sources":[path_string(&root),path_string(&root)],"documents":[path_string(&file)]})]).unwrap();
        assert_eq!(service.watched_roots(), vec![root]);
    }

    #[test]
    fn watcher_skips_immutable_vanilla_library_but_keeps_editable_packs() {
        let temp = tempfile::tempdir().unwrap();
        let vanilla = temp.path().join("vanilla");
        let project = temp.path().join("project");
        fs::create_dir_all(vanilla.join("ui")).unwrap();
        fs::create_dir_all(project.join("ui")).unwrap();
        let vanilla_file = vanilla.join("ui/screen.json");
        let project_file = project.join("ui/screen.json");
        fs::write(&vanilla_file, "{\"namespace\":\"vanilla\"}").unwrap();
        fs::write(&project_file, "{\"namespace\":\"project\"}").unwrap();
        let vanilla = canonical(&vanilla).unwrap();
        let project = canonical(&project).unwrap();
        let vanilla_file = canonical(&vanilla_file).unwrap();
        let project_file = canonical(&project_file).unwrap();
        let mut service = Service::new(temp.path().join("profile")).unwrap();
        service.store.folder(&vanilla, "vanilla", None).unwrap();
        service.store.folder(&project, "project", None).unwrap();

        service
            .dispatch(
                "watchResources",
                &[json!({
                    "sources": [path_string(&vanilla), path_string(&project)],
                    "documents": [path_string(&vanilla_file), path_string(&project_file)]
                })],
            )
            .unwrap();
        assert_eq!(service.watched_roots(), vec![project.clone()]);

        fs::write(&vanilla_file, "{\"namespace\":\"vanilla_changed\"}").unwrap();
        fs::write(&project_file, "{\"namespace\":\"project_changed\"}").unwrap();
        let changes = service.resource_changes().unwrap();
        assert_eq!(changes.as_array().unwrap().len(), 1);
        assert_eq!(changes[0]["path"], path_string(&project_file));
    }

    #[test]
    fn watcher_new_external_document_does_not_absorb_pending_source_changes() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("pack");
        fs::create_dir_all(root.join("ui")).unwrap();
        let file = root.join("ui/screen.json");
        fs::write(&file, "{\"namespace\":\"before\"}").unwrap();
        let outside = temp.path().join("outside.json");
        fs::write(&outside, "{\"namespace\":\"outside\"}").unwrap();
        let root = canonical(&root).unwrap();
        let file = canonical(&file).unwrap();
        let outside = canonical(&outside).unwrap();
        let mut service = Service::new(temp.path().join("profile")).unwrap();
        service.store.folder(&root, "project", None).unwrap();
        service.store.allowed.insert(outside.clone());
        service
            .dispatch("watchResources", &[json!({"sources":[path_string(&root)]})])
            .unwrap();
        fs::write(&file, "{\"namespace\":\"externally_changed\"}").unwrap();
        service
            .dispatch(
                "watchResources",
                &[json!({"sources":[path_string(&root)],"documents":[path_string(&outside)]})],
            )
            .unwrap();
        let changes = service.resource_changes().unwrap();
        assert_eq!(changes.as_array().unwrap().len(), 1);
        assert_eq!(changes[0]["path"], path_string(&file));
        fs::write(&outside, "{\"namespace\":\"outside_changed\"}").unwrap();
        let changes = service.resource_changes().unwrap();
        assert_eq!(changes[0]["path"], path_string(&outside));
    }
}
