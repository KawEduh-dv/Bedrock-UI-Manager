//! Identify a file from the recorded resource stack of a user-selected world.
//! This is filesystem evidence. The active game screen and in-memory pack stack are separate.

use crate::storage::{canonical, decode, parse_json, path_string, safe_join, Result};
use serde_json::{json, Value};
use std::{
    collections::{HashMap, HashSet},
    fs::{self, File, Metadata},
    io::{ErrorKind, Read},
    path::{Path, PathBuf},
};
use uuid::Uuid;

const MAX_METADATA_BYTES: u64 = 512 * 1024;
const MAX_PACK_ENTRIES: usize = 2048;
const MAX_STACK_ENTRIES: usize = 512;
const MAX_UI_FILES: usize = 10_000;
const MAX_UI_SCAN_ENTRIES: usize = 50_000;

#[derive(Clone, Debug, Eq, Hash, PartialEq)]
struct PackKey {
    id: Uuid,
    version: [u32; 3],
}

impl PackKey {
    fn parse(id: &Value, version: &Value) -> Option<Self> {
        let id = Uuid::parse_str(id.as_str()?).ok()?;
        let version = if let Some(parts) = version.as_array() {
            let [major, minor, patch] = parts.as_slice() else {
                return None;
            };
            [major, minor, patch].map(|part| part.as_u64().and_then(|n| u32::try_from(n).ok()))
        } else {
            let mut parts = version.as_str()?.split('.');
            let numbers =
                [parts.next()?, parts.next()?, parts.next()?].map(|part| part.parse().ok());
            if parts.next().is_some() {
                return None;
            }
            numbers
        };
        let [Some(major), Some(minor), Some(patch)] = version else {
            return None;
        };
        Some(Self {
            id,
            version: [major, minor, patch],
        })
    }
}

struct Pack {
    key: PackKey,
    title: String,
    root: PathBuf,
}

fn is_link(metadata: &Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x400;
        if metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
            return true;
        }
    }
    metadata.file_type().is_symlink()
}

fn read_metadata(path: &Path) -> Result<Option<Value>> {
    let metadata = match fs::symlink_metadata(path) {
        Ok(metadata) => metadata,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error.to_string()),
    };
    if !metadata.is_file() || is_link(&metadata) || metadata.len() > MAX_METADATA_BYTES {
        return Err(
            "Metadados não são um arquivo local regular ou excedem o limite de leitura.".into(),
        );
    }
    let mut bytes = Vec::with_capacity(metadata.len() as usize);
    File::open(path)
        .and_then(|file| file.take(MAX_METADATA_BYTES + 1).read_to_end(&mut bytes))
        .map_err(|error| error.to_string())?;
    if bytes.len() as u64 > MAX_METADATA_BYTES {
        return Err("Metadados excedem o limite de leitura.".into());
    }
    let text = decode(&bytes);
    if !text.lossless {
        return Err("Codificação de metadados inválida.".into());
    }
    parse_json(&text.text).map(Some)
}

fn named(path: &Path, expected: &str) -> bool {
    path.file_name()
        .and_then(|name| name.to_str())
        .is_some_and(|name| name.eq_ignore_ascii_case(expected))
}

fn push_catalogs(base: &Path, into: &mut Vec<PathBuf>) {
    into.push(base.join("resource_packs"));
    into.push(base.join("development_resource_packs"));
}

fn catalog_paths(world: &Path, extra: &[PathBuf]) -> Vec<PathBuf> {
    let mut locations = Vec::new();
    push_catalogs(world, &mut locations);
    if let Some(base) = world
        .parent()
        .filter(|path| named(path, "minecraftWorlds"))
        .and_then(Path::parent)
    {
        push_catalogs(base, &mut locations);
        // Bedrock for Windows may store personal worlds and shared packs in adjacent profiles.
        if let Some(users) = base
            .parent()
            .filter(|path| named(base, "com.mojang") && named(path, "games"))
            .and_then(Path::parent)
            .and_then(Path::parent)
            .filter(|path| named(path, "Users"))
        {
            let shared = users.join("Shared").join("games").join("com.mojang");
            if canonical(&shared).is_ok_and(|resolved| resolved.starts_with(users)) {
                push_catalogs(&shared, &mut locations);
            }
        }
    }
    locations.extend(extra.iter().take(MAX_PACK_ENTRIES).cloned());
    locations
}

fn directory(path: &Path) -> Result<Option<PathBuf>> {
    match fs::symlink_metadata(path) {
        Ok(metadata) if metadata.is_dir() && !is_link(&metadata) => canonical(path).map(Some),
        Ok(_) => Err("A pasta de packs precisa ser um diretório local regular.".into()),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

fn read_pack(root: &Path) -> Result<Option<Pack>> {
    let Some(manifest) = read_metadata(&root.join("manifest.json"))? else {
        return Ok(None);
    };
    if !manifest["modules"]
        .as_array()
        .is_some_and(|modules| modules.iter().any(|module| module["type"] == "resources"))
    {
        return Ok(None);
    }
    let header = &manifest["header"];
    let key = PackKey::parse(&header["uuid"], &header["version"])
        .ok_or_else(|| "UUID ou versão de manifesto inválidos.".to_owned())?;
    let title = header["name"].as_str().unwrap_or_default().to_owned();
    Ok(Some(Pack {
        key,
        title,
        root: root.to_path_buf(),
    }))
}

fn record_pack(
    root: &Path,
    required: &HashSet<PackKey>,
    found: &mut HashMap<PackKey, Vec<Pack>>,
    issues: &mut Vec<Value>,
) {
    match read_pack(root) {
        Ok(Some(pack)) if required.contains(&pack.key) => {
            found.entry(pack.key.clone()).or_default().push(pack)
        }
        Ok(_) => {}
        Err(error) => issues
            .push(json!({"kind":"pack_manifest_error","path":path_string(root),"message":error})),
    }
}

fn installed_packs(
    locations: &[PathBuf],
    required: &HashSet<PackKey>,
    issues: &mut Vec<Value>,
) -> HashMap<PackKey, Vec<Pack>> {
    let mut found: HashMap<_, Vec<_>> = HashMap::new();
    let mut visited_catalogs = HashSet::new();
    let mut visited_packs = HashSet::new();
    let mut examined = 0;
    'catalogs: for location in locations {
        let root = match directory(location) {
            Ok(Some(root)) => root,
            Ok(None) => continue,
            Err(error) => {
                issues.push(json!({"kind":"pack_catalog_error","path":path_string(location),"message":error}));
                continue;
            }
        };
        if !visited_catalogs.insert(root.clone()) {
            continue;
        }
        if root.join("manifest.json").symlink_metadata().is_ok() {
            if visited_packs.insert(root.clone()) {
                record_pack(&root, required, &mut found, issues);
            }
            continue;
        }
        let entries = match fs::read_dir(&root) {
            Ok(entries) => entries,
            Err(error) => {
                issues.push(json!({"kind":"pack_catalog_error","path":path_string(&root),"message":error.to_string()}));
                continue;
            }
        };
        for entry in entries {
            if examined == MAX_PACK_ENTRIES {
                issues.push(json!({"kind":"pack_scan_limit","limit":MAX_PACK_ENTRIES}));
                break 'catalogs;
            }
            examined += 1;
            let entry = match entry {
                Ok(entry) => entry,
                Err(error) => {
                    issues.push(json!({"kind":"pack_catalog_error","path":path_string(&root),"message":error.to_string()}));
                    continue;
                }
            };
            match entry.file_type() {
                Ok(kind) if kind.is_dir() => {}
                Ok(_) => continue,
                Err(error) => {
                    issues.push(json!({"kind":"pack_catalog_error","path":path_string(&entry.path()),"message":error.to_string()}));
                    continue;
                }
            }
            match directory(&entry.path()) {
                Ok(Some(path)) if path.starts_with(&root) && visited_packs.insert(path.clone()) => {
                    record_pack(&path, required, &mut found, issues);
                }
                Ok(_) => {}
                Err(error) => issues.push(json!({"kind":"pack_catalog_error","path":path_string(&entry.path()),"message":error})),
            }
        }
    }
    for copies in found.values_mut() {
        copies.sort_by(|a, b| a.root.cmp(&b.root));
    }
    found
}

fn validate_ui_path(relative: &str) -> Result<()> {
    let valid_component = |part: &str| {
        let stem = part
            .split('.')
            .next()
            .unwrap_or_default()
            .to_ascii_uppercase();
        let device = matches!(stem.as_str(), "AUX" | "CON" | "NUL" | "PRN")
            || ((stem.starts_with("COM") || stem.starts_with("LPT"))
                && stem.chars().count() == 4
                && stem.ends_with(|c: char| c.is_ascii_digit() || "¹²³".contains(c)));
        !device
            && !part.is_empty()
            && !part.ends_with(['.', ' '])
            && !part
                .chars()
                .any(|c| c.is_control() || "\\:<>|\"?*".contains(c))
    };
    if relative.len() > 1024
        || !relative.starts_with("ui/")
        || !relative.to_ascii_lowercase().ends_with(".json")
        || !relative.split('/').all(valid_component)
    {
        return Err("Selecione um caminho de tela JSON dentro de ui/.".into());
    }
    Ok(())
}

fn ui_file(root: &Path, relative: &str) -> Result<Option<PathBuf>> {
    let path = safe_join(root, relative)?;
    match fs::symlink_metadata(&path) {
        Ok(metadata) if metadata.is_file() && !is_link(&metadata) => {
            let actual = canonical(path)?;
            if !actual.starts_with(root) {
                return Err("A interface está fora da pasta do pack.".into());
            }
            Ok(Some(actual))
        }
        Ok(_) => Err("A interface precisa ser um arquivo regular do pack.".into()),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

fn collect_ui_files(root: &Path, into: &mut Vec<String>, scanned: &mut usize) -> Result<()> {
    fn visit(
        pack: &Path,
        directory: &Path,
        depth: usize,
        into: &mut Vec<String>,
        scanned: &mut usize,
    ) -> Result<()> {
        if depth > 24 {
            return Ok(());
        }
        for entry in fs::read_dir(directory).map_err(|error| error.to_string())? {
            *scanned += 1;
            if *scanned > MAX_UI_SCAN_ENTRIES {
                return Err("O catálogo de JSON UI atingiu o limite de segurança.".into());
            }
            let entry = entry.map_err(|error| error.to_string())?;
            let metadata = fs::symlink_metadata(entry.path()).map_err(|error| error.to_string())?;
            if is_link(&metadata) {
                continue;
            }
            if metadata.is_dir() {
                visit(pack, &entry.path(), depth + 1, into, scanned)?;
                continue;
            }
            if !metadata.is_file()
                || !entry
                    .path()
                    .extension()
                    .and_then(|ext| ext.to_str())
                    .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
            {
                continue;
            }
            let file = canonical(entry.path())?;
            if !file.starts_with(pack) {
                continue;
            }
            let Some(relative) = file.strip_prefix(pack).ok().and_then(|path| path.to_str()) else {
                continue;
            };
            let relative = relative.replace('\\', "/");
            if validate_ui_path(&relative).is_err() {
                continue;
            }
            if !into
                .iter()
                .any(|existing| existing.eq_ignore_ascii_case(&relative))
            {
                if into.len() >= MAX_UI_FILES {
                    return Err("O catálogo de JSON UI excedeu 10.000 arquivos.".into());
                }
                into.push(relative);
            }
        }
        Ok(())
    }

    let Some(pack) = directory(root)? else {
        return Ok(());
    };
    let Some(ui) = directory(&pack.join("ui"))? else {
        return Ok(());
    };
    if !ui.starts_with(&pack) {
        return Err("A pasta ui está fora do pack.".into());
    }
    visit(&pack, &ui, 0, into, scanned)
}

/// Enumerate JSON UI files from the selected world's registered resource packs and local vanilla library.
/// Registration order is reported as evidence; effective runtime precedence is not claimed.
pub fn list_ui_files(
    world: &Path,
    pack_locations: &[PathBuf],
    vanilla_root: Option<&Path>,
) -> Result<Value> {
    let world = directory(world)?.ok_or_else(|| "A pasta do mundo não existe.".to_owned())?;
    let world_list = world.join("world_resource_packs.json");
    let list = read_metadata(&world_list)
        .map_err(|error| format!("world_resource_packs.json: {error}"))?;
    if list.is_none() && !world.join("level.dat").is_file() {
        return Err("A pasta escolhida não contém os metadados de um mundo Bedrock.".into());
    }
    let mut registrations = Vec::new();
    let mut required = HashSet::new();
    let mut issues = Vec::new();
    if let Some(list) = &list {
        let rows = list.as_array().ok_or_else(|| {
            "world_resource_packs.json precisa conter uma lista de packs.".to_owned()
        })?;
        if rows.len() > MAX_STACK_ENTRIES {
            return Err(
                "O mundo registra mais packs do que este catálogo consegue verificar.".into(),
            );
        }
        for (index, row) in rows.iter().enumerate() {
            let Some(key) = PackKey::parse(&row["pack_id"], &row["version"]) else {
                issues.push(json!({"kind":"invalid_registration","stackIndex":index}));
                continue;
            };
            if !required.insert(key.clone()) {
                continue;
            }
            registrations.push((index, key));
        }
    }
    let found = if registrations.is_empty() {
        HashMap::new()
    } else {
        installed_packs(
            &catalog_paths(&world, pack_locations),
            &required,
            &mut issues,
        )
    };
    let mut catalog = Vec::<(String, Vec<Value>)>::new();
    let mut catalog_index = HashMap::<String, usize>::new();
    let mut scanned = 0usize;
    for (index, key) in registrations {
        let Some(packs) = found.get(&key) else {
            issues.push(json!({"kind":"pack_version_unavailable","stackIndex":index,"packId":key.id.to_string(),"version":key.version}));
            continue;
        };
        for pack in packs {
            let mut files = Vec::new();
            if let Err(error) = collect_ui_files(&pack.root, &mut files, &mut scanned) {
                issues.push(json!({"kind":"ui_catalog_error","packRoot":path_string(&pack.root),"message":error}));
                break;
            }
            for relative in files {
                let key = relative.to_ascii_lowercase();
                let source = json!({"source":"world_pack","packTitle":pack.title,"stackIndex":index,"confidence":"registered_pack_file"});
                if let Some(slot) = catalog_index.get(&key).copied() {
                    catalog[slot].1.push(source);
                } else {
                    catalog_index.insert(key, catalog.len());
                    catalog.push((relative, vec![source]));
                }
            }
        }
    }
    if let Some(root) = vanilla_root {
        let mut files = Vec::new();
        if let Err(error) = collect_ui_files(root, &mut files, &mut scanned) {
            issues.push(json!({"kind":"vanilla_ui_catalog_error","message":error}));
        }
        for relative in files {
            let key = relative.to_ascii_lowercase();
            let source = json!({"source":"vanilla","confidence":"library_file"});
            if let Some(slot) = catalog_index.get(&key).copied() {
                catalog[slot].1.push(source);
            } else {
                catalog_index.insert(key, catalog.len());
                catalog.push((relative, vec![source]));
            }
        }
    }
    let screens = catalog
        .into_iter()
        .map(|(relative_path, sources)| json!({"relativePath":relative_path,"sources":sources}))
        .collect::<Vec<_>>();
    Ok(
        json!({"world":path_string(&world),"worldListPresent":list.is_some(),"gameStateConfirmed":false,
        "stackPriorityVerified":false,"screens":screens,"issues":issues}),
    )
}

/// Enumerate a local vanilla library when the user has not selected a world.
/// This is a catalog of possible files, not evidence that a file is active in-game.
pub fn list_vanilla_ui_files(vanilla_root: Option<&Path>) -> Result<Value> {
    let Some(root) = vanilla_root else {
        return Ok(json!({
            "world": null,
            "worldListPresent": false,
            "gameStateConfirmed": false,
            "stackPriorityVerified": false,
            "sourceScope": "vanilla_only",
            "screens": [],
            "issues": [{"kind":"vanilla_library_unavailable"}],
        }));
    };
    let root =
        directory(root)?.ok_or_else(|| "A biblioteca vanilla n\u{00e3}o existe.".to_owned())?;
    let mut files = Vec::new();
    let mut scanned = 0usize;
    collect_ui_files(&root, &mut files, &mut scanned)?;
    let screens = files
        .into_iter()
        .map(|relative_path| {
            json!({
                "relativePath": relative_path,
                "sources": [{"source":"vanilla","confidence":"library_file"}],
            })
        })
        .collect::<Vec<_>>();
    Ok(json!({
        "world": null,
        "worldListPresent": false,
        "gameStateConfirmed": false,
        "stackPriorityVerified": false,
        "sourceScope": "vanilla_only",
        "screens": screens,
        "issues": [],
    }))
}

/// Resolve a screen from the local vanilla library as an unconfirmed candidate.
pub fn resolve_vanilla_ui_file(vanilla_root: &Path, relative: &str) -> Result<Value> {
    validate_ui_path(relative)?;
    let root = directory(vanilla_root)?
        .ok_or_else(|| "A biblioteca vanilla n\u{00e3}o existe.".to_owned())?;
    let Some(path) = ui_file(&root, relative)? else {
        return Ok(json!({
            "status":"unavailable",
            "gameStateConfirmed":false,
            "stackPriorityVerified":false,
            "candidates":[],
            "issues":[],
        }));
    };
    let candidate = json!({
        "path":path_string(&path),
        "packRoot":path_string(&root),
        "packTitle":"Biblioteca Vanilla",
        "source":"vanilla",
        "confidence":"local_library_candidate",
        "relative":relative,
    });
    Ok(json!({
        "status":"vanilla_fallback",
        "gameStateConfirmed":false,
        "stackPriorityVerified":false,
        "candidates":[candidate],
        "issues":[],
    }))
}

pub fn capture_catalogs() -> Vec<PathBuf> {
    let mut locations = Vec::new();
    if let Some(roaming) = std::env::var_os("APPDATA").map(PathBuf::from) {
        for edition in ["Minecraft Bedrock", "Minecraft Bedrock Preview"] {
            let users = roaming.join(edition).join("Users");
            push_catalogs(&users.join("Shared/games/com.mojang"), &mut locations);
            for user in fs::read_dir(users)
                .into_iter()
                .flatten()
                .filter_map(|entry| entry.ok())
                .take(64)
            {
                if user.file_type().is_ok_and(|kind| kind.is_dir()) {
                    push_catalogs(&user.path().join("games/com.mojang"), &mut locations);
                }
            }
        }
    }
    if let Some(local) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) {
        for package in ["Microsoft.MinecraftUWP", "Microsoft.MinecraftWindowsBeta"] {
            push_catalogs(
                &local.join(format!(
                    "Packages/{package}_8wekyb3d8bbwe/LocalState/games/com.mojang"
                )),
                &mut locations,
            );
        }
    }
    locations
}

pub fn resolve_form_capture(link: &Value, catalogs: &[PathBuf]) -> Result<Value> {
    let key = PackKey::parse(&link["resourcePackId"], &link["version"])
        .ok_or("A captura precisa identificar o UUID e a versão exata do Resource Pack.")?;
    let relative = link["file"]
        .as_str()
        .ok_or("A captura não identifica o JSON UI.")?;
    validate_ui_path(relative)?;
    let root = link["root"]
        .as_str()
        .filter(|name| !name.is_empty() && name.len() <= 256)
        .ok_or("A captura não identifica o controle raiz.")?;
    let mut issues = Vec::new();
    let mut installed = installed_packs(catalogs, &HashSet::from([key.clone()]), &mut issues);
    let Some(packs) = installed.remove(&key) else {
        return Ok(Value::Null);
    };
    if packs.len() != 1 {
        return Err(
            "Há mais de uma cópia instalada do pack registrado. Confirme a origem manualmente."
                .into(),
        );
    }
    if issues
        .iter()
        .any(|issue| issue["kind"] == "pack_scan_limit")
    {
        return Err("A busca atingiu o limite de packs. Confirme a origem manualmente.".into());
    }
    let pack = &packs[0];
    let Some(file) = ui_file(&pack.root, relative)? else {
        return Ok(Value::Null);
    };
    let data = read_metadata(&file)?.ok_or("O JSON UI registrado não está disponível.")?;
    if !data.as_object().is_some_and(|entries| {
        entries.iter().any(|(name, value)| {
            (name == root || name.split('@').next() == Some(root)) && value.is_object()
        })
    }) {
        return Err("O controle raiz registrado não existe no JSON UI da versão instalada.".into());
    }
    Ok(
        json!({"path":path_string(&file),"packRoot":path_string(&pack.root),"packTitle":pack.title,
        "namespace":data["namespace"],"root":root,"source":"captured_manifest","confidence":"file_and_manifest"}),
    )
}

/// Find on-disk JSON UI candidates for a path in a selected development world.
/// Extra locations and vanilla_root are supplied by the caller from local, approved sources.
pub fn resolve(
    world: &Path,
    relative_ui: &str,
    pack_locations: &[PathBuf],
    vanilla_root: Option<&Path>,
) -> Result<Value> {
    validate_ui_path(relative_ui)?;
    let world = directory(world)?.ok_or_else(|| "A pasta do mundo não existe.".to_owned())?;
    let world_list = world.join("world_resource_packs.json");
    let list = read_metadata(&world_list)
        .map_err(|error| format!("world_resource_packs.json: {error}"))?;
    if list.is_none() && !world.join("level.dat").is_file() {
        return Err("A pasta escolhida não contém os metadados de um mundo Bedrock.".into());
    }
    let mut registrations = Vec::new();
    let mut required = HashSet::new();
    let mut issues = Vec::new();
    if let Some(list) = &list {
        let rows = list.as_array().ok_or_else(|| {
            "world_resource_packs.json precisa conter uma lista de packs.".to_owned()
        })?;
        if rows.len() > MAX_STACK_ENTRIES {
            return Err(
                "O mundo registra mais packs do que este diagnóstico consegue verificar.".into(),
            );
        }
        let mut ids = HashSet::new();
        for (index, row) in rows.iter().enumerate() {
            let Some(key) = PackKey::parse(&row["pack_id"], &row["version"]) else {
                issues.push(json!({"kind":"invalid_registration","stackIndex":index}));
                continue;
            };
            if !required.insert(key.clone()) {
                issues.push(json!({"kind":"duplicate_registration","stackIndex":index,"packId":key.id.to_string(),"version":key.version}));
                continue;
            }
            if !ids.insert(key.id) {
                issues.push(json!({"kind":"multiple_registered_versions","stackIndex":index,"packId":key.id.to_string()}));
            }
            registrations.push((index, key));
        }
    }

    let found = if registrations.is_empty() {
        HashMap::new()
    } else {
        installed_packs(
            &catalog_paths(&world, pack_locations),
            &required,
            &mut issues,
        )
    };
    let mut candidates = Vec::new();
    for (index, key) in registrations {
        let Some(packs) = found.get(&key) else {
            issues.push(json!({"kind":"pack_version_unavailable","stackIndex":index,"packId":key.id.to_string(),"version":key.version}));
            continue;
        };
        if packs.len() > 1 {
            issues.push(json!({"kind":"multiple_installed_copies","stackIndex":index,"packId":key.id.to_string(),"version":key.version,"packRoots":packs.iter().map(|pack| path_string(&pack.root)).collect::<Vec<_>>()}));
        }
        for pack in packs {
            match ui_file(&pack.root, relative_ui) {
                Ok(Some(path)) => candidates.push(json!({
                    "path":path_string(&path), "packRoot":path_string(&pack.root),
                    "packTitle":pack.title, "packId":key.id.to_string(), "version":key.version,
                    "source":"world_pack", "confidence":"file_and_manifest", "stackIndex":index
                })),
                Ok(None) => {}
                Err(error) => issues.push(json!({"kind":"ui_file_error","packRoot":path_string(&pack.root),"message":error})),
            }
        }
    }
    let world_candidates = candidates.len();
    let stack_has_gaps = !issues.is_empty();
    if let Some(root) = vanilla_root {
        match directory(root).and_then(|root| {
            let root = root.ok_or_else(|| "Biblioteca vanilla indisponível.".to_owned())?;
            ui_file(&root, relative_ui).map(|file| file.map(|file| (root, file)))
        }) {
            Ok(Some((root, path))) => candidates.push(json!({
                "path":path_string(&path), "packRoot":path_string(&root),
                "source":"vanilla", "confidence":"library_file"
            })),
            Ok(None) => {}
            Err(error) => issues.push(json!({"kind":"vanilla_file_error","message":error})),
        }
    }
    let status = match (world_candidates, stack_has_gaps, candidates.is_empty()) {
        (multiple, _, _) if multiple > 1 => "ambiguous_world_candidates",
        (_, true, _) => "incomplete_world_stack",
        (1, _, _) => "unique_world_candidate",
        (0, _, false) => "vanilla_fallback",
        _ => "unavailable",
    };
    Ok(json!({
        "relativePath":relative_ui, "world":path_string(&world), "status":status,
        "worldListPresent":list.is_some(), "candidateOrder":"world_list_then_vanilla",
        "gameStateConfirmed":false, "stackPriorityVerified":false,
        "candidates":candidates, "issues":issues,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    const FIRST: &str = "48c06915-c0e3-4aa0-949b-f44ab5cc4275";
    const SECOND: &str = "e3559cc4-16b8-4b1d-b337-5a75e7c02df9";
    const TARGET: &str = "ui/inventory_screen.json";

    fn fixture() -> (TempDir, PathBuf, PathBuf, PathBuf) {
        let temp = tempfile::tempdir().unwrap();
        let personal = temp.path().join("Users/123/games/com.mojang");
        let shared = temp.path().join("Users/Shared/games/com.mojang");
        let world = personal.join("minecraftWorlds/TestWorld");
        fs::create_dir_all(&world).unwrap();
        fs::write(world.join("level.dat"), []).unwrap();
        fs::create_dir_all(&shared).unwrap();
        let vanilla = temp.path().join("vanilla");
        write_ui(&vanilla);
        (temp, world, shared, vanilla)
    }

    fn write_ui(root: &Path) {
        fs::create_dir_all(root.join("ui")).unwrap();
        fs::write(root.join(TARGET), r#"{"namespace":"inventory"}"#).unwrap();
    }

    #[test]
    fn lists_nested_json_ui_from_registered_packs_and_vanilla_without_claiming_active_screen() {
        let (_temp, world, shared, vanilla) = fixture();
        let active = shared.join("development_resource_packs/Active");
        let inactive = shared.join("development_resource_packs/Inactive");
        write_pack(&active, FIRST, json!([1, 0, 0]), true);
        write_pack(&inactive, SECOND, json!([1, 0, 0]), true);
        fs::create_dir_all(active.join("ui/forms/nested")).unwrap();
        fs::write(active.join("ui/forms/nested/shop.JSON"), "{}").unwrap();
        fs::create_dir_all(inactive.join("ui/custom")).unwrap();
        fs::write(inactive.join("ui/custom/not-active.json"), "{}").unwrap();
        fs::create_dir_all(vanilla.join("ui/extra")).unwrap();
        fs::write(vanilla.join("ui/extra/experimental_screen.json"), "{}").unwrap();
        rows(&world, &[json!({"pack_id":FIRST,"version":[1,0,0]})]);

        let result = list_ui_files(&world, std::slice::from_ref(&shared), Some(&vanilla)).unwrap();
        let screens = result["screens"].as_array().unwrap();
        let paths = screens
            .iter()
            .map(|row| row["relativePath"].as_str().unwrap())
            .collect::<Vec<_>>();
        assert!(paths.contains(&"ui/forms/nested/shop.JSON"));
        assert!(paths.contains(&"ui/extra/experimental_screen.json"));
        assert!(!paths.iter().any(|path| path.contains("not-active")));
        assert_eq!(result["gameStateConfirmed"], false);
        assert_eq!(result["stackPriorityVerified"], false);
        let addon = screens
            .iter()
            .find(|row| row["relativePath"] == "ui/forms/nested/shop.JSON")
            .unwrap();
        assert_eq!(addon["sources"][0]["confidence"], "registered_pack_file");
    }

    fn write_pack(root: &Path, uuid: &str, version: Value, with_ui: bool) {
        fs::create_dir_all(root).unwrap();
        fs::write(root.join("manifest.json"), json!({
            "format_version": 2, "header": {"uuid": uuid, "name": "Pack fixture", "version": version},
            "modules": [{"type": "resources"}]
        }).to_string()).unwrap();
        if with_ui {
            write_ui(root);
        }
    }

    fn rows(world: &Path, entries: &[Value]) {
        fs::write(
            world.join("world_resource_packs.json"),
            json!(entries).to_string(),
        )
        .unwrap();
    }

    #[test]
    fn captured_form_requires_the_exact_pack_version_and_declared_root() {
        let (_temp, _world, shared, _vanilla) = fixture();
        let catalog = shared.join("development_resource_packs");
        let old = catalog.join("Old");
        let current = catalog.join("Current");
        write_pack(&old, FIRST, json!([1, 0, 0]), true);
        write_pack(&current, FIRST, json!([1, 2, 0]), true);
        fs::write(
            current.join(TARGET),
            r#"{"namespace":"fixture","form@base.form":{}}"#,
        )
        .unwrap();
        let catalogs = [catalog.clone()];
        let mut link =
            json!({"resourcePackId":FIRST,"version":[1,2,0],"file":TARGET,"root":"form"});
        let result = resolve_form_capture(&link, &catalogs).unwrap();
        assert_eq!(
            result["path"],
            path_string(&canonical(current.join(TARGET)).unwrap())
        );
        assert_eq!(result["namespace"], "fixture");
        assert_eq!(result["root"], "form");
        link["version"] = json!([9, 0, 0]);
        assert!(resolve_form_capture(&link, &catalogs).unwrap().is_null());
        link["version"] = json!([1, 2, 0]);
        link["root"] = json!("missing");
        assert!(resolve_form_capture(&link, &catalogs).is_err());
        link["file"] = json!("ui/../manifest.json");
        assert!(resolve_form_capture(&link, &catalogs).is_err());
        link["file"] = json!(TARGET);
        link["root"] = json!("form");
        write_pack(&catalog.join("Duplicate"), FIRST, json!([1, 2, 0]), true);
        assert!(resolve_form_capture(&link, &catalogs).is_err());
    }

    #[test]
    fn resolves_only_the_worlds_exact_pack_version_across_personal_and_shared_paths() {
        let (_temp, world, shared, vanilla) = fixture();
        let old = world.join("resource_packs/Old");
        let selected = shared.join("development_resource_packs/Current");
        let inactive = shared.join("resource_packs/Inactive");
        write_pack(&old, FIRST, json!([1, 0, 0]), true);
        write_pack(&selected, &FIRST.to_uppercase(), json!("1.0.1"), true);
        write_pack(&inactive, SECOND, json!([1, 0, 1]), true);
        rows(&world, &[json!({"pack_id":FIRST,"version":[1,0,1]})]);
        let result = resolve(&world, TARGET, &[], Some(&vanilla)).unwrap();
        assert_eq!(result["status"], "unique_world_candidate");
        assert_eq!(result["gameStateConfirmed"], false);
        assert_eq!(result["candidates"].as_array().unwrap().len(), 2);
        assert_eq!(
            result["candidates"][0]["packRoot"],
            path_string(&canonical(&selected).unwrap())
        );
        assert_eq!(result["candidates"][0]["stackIndex"], 0);
        assert_eq!(result["candidates"][1]["source"], "vanilla");
    }

    #[test]
    fn keeps_recorded_order_and_reports_duplicate_copies_without_picking_a_winner() {
        let (_temp, world, shared, _) = fixture();
        for (name, id) in [("z", FIRST), ("a", SECOND), ("duplicate", FIRST)] {
            write_pack(
                &shared.join("resource_packs").join(name),
                id,
                json!([1, 0, 0]),
                true,
            );
        }
        rows(
            &world,
            &[
                json!({"pack_id":SECOND,"version":[1,0,0]}),
                json!({"pack_id":FIRST,"version":[1,0,0]}),
                json!({"pack_id":FIRST,"version":[1,0,0]}),
            ],
        );
        let result = resolve(&world, TARGET, &[], None).unwrap();
        assert_eq!(result["status"], "ambiguous_world_candidates");
        let candidates = result["candidates"].as_array().unwrap();
        assert_eq!(
            candidates
                .iter()
                .map(|pack| pack["stackIndex"].as_u64().unwrap())
                .collect::<Vec<_>>(),
            [0, 1, 1]
        );
        let issues = result["issues"].as_array().unwrap();
        assert!(issues
            .iter()
            .any(|issue| issue["kind"] == "duplicate_registration"));
        assert!(issues
            .iter()
            .any(|issue| issue["kind"] == "multiple_installed_copies"));
    }

    #[test]
    fn distinguishes_true_vanilla_fallback_from_missing_pack_versions() {
        let (_temp, world, shared, vanilla) = fixture();
        let root = shared.join("resource_packs/ResourcePack");
        write_pack(&root, FIRST, json!([1, 0, 0]), false);
        rows(&world, &[json!({"pack_id":FIRST,"version":[1,0,0]})]);
        let fallback = resolve(&world, TARGET, &[], Some(&vanilla)).unwrap();
        assert_eq!(fallback["status"], "vanilla_fallback");
        assert_eq!(fallback["candidates"][0]["confidence"], "library_file");
        assert_eq!(
            resolve(&world, TARGET, &[], None).unwrap()["status"],
            "unavailable"
        );
        rows(&world, &[json!({"pack_id":FIRST,"version":[2,0,0]})]);
        let incomplete = resolve(&world, TARGET, &[], Some(&vanilla)).unwrap();
        assert_eq!(incomplete["status"], "incomplete_world_stack");
        assert_eq!(incomplete["issues"][0]["kind"], "pack_version_unavailable");
        assert_eq!(incomplete["candidates"][0]["source"], "vanilla");
    }

    #[test]
    fn accepts_an_explicit_pack_location_only_if_registered_and_deduplicates_it() {
        let (temp, world, _, _) = fixture();
        let extra = temp.path().join("SelectedPack");
        write_pack(&extra, FIRST, json!([1, 0, 0]), true);
        rows(&world, &[json!({"pack_id":FIRST,"version":[1,0,0]})]);
        let result = resolve(&world, TARGET, &[extra.clone(), extra], None).unwrap();
        assert_eq!(result["status"], "unique_world_candidate");
        assert_eq!(result["candidates"].as_array().unwrap().len(), 1);
    }

    #[test]
    fn rejects_out_of_pack_paths_and_reports_invalid_world_metadata() {
        let (_temp, world, _, vanilla) = fixture();
        for path in [
            "../private.json",
            "ui/../../private.json",
            "ui/a/./inventory.json",
            "ui/a.json:secret",
            "ui/CON.json",
            "ui/\\x.json",
            "textures/t.json",
            "/ui/file.json",
        ] {
            assert!(
                resolve(&world, path, &[], Some(&vanilla)).is_err(),
                "accepted {path}"
            );
        }
        fs::write(world.join("world_resource_packs.json"), "{}").unwrap();
        assert!(resolve(&world, TARGET, &[], Some(&vanilla)).is_err());
    }
}
