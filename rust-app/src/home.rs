use crate::storage::*;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    fs,
    io::Cursor,
    path::{Path, PathBuf},
};
pub fn thumbnail(data: &str) -> Result<(Vec<u8>, &'static str)> {
    if data.len() > 2 * 1024 * 1024 {
        return Err("Thumbnail excede o limite.".into());
    }
    let (mime, payload) = data
        .split_once(";base64,")
        .ok_or("Thumbnail precisa de uma imagem base64.")?;
    let (format, extension) = match mime {
        "data:image/png" => (image::ImageFormat::Png, "png"),
        "data:image/webp" => (image::ImageFormat::WebP, "webp"),
        "data:image/jpeg" => (image::ImageFormat::Jpeg, "jpg"),
        _ => return Err("Formato de thumbnail não permitido.".into()),
    };
    let bytes = B64
        .decode(payload)
        .map_err(|_| "Base64 da thumbnail inválido.")?;
    if bytes.len() > 1024 * 1024 {
        return Err("Thumbnail maior que 1 MiB.".into());
    }
    if image::guess_format(&bytes).map_err(|e| e.to_string())? != format {
        return Err("O conteúdo da thumbnail não corresponde ao MIME declarado.".into());
    }
    let (w, h) = image::ImageReader::with_format(Cursor::new(&bytes), format)
        .into_dimensions()
        .map_err(|e| e.to_string())?;
    if w == 0 || h == 0 || w > 2048 || h > 2048 {
        return Err("Dimensões da thumbnail inválidas.".into());
    }
    Ok((bytes, extension))
}
fn data_image(file: &Path) -> Result<String> {
    if io(fs::metadata(file))?.len() > 1024 * 1024 {
        return Err("Imagem de apresentação maior que 1 MiB.".into());
    }
    let bytes = io(fs::read(file))?;
    let mime = match image::guess_format(&bytes).map_err(|e| e.to_string())? {
        image::ImageFormat::Png => "png",
        image::ImageFormat::WebP => "webp",
        image::ImageFormat::Jpeg => "jpeg",
        _ => return Err("Formato local não suportado.".into()),
    };
    let result = format!("data:image/{mime};base64,{}", B64.encode(&bytes));
    thumbnail(&result)?;
    Ok(result)
}
fn pack_metadata(file: &Path) -> Option<Value> {
    for root in file.ancestors().skip(1).take(8) {
        let manifest_path = safe_join(root, "manifest.json").ok()?;
        if !manifest_path.is_file() {
            continue;
        }
        let mut issues = vec![];
        if fs::metadata(&manifest_path).ok()?.len() > 2 * 1024 * 1024 {
            return Some(json!({"imageIssues":["Manifest maior que 2 MiB."]}));
        }
        let manifest = parse_json(&decode(&fs::read(&manifest_path).ok()?).text).ok()?;
        let name = manifest["header"]["name"].as_str().unwrap_or("Pack");
        let mut names = serde_json::Map::new();
        for lang in ["pt_BR", "en_US", "es_ES"] {
            if let Ok(p) = safe_join(root, &format!("texts/{lang}.lang")) {
                if fs::metadata(&p).is_ok_and(|m| m.len() <= 1024 * 1024) {
                    if let Ok(bytes) = fs::read(p) {
                        for line in decode(&bytes).text.lines() {
                            if let Some((key, value)) = line.split_once('=') {
                                if key.trim() == name {
                                    names.insert(
                                        lang.into(),
                                        json!(value.split("##").next().unwrap_or(value).trim()),
                                    );
                                    break;
                                }
                            }
                        }
                    }
                }
            }
        }
        let mut pack = json!({"root":path_string(root),"name":name,"names":names,"uuid":manifest["header"]["uuid"],"version":manifest["header"]["version"]});
        match safe_join(root, "pack_icon.png").and_then(|p| data_image(&p)) {
            Ok(icon) => pack["icon"] = json!(icon),
            Err(e) => issues.push(format!("Ícone do pack indisponível: {e}")),
        }
        pack["imageIssues"] = json!(issues);
        return Some(pack);
    }
    None
}
pub fn recent_entries(rows: &[Value], data: &Path) -> Vec<Value> {
    let mut packs: HashMap<PathBuf, Option<Value>> = HashMap::new();
    rows.iter()
        .take(40)
        .map(|source| {
            let mut row = if source.is_object() {
                source.clone()
            } else {
                json!({"path":source.as_str().unwrap_or_default()})
            };
            let file = PathBuf::from(row["path"].as_str().unwrap_or_default());
            let mut issues = vec![];
            row["exists"] = json!(file.is_file());
            if row["opened"].is_null() {
                row["opened"] = row["time"].clone();
            }
            let supplied = row["thumbnail"].as_str().filter(|v| !v.is_empty());
            let valid = supplied.is_some_and(|v| thumbnail(v).is_ok());
            if supplied.is_some() && !valid {
                issues
                    .push("Referência da thumbnail inválida ou formato não suportado.".to_owned());
                row.as_object_mut().map(|m| m.remove("thumbnail"));
            }
            if !valid {
                for ext in ["webp", "png", "jpg"] {
                    let p = data.join("thumbnails").join(format!(
                        "{}.{ext}",
                        hash(row["path"].as_str().unwrap_or_default().as_bytes())
                    ));
                    if p.exists() {
                        match data_image(&p) {
                            Ok(image) => {
                                row["thumbnail"] = json!(image);
                                break;
                            }
                            Err(e) => issues.push(e),
                        }
                    }
                }
            }
            if row["thumbnail"].as_str().is_none_or(str::is_empty) {
                issues.push("Ainda não há captura salva para este arquivo.".into());
            }
            if file.is_file() {
                let key = file.parent().unwrap_or(&file).to_path_buf();
                let pack = packs.entry(key).or_insert_with(|| pack_metadata(&file));
                if let Some(pack) = pack {
                    row["pack"] = pack.clone();
                }
            } else {
                issues.push("O arquivo do projeto não está disponível neste caminho.".into());
            }
            row["imageIssues"] = json!(issues);
            row
        })
        .collect()
}
