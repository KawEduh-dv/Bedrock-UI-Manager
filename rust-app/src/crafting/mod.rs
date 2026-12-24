//! Read-only Bedrock recipe catalog. No addon scripts are evaluated.
pub mod animation;
pub mod archive;
#[cfg(feature = "desktop")]
pub mod desktop;
pub mod fuels;
pub mod generator;
pub mod geometry;
pub mod layout;
mod potions;
pub mod recipes;
pub mod sources;
use crate::storage::{canonical, decode, io, parse_json, path_string, safe_join, Result};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use recipes::{Ingredient, Recipe};
use serde::Serialize;
use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, HashMap},
    fs,
    path::{Path, PathBuf},
    sync::{atomic::AtomicBool, Mutex},
};

#[derive(Clone, Serialize)]
pub struct Diagnostic {
    pub source: String,
    pub message: String,
}
#[derive(Clone, Serialize)]
pub struct Pack {
    pub root: PathBuf,
    pub name: String,
    pub uuid: String,
    pub modules: Vec<String>,
    pub dependencies: Vec<String>,
}
#[derive(Clone, Default)]
struct Item {
    name: Option<String>,
    icon: Option<Value>,
    faces: Option<Value>,
    model: Option<Value>,
    transform: Option<Value>,
    shape: Option<String>,
    tags: Vec<String>,
    block_tags: Vec<String>,
    fuel_duration: Option<f64>,
}
pub struct Catalog {
    pub recipes: Vec<Recipe>,
    pub packs: Vec<Pack>,
    pub diagnostics: Vec<Diagnostic>,
    roots: Vec<PathBuf>,
    items: HashMap<String, Item>,
    items_by_tag: HashMap<String, Vec<String>>,
    fuels: Vec<String>,
    atlas: HashMap<String, Value>,
    geometries: HashMap<String, Value>,
    languages: HashMap<String, Vec<String>>,
    language_cache: Mutex<HashMap<String, HashMap<String, String>>>,
    stations: Vec<Value>,
    icons: HashMap<(String, usize, String), Value>,
    icon_bytes: usize,
    skin_cache: Option<Value>,
}
fn limited_json(path: &Path, budget: &mut u64) -> Result<Value> {
    let size = io(fs::metadata(path))?.len();
    *budget = budget.checked_add(size).ok_or("Tamanho inválido.")?;
    if size > 2 * 1024 * 1024 || *budget > 96 * 1024 * 1024 {
        return Err("Metadados excedem 2 MiB por arquivo ou 96 MiB por importação.".into());
    }
    let text = decode(&io(fs::read(path))?);
    if !text.lossless {
        return Err("Codificação inválida.".into());
    }
    parse_json(&text.text)
}
fn strings(v: &Value) -> Vec<String> {
    v.as_array()
        .map(|v| {
            v.iter()
                .filter_map(Value::as_str)
                .map(str::to_owned)
                .collect()
        })
        .unwrap_or_default()
}

fn potion_appearance(id: &str, ingredient: &Ingredient) -> Option<(String, String)> {
    potions::appearance(id, ingredient.data.as_ref().and_then(Value::as_u64))
}
fn texture_paths(v: &Value) -> Vec<String> {
    if let Some(s) = v.as_str() {
        vec![s.into()]
    } else if let Some(a) = v.as_array() {
        a.iter().flat_map(texture_paths).collect()
    } else if let Some(s) = v["path"].as_str() {
        vec![s.into()]
    } else {
        vec![]
    }
}
impl Catalog {
    pub fn load(
        roots: &[PathBuf],
        cancel: &AtomicBool,
        progress: impl FnMut(usize, usize),
    ) -> Result<Self> {
        Self::load_with_assets(roots, &[], cancel, progress)
    }
    pub fn load_with_assets(
        recipes: &[PathBuf],
        assets: &[PathBuf],
        cancel: &AtomicBool,
        mut progress: impl FnMut(usize, usize),
    ) -> Result<Self> {
        let assets = assets.iter().map(canonical).collect::<Result<Vec<_>>>()?;
        let mut roots = assets.clone();
        for p in recipes {
            let p = canonical(p)?;
            if !roots.contains(&p) {
                roots.push(p);
            }
        }
        if roots.is_empty() || roots.len() > 32 {
            return Err("Selecione de 1 a 32 fontes.".into());
        }
        let mut result = Self {
            recipes: vec![],
            packs: vec![],
            diagnostics: vec![],
            roots: vec![],
            items: HashMap::new(),
            items_by_tag: HashMap::new(),
            fuels: Vec::new(),
            atlas: HashMap::new(),
            geometries: HashMap::new(),
            languages: HashMap::new(),
            language_cache: Mutex::new(HashMap::new()),
            stations: vec![],
            icons: HashMap::new(),
            icon_bytes: 0,
            skin_cache: None,
        };
        let mut item_atlas = HashMap::new();
        let mut budget = 0;
        let mut all = vec![];
        for root in &roots {
            archive::check(cancel)?;
            let root = canonical(root)?;
            for f in archive::files(&root, cancel)? {
                if f.file_name().is_some_and(|n| n == "manifest.json") {
                    match limited_json(&f, &mut budget) {
                        Ok(v) => {
                            let modules = v["modules"]
                                .as_array()
                                .map(|a| {
                                    a.iter()
                                        .filter_map(|m| m["type"].as_str())
                                        .map(str::to_owned)
                                        .collect::<Vec<_>>()
                                })
                                .unwrap_or_default();
                            if !modules
                                .iter()
                                .any(|s| ["resources", "data", "script"].contains(&s.as_str()))
                            {
                                continue;
                            }
                            let packroot = f.parent().ok_or("Manifest sem pasta.")?.to_path_buf();
                            if result.roots.contains(&packroot) {
                                continue;
                            }
                            result.roots.push(packroot.clone());
                            result.packs.push(Pack {
                                root: packroot.clone(),
                                name: v["header"]["name"].as_str().unwrap_or("Pack").into(),
                                uuid: v["header"]["uuid"].as_str().unwrap_or_default().into(),
                                modules,
                                dependencies: v["dependencies"]
                                    .as_array()
                                    .map(|a| {
                                        a.iter()
                                            .filter_map(|d| d["uuid"].as_str())
                                            .map(str::to_owned)
                                            .collect()
                                    })
                                    .unwrap_or_default(),
                            });
                            all.extend(
                                archive::files(&packroot, cancel)?
                                    .into_iter()
                                    .map(|p| (packroot.clone(), p)),
                            );
                        }
                        Err(e) => result.warn(&f, e),
                    }
                }
            }
        }
        if result.packs.is_empty() {
            return Err(
                "Nenhum manifest válido de Behavior Pack ou Resource Pack encontrado.".into(),
            );
        }
        if all.len() > archive::MAX_FILES {
            return Err("Conjunto de packs excede 40 mil arquivos.".into());
        }
        let mut recipes = BTreeMap::new();
        for (n, (root, path)) in all.iter().enumerate() {
            archive::check(cancel)?;
            if n % 100 == 0 {
                progress(n, all.len());
            }
            let relative = path
                .strip_prefix(root)
                .map_err(|e| e.to_string())?
                .to_string_lossy()
                .replace('\\', "/");
            let relevant = relative.starts_with("recipes/")
                || relative.starts_with("models/")
                || relative.starts_with("items/")
                || relative.starts_with("blocks/")
                || [
                    "blocks.json",
                    "textures/item_texture.json",
                    "textures/terrain_texture.json",
                ]
                .contains(&relative.as_str());
            if relative.starts_with("texts/") && path.extension().is_some_and(|e| e == "lang") {
                if io(fs::metadata(path))?.len() > 2 * 1024 * 1024 {
                    result.warn(path, "Traduções maiores que 2 MiB.".into());
                    continue;
                }
                let text = decode(&io(fs::read(path))?);
                let locale = path
                    .file_stem()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_string();
                result.languages.entry(locale).or_default().push(text.text);
                continue;
            }
            if relative.starts_with("recipes/")
                && assets.iter().any(|asset| root.starts_with(asset))
            {
                continue;
            }
            if !relevant
                || !path
                    .extension()
                    .is_some_and(|e| e == "json" || e == "jsonc")
            {
                continue;
            }
            let v = match limited_json(path, &mut budget) {
                Ok(v) => v,
                Err(e) => {
                    result.warn(path, e);
                    continue;
                }
            };
            if relative.starts_with("recipes/") {
                match recipes::parse(&v, &path_string(path)) {
                    Ok(recipe) => {
                        if recipes.insert(recipe.id.clone(), recipe).is_some() {
                            result.warn(path,"Identificador de receita sobrescrito pela fonte de maior prioridade.".into());
                        }
                    }
                    Err(e) => result.warn(path, e),
                }
            } else if relative == "textures/item_texture.json"
                || relative == "textures/terrain_texture.json"
            {
                if let Some(entries) = v["texture_data"].as_object() {
                    for (key, value) in entries {
                        if relative == "textures/item_texture.json" {
                            item_atlas.insert(key.clone(), value["textures"].clone());
                        }
                        result.atlas.insert(key.clone(), value["textures"].clone());
                    }
                }
            } else if relative.starts_with("models/") {
                if let Some(models) = v["minecraft:geometry"].as_array() {
                    for model in models {
                        if let Some(id) = model["description"]["identifier"].as_str() {
                            result.geometries.insert(id.into(), model.clone());
                        }
                    }
                }
            } else if relative == "blocks.json" {
                if let Some(entries) = v.as_object() {
                    for (key, value) in entries {
                        if key == "format_version" {
                            continue;
                        }
                        let id = if key.contains(':') {
                            key.clone()
                        } else {
                            format!("minecraft:{key}")
                        };
                        let entry = result.items.entry(id.clone()).or_default();
                        entry.faces = Some(if value["carried_textures"].is_null() {
                            value["textures"].clone()
                        } else {
                            value["carried_textures"].clone()
                        });
                        if id.starts_with("minecraft:") {
                            entry.shape = Some(
                                if id.ends_with("_stairs") {
                                    "stairs"
                                } else if id.ends_with("_slab") && !id.contains("double_slab") {
                                    "slab"
                                } else if id.ends_with("_fence") || id == "minecraft:fence" {
                                    "fence"
                                } else if id.ends_with("_wall") {
                                    "wall"
                                } else {
                                    "cube"
                                }
                                .into(),
                            );
                        }
                    }
                }
            } else {
                for key in ["minecraft:item", "minecraft:block"] {
                    let def = &v[key];
                    let Some(id) = def["description"]["identifier"].as_str() else {
                        continue;
                    };
                    let c = &def["components"];
                    let entry = result.items.entry(id.into()).or_default();
                    if !c["minecraft:display_name"].is_null() {
                        entry.name = c["minecraft:display_name"]
                            .as_str()
                            .or_else(|| c["minecraft:display_name"]["value"].as_str())
                            .map(str::to_owned);
                    }
                    if !c["minecraft:icon"].is_null() {
                        entry.icon = Some(c["minecraft:icon"].clone());
                    }
                    if key == "minecraft:item" {
                        entry.fuel_duration = c["minecraft:fuel"]["duration"]
                            .as_f64()
                            .filter(|d| d.is_finite() && *d > 0.);
                    }
                    let tags = if key == "minecraft:item" {
                        &mut entry.tags
                    } else {
                        &mut entry.block_tags
                    };
                    tags.extend(strings(&c["minecraft:tags"]["tags"]));
                    tags.extend(strings(&c["minecraft:tags"]));
                    tags.sort();
                    tags.dedup();
                    if key == "minecraft:block" {
                        if !c["minecraft:geometry"].is_null() {
                            entry.model = Some(c["minecraft:geometry"].clone());
                        }
                        if !c["minecraft:transformation"].is_null() {
                            entry.transform = Some(c["minecraft:transformation"].clone());
                        }
                        if let Some(materials) = c["minecraft:material_instances"].as_object() {
                            let mut faces = serde_json::Map::new();
                            for (face, mat) in materials {
                                if !mat["texture"].is_null() {
                                    faces.insert(face.clone(), mat["texture"].clone());
                                }
                            }
                            if !faces.is_empty() {
                                entry.faces = Some(Value::Object(faces));
                            }
                        }
                        let table = &c["minecraft:crafting_table"];
                        if !table.is_null() {
                            result.stations.push(json!({"id":id,"name":table["table_name"],"tags":table["crafting_tags"]}));
                        }
                    }
                }
            }
        }
        result.recipes = recipes.into_values().collect();
        // Versioned Bedrock reference, restricted to identifiers actually present
        // in the user's loaded resources. Block tags are never recipe item tags.
        let reference: Value =
            serde_json::from_str(include_str!("../../crafting-tag-reference.json"))
                .map_err(|e| e.to_string())?;
        if let Some(items) = reference["items"].as_object() {
            for id in items.keys() {
                if let Some(token) = id.strip_prefix("minecraft:") {
                    if result.atlas.contains_key(token) {
                        let item = result.items.entry(id.clone()).or_default();
                        if item.icon.is_none() {
                            item.icon = Some(json!(token));
                        }
                    }
                }
            }
        }
        for (token, asset) in &result.atlas {
            let id = format!("minecraft:{token}");
            if fuels::vanilla(&id) {
                result
                    .items
                    .entry(id)
                    .or_default()
                    .icon
                    .get_or_insert(asset.clone());
            }
        }
        for (id, token) in [("bow", "bow_standby"), ("crossbow", "crossbow_standby")] {
            if let Some(asset) = result.atlas.get(token) {
                result
                    .items
                    .entry(format!("minecraft:{id}"))
                    .or_default()
                    .icon
                    .get_or_insert(asset.clone());
            }
        }
        for wood in [
            "oak", "spruce", "birch", "jungle", "acacia", "dark_oak", "mangrove", "cherry",
            "pale_oak", "bamboo",
        ] {
            for (kind, token) in [("boat", "boat"), ("chest_boat", "chest_boat")] {
                let name = if wood == "bamboo" {
                    if kind == "boat" {
                        "bamboo_raft".to_owned()
                    } else {
                        "bamboo_chest_raft".to_owned()
                    }
                } else {
                    format!("{wood}_{kind}")
                };
                if let Some(asset) = result.atlas.get(token).and_then(|v| {
                    texture_paths(v).into_iter().find(|p| {
                        p.ends_with(&format!("/{name}"))
                            || (kind == "boat"
                                && p.ends_with(&format!(
                                    "/boat_{}",
                                    wood.replace("dark_oak", "darkoak")
                                )))
                    })
                }) {
                    result
                        .items
                        .entry(format!("minecraft:{name}"))
                        .or_default()
                        .icon
                        .get_or_insert(json!(asset));
                }
            }
        }
        // Inventory aliases must resolve to paths declared by the loaded atlas.
        for (tool, token) in [
            ("sword", "sword"),
            ("axe", "axe"),
            ("pickaxe", "pickaxe"),
            ("shovel", "shovel"),
            ("hoe", "hoe"),
        ] {
            for (name, material) in [
                ("wooden", "wood"),
                ("stone", "stone"),
                ("iron", "iron"),
                ("golden", "gold"),
                ("diamond", "diamond"),
                ("netherite", "netherite"),
                ("copper", "copper"),
            ] {
                if let Some(asset) = result.atlas.get(token).and_then(|v| {
                    texture_paths(v)
                        .into_iter()
                        .find(|p| p.ends_with(&format!("/{material}_{tool}")))
                }) {
                    let item = result
                        .items
                        .entry(format!("minecraft:{name}_{tool}"))
                        .or_default();
                    if item.icon.is_none() {
                        item.icon = Some(json!(asset));
                    }
                }
            }
        }
        if let Some(asset) = result.atlas.get("bucket").and_then(|v| {
            texture_paths(v)
                .into_iter()
                .find(|p| p.ends_with("/bucket_lava"))
        }) {
            result
                .items
                .entry("minecraft:lava_bucket".into())
                .or_default()
                .icon
                .get_or_insert(json!(asset));
        }
        let recipe_item_ids = result
            .recipes
            .iter()
            .flat_map(|recipe| {
                recipe
                    .inputs
                    .iter()
                    .map(|input| &input.ingredient)
                    .chain(&recipe.results)
            })
            .filter_map(|ingredient| ingredient.item.as_deref());
        for id in recipe_item_ids.chain(["minecraft:blaze_powder"]) {
            let Some(token) = id.strip_prefix("minecraft:") else {
                continue;
            };
            if let Some(asset) = item_atlas.get(token) {
                let item = result.items.entry(id.to_owned()).or_default();
                item.icon.get_or_insert_with(|| json!({"itemAtlas": asset}));
            }
        }
        for (id, item) in &mut result.items {
            if item.tags.is_empty() {
                item.tags = strings(&reference["items"][id]);
            }
            if item.block_tags.is_empty() {
                item.block_tags = strings(&reference["blocks"][id]);
            }
            for tag in &item.tags {
                result
                    .items_by_tag
                    .entry(tag.clone())
                    .or_default()
                    .push(id.clone());
            }
            if item.fuel_duration.is_some()
                || fuels::vanilla(id)
                || item
                    .tags
                    .iter()
                    .any(|tag| tag == "minecraft:logs_that_burn")
            {
                result.fuels.push(id.clone());
            }
        }
        for ids in result.items_by_tag.values_mut() {
            ids.sort_unstable();
            ids.dedup();
        }
        result.fuels.sort_unstable();
        for p in result.packs.clone() {
            for dep in p.dependencies {
                if !result.packs.iter().any(|x| x.uuid == dep) {
                    result.diagnostics.push(Diagnostic {
                        source: p.name.clone(),
                        message: format!("Dependência não importada: {dep}"),
                    });
                }
            }
        }
        progress(all.len(), all.len());
        Ok(result)
    }
    fn warn(&mut self, path: &Path, message: String) {
        if self.diagnostics.len() < 2000 {
            self.diagnostics.push(Diagnostic {
                source: path_string(path),
                message,
            });
        }
    }
    fn translate(&self, key: &str, locale: &str) -> Option<String> {
        let mut cache = self.language_cache.lock().ok()?;
        for locale in [locale, "en_US"] {
            let Some(sources) = self.languages.get(locale) else {
                continue;
            };
            let dictionary = cache.entry(locale.to_owned()).or_insert_with(|| {
                let mut dictionary = HashMap::new();
                for source in sources {
                    for line in source.lines() {
                        let line = line.trim_start_matches('\u{feff}').trim();
                        if line.starts_with('#') {
                            continue;
                        }
                        if let Some((key, value)) = line.split_once('=') {
                            dictionary.insert(
                                key.trim().to_owned(),
                                value.split("##").next().unwrap_or(value).trim().to_owned(),
                            );
                        }
                    }
                }
                dictionary
            });
            if let Some(value) = dictionary.get(key) {
                return Some(value.clone());
            }
        }
        None
    }
    pub fn name(&self, id: &str, locale: &str) -> (String, bool) {
        if let Some(key) = self.items.get(id).and_then(|i| i.name.as_ref()) {
            if let Some(v) = self.translate(key, locale) {
                return (v, true);
            }
            if !key.starts_with("item.") && !key.starts_with("tile.") && !key.contains(':') {
                return (key.clone(), true);
            }
        }
        let mut keys = vec![
            format!("item.{id}.name"),
            format!("tile.{id}.name"),
            format!("item.{id}"),
            format!("tile.{id}"),
            format!("item.{}.name", id.trim_start_matches("minecraft:")),
            format!("tile.{}.name", id.trim_start_matches("minecraft:")),
        ];
        if let Some(id) = id.strip_prefix("minecraft:") {
            for (wood, legacy, camel) in [
                ("oak", "oak", "oak"),
                ("spruce", "spruce", "spruce"),
                ("birch", "birch", "birch"),
                ("jungle", "jungle", "jungle"),
                ("acacia", "acacia", "acacia"),
                ("dark_oak", "big_oak", "darkOak"),
                ("mangrove", "mangrove", "mangrove"),
                ("cherry", "cherry", "cherry"),
                ("pale_oak", "pale_oak", "paleOak"),
            ] {
                if let Some(kind) = id.strip_prefix(&format!("{wood}_")) {
                    let family = match kind {
                        "planks" => "planks",
                        "log" => "log",
                        "wood" => "wood",
                        "slab" => "wooden_slab",
                        _ => kind,
                    };
                    keys.push(format!("tile.{family}.{legacy}.name"));
                    if kind == "fence" {
                        keys.push(format!("tile.{camel}Fence.name"));
                        if wood == "oak" {
                            keys.push("tile.fence.name".into());
                        }
                    }
                    if kind == "stairs" && wood == "oak" {
                        keys.push("tile.stairsWood.name".into());
                    }
                }
            }
            for family in ["stone", "dirt", "sand", "stonebrick", "sponge"] {
                keys.push(format!("tile.{family}.{id}.name"));
            }
            for family in [
                "wool",
                "concrete",
                "concrete_powder",
                "stained_glass",
                "stained_glass_pane",
                "terracotta",
            ] {
                if let Some(color) = id.strip_suffix(&format!("_{family}")) {
                    let family = match family {
                        "concrete_powder" => "concretePowder",
                        "terracotta" => "stained_hardened_clay",
                        other => other,
                    };
                    keys.push(format!("tile.{family}.{color}.name"));
                    let mut parts = color.split('_');
                    let mut camel = parts.next().unwrap_or_default().to_owned();
                    for part in parts {
                        let mut chars = part.chars();
                        if let Some(first) = chars.next() {
                            camel.extend(first.to_uppercase());
                            camel.push_str(chars.as_str());
                        }
                    }
                    keys.push(format!("tile.{family}.{camel}.name"));
                }
            }
        }
        for key in keys {
            if let Some(v) = self.translate(&key, locale) {
                return (v, true);
            }
        }
        (id.into(), false)
    }
    pub fn summary(&self, locale: &str) -> Value {
        json!({"packs":self.packs.iter().map(|pack|{let mut value=serde_json::to_value(pack).unwrap_or_else(|_|json!({}));value["name"]=json!(self.translate(&pack.name,locale).unwrap_or_else(||pack.name.clone()));value}).collect::<Vec<_>>(),"diagnostics":self.diagnostics,"stations":self.stations,"tagReference":{"version":"Preview 1.26.70.21","attribution":"Bedrock Wiki contributors / Bedrock OSS","url":"https://wiki.bedrock.dev/items/vanilla-item-tags","notice":"Referência versionada: pode diferir da versão instalada. Tags declaradas nos itens importados têm prioridade."},"languages":self.languages.keys().collect::<Vec<_>>(),"recipes":self.recipes.iter().map(|r| {
            let name = r.results.first().and_then(|ingredient| {
                let id = ingredient.item.as_deref()?;
                Some(self.ingredient_name(id, potion_appearance(id, ingredient).as_ref(), locale).0)
            }).unwrap_or_else(|| r.id.clone());
            json!({"id":r.id,"kind":r.kind,"source":r.source,"tags":r.tags,"results":r.results.iter().filter_map(|i|i.item.as_ref()).collect::<Vec<_>>(),"name":name,"ingredients":r.inputs.iter().map(|i|i.ingredient.item.as_ref().or(i.ingredient.tag.as_ref())).collect::<Vec<_>>()})
        }).collect::<Vec<_>>()})
    }
    pub fn recipe_icon(&mut self, id: &str) -> Result<Value> {
        let item = self
            .recipes
            .iter()
            .find(|r| r.id == id)
            .ok_or("Receita não encontrada.")?
            .results
            .first()
            .and_then(|ingredient| {
                let id = ingredient.item.as_deref()?;
                Some((id.to_owned(), potion_appearance(id, ingredient)))
            });
        Ok(item.map_or(Value::Null, |(id, appearance)| {
            self.icon_with_appearance(
                &id,
                0,
                appearance.as_ref().map(|(_, texture)| texture.as_str()),
            )
        }))
    }

    fn ingredient_name(
        &self,
        id: &str,
        potion: Option<&(String, String)>,
        locale: &str,
    ) -> (String, bool) {
        potion
            .and_then(|(key, _)| self.translate(key, locale))
            .map_or_else(|| self.name(id, locale), |name| (name, true))
    }
    pub fn generator_items(&self, query: &str, locale: &str, vanilla_only: bool) -> Value {
        let q = query.to_lowercase();
        let mut rows = self
            .items
            .keys()
            .filter(|id| !vanilla_only || id.starts_with("minecraft:"))
            .map(|id| (id.clone(), self.name(id, locale).0))
            .filter(|(id, name)| {
                q.is_empty() || id.to_lowercase().contains(&q) || name.to_lowercase().contains(&q)
            })
            .collect::<Vec<_>>();
        rows.sort_by(|a, b| a.1.cmp(&b.1));
        let total = rows.len();
        json!({"total":total,"items":rows.into_iter().take(60).map(|(id,name)|json!({"id":id,"name":name})).collect::<Vec<_>>()})
    }
    pub fn fuel_ids(&self) -> Vec<String> {
        self.fuels.clone()
    }
    pub fn brewing_paths(&self, id: &str) -> Result<Vec<Vec<String>>> {
        fn visit(
            c: &Catalog,
            id: &str,
            trail: &mut Vec<String>,
            paths: &mut Vec<Vec<String>>,
        ) -> Result<()> {
            if trail.iter().any(|s| s == id) {
                return Ok(());
            }
            if trail.len() >= 16 {
                return Err("Cadeia de poções excede 16 etapas.".into());
            }
            let recipe = c
                .recipes
                .iter()
                .find(|r| r.id == id)
                .ok_or("Receita não encontrada.")?;
            trail.push(id.into());
            let input = recipe.inputs.iter().find(|i| i.role == "input");
            let parents = c
                .recipes
                .iter()
                .filter(|r| {
                    r.kind.starts_with("brewing")
                        && r.id != id
                        && input.is_some_and(|input| {
                            r.results.iter().any(|o| {
                                o.item == input.ingredient.item && o.data == input.ingredient.data
                            })
                        })
                })
                .collect::<Vec<_>>();
            if parents.is_empty() {
                if paths.len() >= 24 {
                    return Err("Mais de 24 rotas de poções. Refine as fontes.".into());
                }
                paths.push(trail.iter().rev().cloned().collect());
            } else {
                for parent in parents {
                    visit(c, &parent.id, trail, paths)?;
                }
            }
            trail.pop();
            Ok(())
        }
        let recipe = self
            .recipes
            .iter()
            .find(|r| r.id == id)
            .ok_or("Receita não encontrada.")?;
        if !recipe.kind.starts_with("brewing") {
            return Ok(vec![]);
        }
        let mut paths = vec![];
        visit(self, id, &mut vec![], &mut paths)?;
        Ok(paths)
    }
    fn asset_path(&self, reference: &str) -> Option<PathBuf> {
        for root in self.roots.iter().rev() {
            for suffix in [".png", ".tga", ".jpg", ""] {
                if let Ok(p) = safe_join(root, &format!("{reference}{suffix}")) {
                    if p.is_file() {
                        return Some(p);
                    }
                }
            }
        }
        None
    }
    fn image(&self, reference: &str) -> Result<(image::RgbaImage, String)> {
        let p = self
            .asset_path(reference)
            .ok_or(format!("Textura não encontrada: {reference}"))?;
        if io(fs::metadata(&p))?.len() > 16 * 1024 * 1024 {
            return Err("Textura excede 16 MiB.".into());
        }
        let bytes = io(fs::read(&p))?;
        let format = if p.extension().is_some_and(|s| s == "tga") {
            image::ImageFormat::Tga
        } else {
            image::guess_format(&bytes).map_err(|e| e.to_string())?
        };
        let (w, h) = image::ImageReader::with_format(std::io::Cursor::new(&bytes), format)
            .into_dimensions()
            .map_err(|e| e.to_string())?;
        if w == 0 || h == 0 || u64::from(w) * u64::from(h) > 16 * 1024 * 1024 {
            return Err("Dimensões da textura excedem o limite.".into());
        }
        Ok((
            image::load_from_memory_with_format(&bytes, format)
                .map_err(|e| e.to_string())?
                .into_rgba8(),
            path_string(&p),
        ))
    }
    pub fn icon(&mut self, id: &str, variant: usize) -> Value {
        self.icon_with_appearance(id, variant, None)
    }
    fn icon_with_appearance(&mut self, id: &str, variant: usize, texture: Option<&str>) -> Value {
        let key = (
            id.to_owned(),
            variant,
            texture.unwrap_or_default().to_owned(),
        );
        if let Some(icon) = self.icons.get(&key) {
            return icon.clone();
        }
        let item = self.items.get(id).cloned().unwrap_or_default();
        let icon = item.icon.as_ref().map(|v| {
            v.as_str().map(Value::from).unwrap_or_else(|| {
                v.get("texture")
                    .or_else(|| v.get("textures").and_then(|v| v.get("default")))
                    .cloned()
                    .unwrap_or(Value::Null)
            })
        });
        let mut approximate = false;
        let mut variants = 1;
        let reference = item
            .icon
            .as_ref()
            .and_then(|value| value.get("itemAtlas"))
            .cloned()
            .or_else(|| {
                let name = icon.as_ref()?.as_str()?;
                self.atlas
                    .get(name)
                    .cloned()
                    .or_else(|| name.starts_with("textures/").then(|| json!(name)))
            });
        let reference = texture
            .map(Value::from)
            .or(reference)
            .filter(|_| item.faces.is_none());
        let rendered: Result<(image::RgbaImage, Vec<String>, &str)> =
            if let Some(reference) = reference {
                let paths = texture_paths(&reference);
                variants = paths.len();
                let path = paths.get(variant);
                path.ok_or("Atlas sem caminho de textura.".into())
                    .and_then(|p| self.image(p))
                    .map(|(i, p)| (i, vec![p], "item_2d"))
            } else if let Some(faces) = item.faces {
                let descriptor = item.model.clone().unwrap_or(Value::Null);
                let model_id = descriptor
                    .as_str()
                    .or_else(|| descriptor["identifier"].as_str());
                let shape = item.shape.as_deref().unwrap_or("cube");
                let model = match model_id {
                    Some("minecraft:geometry.full_block") | None => Ok(geometry::builtin(shape)),
                    Some(id) => self
                        .geometries
                        .get(id)
                        .cloned()
                        .ok_or(format!("Definição de geometria não encontrada: {id}")),
                };
                model.and_then(|model| {
                    let mut paths = vec![];
                    let pixels = geometry::render_with_transform(
                        &model,
                        &descriptor["bone_visibility"],
                        item.transform.as_ref().unwrap_or(&Value::Null),
                        |material| {
                            let token = faces
                                .as_str()
                                .or_else(|| faces[material].as_str())
                                .or_else(|| faces["side"].as_str())
                                .or_else(|| faces["*"].as_str())
                                .ok_or(format!("Material não definido: {material}"))?;
                            let references =
                                texture_paths(self.atlas.get(token).unwrap_or(&Value::Null));
                            let reference = references
                                .get(variant)
                                .or_else(|| references.first())
                                .map(String::as_str)
                                .or_else(|| token.starts_with("textures/").then_some(token))
                                .ok_or("Material sem referência no atlas.")?;
                            let (image, path) = self.image(reference)?;
                            if !paths.contains(&path) {
                                paths.push(path);
                            }
                            Ok(image)
                        },
                    )?;
                    approximate = true;
                    let kind = if model_id.is_some_and(|s| s != "minecraft:geometry.full_block") {
                        "block_geometry"
                    } else {
                        match shape {
                            "slab" => "block_slab",
                            "stairs" => "block_stairs",
                            "fence" => "block_fence",
                            "wall" => "block_wall",
                            _ => "block_cube",
                        }
                    };
                    Ok((pixels, paths, kind))
                })
            } else {
                Err(
                    "Item sem minecraft:icon ou faces de bloco resolvíveis nas fontes importadas."
                        .into(),
                )
            };
        let value = match rendered {
            Ok((image, paths, kind)) => {
                let image = if image.width() > 256 || image.height() > 256 {
                    image::DynamicImage::ImageRgba8(image)
                        .resize(256, 256, image::imageops::FilterType::Nearest)
                        .into_rgba8()
                } else {
                    image
                };
                let mut bytes = std::io::Cursor::new(vec![]);
                match image::DynamicImage::ImageRgba8(image)
                    .write_to(&mut bytes, image::ImageFormat::Png)
                {
                    Ok(()) => {
                        json!({"data":format!("data:image/png;base64,{}",B64.encode(bytes.into_inner())),"paths":paths,"kind":kind,"approximate":approximate})
                    }
                    Err(e) => json!({"error":e.to_string()}),
                }
            }
            Err(e) => json!({"error":e}),
        };
        let mut value = value;
        value["variants"] = json!(variants);
        self.icon_bytes += value["data"].as_str().map(str::len).unwrap_or(0);
        if self.icon_bytes > 32 * 1024 * 1024 {
            self.icons.clear();
            self.icon_bytes = 0;
        }
        self.icons.insert(key, value.clone());
        value
    }
    pub fn skin(&mut self) -> Value {
        if let Some(skin) = &self.skin_cache {
            return skin.clone();
        }
        let mut result = json!({});
        for (key, reference) in [
            ("panel", "textures/ui/dialog_background_opaque"),
            ("slot", "textures/ui/cell_image"),
            ("arrow", "textures/ui/arrow"),
            ("largeArrow", "textures/ui/arrow_large"),
            ("furnaceArrow", "textures/ui/arrow_inactive"),
            ("flame", "textures/ui/flame_empty_image"),
            ("brewingArrow", "textures/ui/brewing_arrow_empty"),
            ("brewingPipes", "textures/ui/brewing_pipes"),
            ("brewingFuelPipes", "textures/ui/brewing_fuel_pipes"),
            ("brewingFuelBar", "textures/ui/brewing_fuel_bar_empty"),
            ("brewingBubbles", "textures/ui/bubbles_empty"),
            ("brewingBottle", "textures/ui/bottle_empty"),
            ("smithingIcon", "textures/ui/smithing_icon"),
        ] {
            result[key] = match self.image(reference) {
                Ok((image, path)) => {
                    let mut png = std::io::Cursor::new(vec![]);
                    match image::DynamicImage::ImageRgba8(image)
                        .write_to(&mut png, image::ImageFormat::Png)
                    {
                        Ok(()) => {
                            let metadata = self
                                .asset_path(&format!("{reference}.json"))
                                .and_then(|p| limited_json(&p, &mut 0).ok())
                                .unwrap_or(json!({}));
                            json!({"data":format!("data:image/png;base64,{}",B64.encode(png.into_inner())),"metadata":metadata,"path":path})
                        }
                        Err(e) => json!({"error":e.to_string()}),
                    }
                }
                Err(e) => json!({"error":e}),
            };
        }
        self.skin_cache = Some(result.clone());
        result
    }
    pub fn variations(&self, request: &Value) -> Result<Value> {
        let ids = request["ids"]
            .as_array()
            .filter(|a| !a.is_empty() && a.len() <= 1024)
            .ok_or("Selecione de 1 a 1024 receitas para a animação.")?;
        let mut expanded_ids = vec![];
        for id in ids {
            let id = id.as_str().ok_or("Identificador inválido.")?;
            let paths = if request["includeBrewingChain"] == true {
                self.brewing_paths(id)?
            } else {
                vec![]
            };
            if paths.is_empty() {
                expanded_ids.push(json!(id));
            } else {
                for path in paths {
                    expanded_ids.extend(path.into_iter().map(Value::String));
                }
            }
        }
        if expanded_ids.len() > 1024 {
            return Err("Sequências excedem 1024 etapas. Refine a seleção.".into());
        }
        let mut frames = vec![];
        let mut warnings = vec![];
        for id in &expanded_ids {
            let id = id.as_str().ok_or("Identificador inválido.")?;
            let r = self
                .recipes
                .iter()
                .find(|r| r.id == id)
                .ok_or("Receita não encontrada.")?;
            let mut channels: BTreeMap<String, (Vec<usize>, Vec<String>)> = BTreeMap::new();
            if request["includeTags"] == true {
                for (index, input) in r.inputs.iter().enumerate() {
                    if let Some(tag) = &input.ingredient.tag {
                        let Some(alternatives) = self.items_by_tag.get(tag) else {
                            warnings.push(format!("{id}: tag {tag} sem alternativas conhecidas."));
                            continue;
                        };
                        channels
                            .entry(tag.clone())
                            .or_insert_with(|| (vec![], alternatives.clone()))
                            .0
                            .push(index);
                    }
                }
            }
            let mut choices = vec![json!({})];
            for (positions, alternatives) in channels.values() {
                if choices.len() * alternatives.len() + frames.len() > 1024 {
                    return Err("Mais de 1024 variações: refine a seleção ou desative a expansão das tags. Nenhuma combinação foi descartada silenciosamente.".into());
                }
                let mut expanded = vec![];
                for previous in &choices {
                    for item in alternatives {
                        let mut choice = previous.clone();
                        for index in positions {
                            choice[index.to_string()] = json!({"item":item});
                        }
                        expanded.push(choice);
                    }
                }
                choices = expanded;
            }
            let fuels = if request["includeFuels"] == true
                && r.kind == "furnace"
                && r.tags
                    .iter()
                    .any(|s| ["furnace", "blast_furnace", "smoker"].contains(&s.as_str()))
            {
                self.fuels.as_slice()
            } else {
                &[]
            };
            if !fuels.is_empty() {
                let mut expanded = vec![];
                for choice in choices {
                    for fuel in fuels {
                        if expanded.len() + frames.len() >= 1024 {
                            return Err(
                                "Combustíveis e tags excedem 1024 quadros. Refine a seleção."
                                    .into(),
                            );
                        }
                        let mut c = choice.clone();
                        c["fuel"] = json!({"item":fuel});
                        expanded.push(c);
                    }
                }
                choices = expanded;
            }
            for choice in choices {
                for result in 0..r.results.len().max(1) {
                    if frames.len() >= 1024 {
                        return Err("Animação excede 1024 quadros. Refine a seleção.".into());
                    }
                    frames.push(json!({"id":id,"choices":choice,"outputIndex":result}));
                }
            }
        }
        Ok(
            json!({"frames":frames,"warnings":warnings,"tagMode":"Ocorrências da mesma tag variam juntas; tags diferentes geram combinações."}),
        )
    }
    pub fn view(&mut self, id: &str, locale: &str, choices: &Value) -> Result<Value> {
        let recipe = self
            .recipes
            .iter()
            .find(|r| r.id == id)
            .cloned()
            .ok_or("Receita não encontrada.")?;
        let refs: Vec<Ingredient> = recipe
            .inputs
            .iter()
            .map(|i| i.ingredient.clone())
            .chain(recipe.results.iter().cloned())
            .collect();
        let mut resolved = vec![];
        for (index, ingredient) in refs.iter().enumerate() {
            let alternatives = ingredient
                .tag
                .as_ref()
                .and_then(|tag| self.items_by_tag.get(tag))
                .map_or(&[][..], Vec::as_slice);
            let chosen = choices[index.to_string()]["item"].as_str();
            let selected = ingredient.item.clone().or_else(|| {
                chosen
                    .filter(|s| alternatives.iter().any(|id| id == s))
                    .map(str::to_owned)
            });
            let variant = choices[index.to_string()]["variant"]
                .as_u64()
                .unwrap_or(0)
                .min(1024) as usize;
            let mut row =
                json!({"ingredient":ingredient,"alternatives":alternatives,"selected":selected});
            let mut recognized_potion = false;
            if let Some(id) = selected {
                let appearance = potion_appearance(&id, ingredient);
                recognized_potion = appearance.is_some();
                let (name, translated) = self.ingredient_name(&id, appearance.as_ref(), locale);
                row["name"] = json!(name);
                row["translated"] = json!(translated);
                row["icon"] = self.icon_with_appearance(
                    &id,
                    variant,
                    appearance.as_ref().map(|(_, texture)| texture.as_str()),
                );
            } else {
                row["name"] = json!(format!("#{}", ingredient.tag.as_deref().unwrap_or("?")));
                row["icon"] = json!({"error":"Selecione uma alternativa conhecida; nenhuma foi escolhida automaticamente."});
            }
            if ingredient.data.is_some() && !recognized_potion {
                row["variantWarning"]=json!("Dados legados preservados; selecione a variante visual e confira o resultado no jogo.");
            }
            resolved.push(row);
        }
        let stations: Vec<_> = self
            .stations
            .iter()
            .filter(|s| {
                strings(&s["tags"])
                    .iter()
                    .any(|tag| recipe.tags.contains(tag))
            })
            .cloned()
            .collect();
        let fuels = if recipe.kind == "furnace" {
            self.fuel_ids()
        } else if recipe.kind.starts_with("brewing")
            && self.items.contains_key("minecraft:blaze_powder")
        {
            vec!["minecraft:blaze_powder".into()]
        } else {
            vec![]
        };
        let selected_fuel = choices["fuel"]["item"]
            .as_str()
            .filter(|id| fuels.iter().any(|f| f == id))
            .map(str::to_owned)
            .or_else(|| fuels.first().cloned());
        let fuel=selected_fuel.map(|id|json!({"selected":id,"name":self.name(&id,locale).0,"ingredient":{"count":1},"icon":self.icon(&id,0)}));
        let brewing_paths = if recipe.kind.starts_with("brewing") {
            self.brewing_paths(&recipe.id)?
        } else {
            Vec::new()
        };
        let profile = |recipe: &Recipe| {
            let mut classic = layout::classic(recipe);
            let key = classic["titleKey"].as_str().unwrap_or("container.crafting");
            classic["title"] = json!(self.translate(key, locale).unwrap_or_else(|| match key {
                "container.stonecutter" => "Stonecutter",
                "container.brewing" => "Brewing Stand",
                "container.smithing_table.upgrade" => "Upgrade Gear",
                "container.furnace" => "Furnace",
                "tile.blast_furnace.name" => "Blast Furnace",
                "tile.smoker.name" => "Smoker",
                _ => "Crafting",
            }
            .into()));
            classic
        };
        let station_layouts: serde_json::Map<String, Value> = layout::compatible_stations(&recipe)
            .into_iter()
            .map(|tag| {
                let mut r = recipe.clone();
                r.tags = vec![tag.clone()];
                (tag, profile(&r))
            })
            .collect();
        let classic = recipe
            .tags
            .iter()
            .find_map(|tag| station_layouts.get(tag))
            .cloned()
            .unwrap_or_else(|| profile(&recipe));
        Ok(
            json!({"labels":{"personal":self.translate("container.crafting",locale).unwrap_or_else(||"Crafting".into())},"fuel":fuel,"fuelAlternatives":fuels,"brewingPaths":brewing_paths,"stationLayouts":station_layouts,"classicLayout":classic,"skin":self.skin(),"layout":layout::compose(&recipe),"recipe":recipe,"resolved":resolved,"customStations":stations,"fidelity":"adapted","notice":"Área da receita com os recursos locais. Poções exibem entrada e saída juntas. A rotação de combustíveis é visual e não cria uma tag no addon."}),
        )
    }
}
