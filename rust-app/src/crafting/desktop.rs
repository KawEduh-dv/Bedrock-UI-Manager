use super::{archive, Catalog};
use crate::storage::*;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde_json::{json, Value};
use std::{
    fs,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
};

#[derive(Clone)]
pub struct CraftingJobs {
    inner: Arc<Mutex<Inner>>,
    data: PathBuf,
}
struct Inner {
    catalog: Option<Catalog>,
    roots: Vec<PathBuf>,
    archives: std::collections::HashMap<String, PathBuf>,
    cancel: Option<Arc<AtomicBool>>,
    status: Value,
    exports: Option<(String, PathBuf, Vec<Value>)>,
}
impl CraftingJobs {
    pub fn new(data: PathBuf) -> Self {
        let saved = super::sources::SavedSources::load(&data);
        Self {
            data,
            inner: Arc::new(Mutex::new(Inner {
                catalog: None,
                roots: saved.roots,
                archives: saved.archives,
                cancel: None,
                status: json!({"phase":"idle"}),
                exports: None,
            })),
        }
    }
    pub async fn request(
        &self,
        arg: Value,
        editor: Vec<PathBuf>,
        assets: Vec<PathBuf>,
    ) -> Result<Value> {
        let jobs = self.clone();
        tokio::task::spawn_blocking(move || jobs.dispatch(arg, editor, assets))
            .await
            .map_err(|e| e.to_string())?
    }
    fn dispatch(&self, arg: Value, editor: Vec<PathBuf>, assets: Vec<PathBuf>) -> Result<Value> {
        let action = arg["action"].as_str().unwrap_or("catalog");
        if action == "removeSource" {
            let root = PathBuf::from(arg["root"].as_str().ok_or("Fonte inválida.")?);
            let mut state = self.inner.lock().map_err(|_| "Estado indisponível.")?;
            if state.cancel.is_some() {
                return Err("Aguarde ou cancele a importação em andamento.".into());
            }
            if !state.roots.contains(&root) {
                return Err("Esta fonte não foi importada.".into());
            }
            let roots = state
                .roots
                .iter()
                .filter(|p| **p != root)
                .cloned()
                .collect::<Vec<_>>();
            (super::sources::SavedSources {
                roots: roots.clone(),
                archives: state.archives.clone(),
            })
            .save(&self.data)?;
            state.roots = roots;
            state.catalog = None;
            state.status = json!({"phase":"idle"});
            return Ok(json!({"removed":true}));
        }
        if ["import", "project", "reorder", "restore"].contains(&action) {
            let mut stages = vec![];
            let test_input = action == "import"
                && arg["testPath"].is_string()
                && std::env::var_os("BUI_RUST_TEST").is_some();
            let mut selected = if action == "project" {
                editor
            } else if ["reorder", "restore"].contains(&action) || test_input {
                vec![]
            } else {
                if arg["mode"] == "folder" {
                    rfd::FileDialog::new()
                        .set_title("Pastas do addon: Behavior Pack e Resource Pack")
                        .pick_folders()
                        .unwrap_or_default()
                } else {
                    rfd::FileDialog::new()
                        .set_title("Importar addons sem executar scripts")
                        .add_filter("Addons Bedrock", &["mcaddon", "mcpack", "zip"])
                        .pick_files()
                        .unwrap_or_default()
                }
            };
            // Test-only input is constrained to the explicitly provided isolated fixture.
            if test_input {
                let p = canonical(arg["testPath"].as_str().unwrap_or_default())?;
                let allowed =
                    canonical(std::env::var_os("BUI_RUST_TEST_ROOT").ok_or("Teste sem raiz.")?)?;
                if !p.starts_with(allowed) {
                    return Err("Fixture fora da raiz de teste.".into());
                }
                selected = vec![p];
            }
            if selected.is_empty() && !["reorder", "restore"].contains(&action) {
                return Ok(Value::Null);
            }
            let cancel = Arc::new(AtomicBool::new(false));
            let mut inner = self.inner.lock().map_err(|_| "Estado indisponível.")?;
            if inner.cancel.is_some() {
                return Err("Aguarde ou cancele a importação em andamento.".into());
            }
            let mut roots = if arg["replace"] == true {
                vec![]
            } else {
                inner.roots.clone()
            };
            let mut archives = inner.archives.clone();
            if action == "reorder" {
                let requested = arg["roots"].as_array().ok_or("Ordem inválida.")?;
                if requested.len() != roots.len() {
                    return Err("Ordem precisa incluir todas as fontes.".into());
                }
                let mut reordered = vec![];
                for v in requested {
                    let p = PathBuf::from(v.as_str().ok_or("Fonte inválida.")?);
                    if !roots.contains(&p) || reordered.contains(&p) {
                        return Err("Fonte não importada ou repetida.".into());
                    }
                    reordered.push(p);
                }
                roots = reordered;
            }
            inner.cancel = Some(cancel.clone());
            inner.status = json!({"phase":"importing","done":0,"total":0});
            drop(inner);
            let jobs = self.clone();
            std::thread::spawn(move || {
                let result = (|| -> Result<Catalog> {
                    let mut budget = archive::Budget::default();
                    for p in selected {
                        let p = canonical(p)?;
                        let source = if p.is_file() {
                            let key = super::sources::fingerprint(&p, &cancel)?;
                            if let Some(root) = archives
                                .get(&key)
                                .filter(|root| super::sources::reusable(root, &jobs.data))
                            {
                                root.clone()
                            } else {
                                if archives.len() >= 128 && !archives.contains_key(&key) {
                                    return Err("Limite de arquivos importados atingido.".into());
                                }
                                let cache = jobs.data.join("crafting-imports");
                                io(fs::create_dir_all(&cache))?;
                                let stage = io(tempfile::Builder::new()
                                    .prefix("source-")
                                    .tempdir_in(&cache))?;
                                let out = stage.path().join("packs");
                                archive::extract_with_budget(&p, &out, &cancel, &mut budget)?;
                                archives.insert(key, out.clone());
                                stages.push(stage);
                                out
                            }
                        } else {
                            p
                        };
                        if !roots.contains(&source) {
                            roots.push(source);
                        }
                    }
                    roots = super::sources::linked_roots(&roots);
                    roots.dedup();
                    Catalog::load_with_assets(&roots, &assets, &cancel, |done, total| {
                        if let Ok(mut state) = jobs.inner.lock() {
                            state.status = json!({"phase":"importing","done":done,"total":total});
                        }
                    })
                })();
                if let Ok(mut state) = jobs.inner.lock() {
                    if cancel.load(Ordering::Acquire) {
                        state.status = json!({"phase":"cancelled"});
                    } else {
                        match result {
                            Ok(catalog) => {
                                if let Err(error) = (super::sources::SavedSources {
                                    roots: roots.clone(),
                                    archives: archives.clone(),
                                })
                                .save(&jobs.data)
                                {
                                    state.status = json!({"phase":"error","error":error});
                                    state.cancel = None;
                                    return;
                                }
                                for stage in stages {
                                    let _ = stage.keep();
                                }
                                state.status =
                                    json!({"phase":"ready","recipes":catalog.recipes.len()});
                                state.catalog = Some(catalog);
                                state.roots = roots;
                                state.archives = archives;
                            }
                            Err(e) => state.status = json!({"phase":"error","error":e}),
                        }
                    }
                    state.cancel = None;
                }
            });
            return Ok(json!({"started":true}));
        }
        match action {
            "encodeAnimation" => super::animation::encode(&arg),
            "variations" => self
                .inner
                .lock()
                .map_err(|_| "Estado indisponível.")?
                .catalog
                .as_ref()
                .ok_or("Importe um addon.")?
                .variations(&arg),
            "status" => {
                let s = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                Ok(s.status.clone())
            }
            "cancel" => {
                let s = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                if let Some(c) = &s.cancel {
                    c.store(true, Ordering::Release);
                }
                Ok(json!({"cancelling":true}))
            }
            "catalog" => {
                let s = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                let mut v = s
                    .catalog
                    .as_ref()
                    .map(|c| c.summary(arg["locale"].as_str().unwrap_or("pt_BR")))
                    .unwrap_or(json!({"recipes":[],"packs":[],"diagnostics":[]}));
                v["roots"] = json!(s.roots);
                Ok(v)
            }
            "generatorItems" => {
                let mut s = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                if s.catalog.is_none() {
                    s.catalog = Some(Catalog::load_with_assets(
                        &[],
                        &assets,
                        &AtomicBool::new(false),
                        |_, _| {},
                    )?);
                }
                Ok(s.catalog
                    .as_ref()
                    .ok_or("Carregue recursos vanilla ou um addon.")?
                    .generator_items(
                        arg["query"].as_str().unwrap_or(""),
                        arg["locale"].as_str().unwrap_or("pt_BR"),
                        arg["vanillaOnly"] == true,
                    ))
            }
            "generatorIcons" => {
                let mut state = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                let catalog = state
                    .catalog
                    .as_mut()
                    .ok_or("Carregue os itens primeiro.")?;
                let ids = arg["ids"].as_array().ok_or("Lista de itens inválida.")?;
                Ok(Value::Object(
                    ids.iter()
                        .filter_map(Value::as_str)
                        .filter(|id| !id.is_empty() && id.len() <= 256)
                        .take(12)
                        .map(|id| (id.into(), catalog.icon(id, 0)))
                        .collect(),
                ))
            }
            "generatorLayout" => {
                let kind = arg["kind"].as_str().unwrap_or("shaped");
                let station = arg["station"].as_str().unwrap_or("crafting_table");
                let mut state = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                let catalog = state
                    .catalog
                    .as_mut()
                    .ok_or("Carregue os itens primeiro.")?;
                let layout = super::generator::layout_draft(kind, station)?;
                Ok(json!({
                    "classicLayout":layout,
                    "skin":catalog.skin(),
                    "recipe":{"inputs":[],"results":[]},
                    "resolved":[]
                }))
            }
            "draftRecipe" => {
                let document = super::generator::build(&arg["value"])?;
                let recipe = super::recipes::parse(&document, "generator.json")?;
                let id = recipe.id.clone();
                let mut s = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                let catalog = s
                    .catalog
                    .as_mut()
                    .ok_or("Carregue os itens antes de gerar a receita.")?;
                let previous = std::mem::replace(&mut catalog.recipes, vec![recipe]);
                let view = catalog.view(&id, arg["locale"].as_str().unwrap_or("pt_BR"), &json!({}));
                catalog.recipes = previous;
                Ok(json!({"document":document,"view":view?}))
            }
            "exportRecipe" => {
                let document = super::generator::build(&arg["value"])?;
                let recipe = super::recipes::parse(&document, "generator.json")?;
                let test = arg["testPath"]
                    .as_str()
                    .filter(|_| std::env::var_os("BUI_RUST_TEST").is_some());
                let file = if let Some(file) = test {
                    let p = PathBuf::from(file);
                    let base =
                        std::env::var_os("BUI_RUST_TEST_ROOT").ok_or("Raiz de teste ausente.")?;
                    if !canonical(p.parent().ok_or("Pasta ausente.")?)?
                        .starts_with(canonical(base)?)
                    {
                        return Err("Pasta de teste não autorizada.".into());
                    }
                    Some(p)
                } else {
                    rfd::FileDialog::new()
                        .set_title("Exportar nova receita JSON")
                        .set_file_name(format!(
                            "{}.json",
                            recipe
                                .id
                                .split(':')
                                .next_back()
                                .unwrap_or("recipe")
                                .replace(['/', '\\'], "_")
                        ))
                        .add_filter("Receita JSON", &["json"])
                        .save_file()
                };
                let Some(file) = file else {
                    return Ok(Value::Null);
                };
                if !file
                    .extension()
                    .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
                {
                    return Err("Use a extensão .json.".into());
                }
                use std::io::Write;
                let bytes = serde_json::to_vec_pretty(&document).map_err(|e| e.to_string())?;
                let mut output = io(fs::OpenOptions::new()
                    .write(true)
                    .create_new(true)
                    .open(&file))?;
                io(output.write_all(&bytes))?;
                io(output.sync_all())?;
                Ok(json!({"file":path_string(&file)}))
            }
            "recipeIcon" => {
                let mut s = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                s.catalog
                    .as_mut()
                    .ok_or("Importe um addon.")?
                    .recipe_icon(arg["id"].as_str().ok_or("Receita inválida.")?)
            }
            "view" => {
                let mut s = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                s.catalog.as_mut().ok_or("Importe um addon.")?.view(
                    arg["id"].as_str().ok_or("Receita inválida.")?,
                    arg["locale"].as_str().unwrap_or("pt_BR"),
                    &arg["choices"],
                )
            }
            "openPresets" => {
                let Some(path) = rfd::FileDialog::new()
                    .set_title("Importar presets de crafting")
                    .add_filter("Presets JSON", &["json"])
                    .pick_file()
                else {
                    return Ok(Value::Null);
                };
                if io(fs::metadata(&path))?.len() > 2 * 1024 * 1024 {
                    return Err("Preset excede 2 MiB.".into());
                }
                let value = parse_json(&io(fs::read_to_string(path))?)?;
                if value["version"] != 1 || !value["recipes"].is_object() {
                    return Err("Formato de preset desconhecido.".into());
                }
                Ok(value)
            }
            "exportPresets" => {
                let value = &arg["value"];
                let bytes = serde_json::to_vec_pretty(value).map_err(|e| e.to_string())?;
                if value["version"] != 1
                    || !value["recipes"].is_object()
                    || bytes.len() > 2 * 1024 * 1024
                {
                    return Err("Presets inválidos.".into());
                }
                let Some(path) = rfd::FileDialog::new()
                    .set_file_name("crafting-presets.json")
                    .add_filter("Presets JSON", &["json"])
                    .save_file()
                else {
                    return Ok(Value::Null);
                };
                atomic_write(&path, &bytes, true)?;
                Ok(json!({"file":path_string(&path)}))
            }
            "presets" => {
                let path = self.data.join("crafting-presets.json");
                if let Some(value) = arg.get("value") {
                    let bytes = serde_json::to_vec_pretty(value).map_err(|e| e.to_string())?;
                    if !value.is_object() || bytes.len() > 2 * 1024 * 1024 {
                        return Err("Presets inválidos ou maiores que 2 MiB.".into());
                    }
                    io(fs::create_dir_all(&self.data))?;
                    atomic_write(&path, &bytes, true)?;
                    Ok(value.clone())
                } else if path.exists() {
                    if io(fs::metadata(&path))?.len() > 2 * 1024 * 1024 {
                        return Err("Presets excedem o limite.".into());
                    }
                    parse_json(&io(fs::read_to_string(path))?)
                } else {
                    Ok(json!({"version":1,"recipes":{}}))
                }
            }
            "exportStart" => {
                let folder =
                    if std::env::var_os("BUI_RUST_TEST").is_some() && arg["testPath"].is_string() {
                        let p = canonical(arg["testPath"].as_str().unwrap_or_default())?;
                        let allowed = canonical(
                            std::env::var_os("BUI_RUST_TEST_ROOT").ok_or("Teste sem raiz.")?,
                        )?;
                        if !p.is_dir() || !p.starts_with(allowed) {
                            return Err("Pasta de teste não autorizada.".into());
                        }
                        Some(p)
                    } else {
                        rfd::FileDialog::new()
                            .set_title("Pasta para as imagens de receitas")
                            .pick_folder()
                    };
                let Some(folder) = folder else {
                    return Ok(Value::Null);
                };
                let token = uuid::Uuid::new_v4().to_string();
                self.inner
                    .lock()
                    .map_err(|_| "Estado indisponível.")?
                    .exports = Some((token.clone(), canonical(folder)?, vec![]));
                Ok(json!({"token":token}))
            }
            "exportImage" => {
                let data = arg["data"].as_str().ok_or("Imagem ausente.")?;
                if data.len() > 48 * 1024 * 1024 {
                    return Err("Imagem exportada excede o limite.".into());
                }
                let format = if data.starts_with("data:image/png;base64,") {
                    image::ImageFormat::Png
                } else if data.starts_with("data:image/gif;base64,") {
                    image::ImageFormat::Gif
                } else if data.starts_with("data:image/webp;base64,") {
                    image::ImageFormat::WebP
                } else {
                    return Err("Use PNG, WebP, GIF ou APNG.".into());
                };
                let bytes = B64
                    .decode(data.split_once(',').ok_or("Imagem inválida.")?.1)
                    .map_err(|e| e.to_string())?;
                let (w, h) = image::ImageReader::with_format(std::io::Cursor::new(&bytes), format)
                    .into_dimensions()
                    .map_err(|e| e.to_string())?;
                if w == 0 || h == 0 || u64::from(w) * u64::from(h) > 64 * 1024 * 1024 {
                    return Err("Dimensões exportadas excedem o limite.".into());
                }
                let mut s = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                let (token, folder, entries) =
                    s.exports.as_mut().ok_or("Escolha a pasta de exportação.")?;
                if arg["token"] != *token {
                    return Err("Sessão de exportação inválida.".into());
                }
                let name = arg["name"].as_str().ok_or("Nome inválido.")?;
                let valid_extension = match format {
                    image::ImageFormat::Png => name.ends_with(".png") || name.ends_with(".apng"),
                    image::ImageFormat::Gif => name.ends_with(".gif"),
                    image::ImageFormat::WebP => name.ends_with(".webp"),
                    _ => false,
                };
                if name.len() > 160 || name.contains(['/', '\\', ':']) || !valid_extension {
                    return Err("Nome de imagem inválido.".into());
                }
                let path = safe_join(folder, name)?;
                let mut file = io(fs::OpenOptions::new()
                    .create_new(true)
                    .write(true)
                    .open(&path))?;
                io(std::io::Write::write_all(&mut file, &bytes))?;
                entries.push(json!({"file":name,"recipe":arg["id"],"width":w,"height":h,"sha256":hash(&bytes)}));
                Ok(json!({"file":path_string(&path)}))
            }
            "exportFinish" => {
                let mut s = self.inner.lock().map_err(|_| "Estado indisponível.")?;
                let (token, folder, entries) =
                    s.exports.as_ref().ok_or("Exportação não iniciada.")?;
                if arg["token"] != *token {
                    return Err("Sessão inválida.".into());
                }
                let path = safe_join(folder, &format!("recipes_index-{token}.json"))?;
                atomic_write(
                    &path,
                    &serde_json::to_vec_pretty(
                        &json!({"version":1,"fidelity":"schematic","images":entries}),
                    )
                    .map_err(|e| e.to_string())?,
                    false,
                )?;
                let result = json!({"index":path_string(&path),"count":entries.len()});
                s.exports = None;
                Ok(result)
            }
            _ => Err("Ação de crafting desconhecida.".into()),
        }
    }
}
