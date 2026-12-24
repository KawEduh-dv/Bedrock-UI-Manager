//! Editing existing textures is separate from exporting derived copies.
use crate::storage::*;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde_json::{json, Value};
use std::{fs, io::Cursor, path::Path};

fn decode(bytes: &[u8], format: image::ImageFormat) -> Result<image::DynamicImage> {
    let reader = image::ImageReader::with_format(Cursor::new(bytes), format);
    let (w, h) = reader.into_dimensions().map_err(|e| e.to_string())?;
    if w == 0 || h == 0 || w > 4096 || h > 4096 || u64::from(w) * u64::from(h) > 1_048_576 {
        return Err("A textura excede o limite de edição de 1 milhão de pixels.".into());
    }
    image::load_from_memory_with_format(bytes, format).map_err(|e| e.to_string())
}

fn sidecar_bytes(file: &Path) -> Result<Option<Vec<u8>>> {
    match fs::metadata(file) {
        Ok(info) if info.len() > 512 * 1024 => Err("Metadados excedem 512 KiB.".into()),
        Ok(_) => io(fs::read(file)).map(Some),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

pub fn dispatch(store: &Store, request: &Value) -> Result<Value> {
    let file = store.authorized(Path::new(
        request["file"].as_str().ok_or("Arquivo ausente.")?,
    ))?;
    let format = match file
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "png" => image::ImageFormat::Png,
        "tga" => image::ImageFormat::Tga,
        _ => return Err("Edição direta disponível para PNG e TGA. Exporte uma cópia PNG.".into()),
    };
    let info = io(fs::metadata(&file))?;
    if info.len() > 24 * 1024 * 1024 {
        return Err("Imagem maior que 24 MiB.".into());
    }
    let original = io(fs::read(&file))?;
    let sidecar = file.with_extension("json");
    // A sidecar must stay inside the same authorized resource directory, including symlinks.
    if sidecar.exists() && canonical(&sidecar)?.parent() != file.parent() {
        return Err("Metadados apontam para fora da pasta da textura.".into());
    }
    let previous_metadata = sidecar_bytes(&sidecar)?;
    let metadata: Value = previous_metadata
        .as_ref()
        .map(|b| serde_json::from_slice(b).map_err(|e| e.to_string()))
        .transpose()?
        .unwrap_or(json!({}));
    if !metadata.is_object() {
        return Err("Metadados de textura devem ser um objeto JSON.".into());
    }
    let sha = hash(&original);
    let metadata_sha = previous_metadata.as_ref().map(|b| hash(b));
    let writable = !store.protected(&file) && !info.permissions().readonly();
    if request["action"] == "read" {
        let image = decode(&original, format)?;
        let mut png = Cursor::new(Vec::new());
        image
            .write_to(&mut png, image::ImageFormat::Png)
            .map_err(|e| e.to_string())?;
        return Ok(
            json!({"path":path_string(&file),"sha256":sha,"metadataSha256":metadata_sha,"metadata":metadata,"writable":writable,"png":format!("data:image/png;base64,{}",B64.encode(png.into_inner()))}),
        );
    }
    if request["action"] != "save" {
        return Err("Ação de textura inválida.".into());
    }
    if !writable {
        return Err(
            "Textura somente leitura. Use Salvar como em um Resource Pack editável.".into(),
        );
    }
    if request["expected"] != sha || request["expectedMetadata"] != json!(metadata_sha) {
        return Err("A textura ou seus metadados mudaram fora do editor. Seu rascunho foi preservado; reabra o arquivo ou use Salvar como.".into());
    }
    let encoded = request["png"]
        .as_str()
        .and_then(|s| s.strip_prefix("data:image/png;base64,"))
        .ok_or("PNG inválido.")?;
    if encoded.len() > 32 * 1024 * 1024 {
        return Err("PNG maior que 24 MiB.".into());
    }
    let image = decode(
        &B64.decode(encoded).map_err(|e| e.to_string())?,
        image::ImageFormat::Png,
    )?;
    let mut bytes = Cursor::new(Vec::new());
    image
        .write_to(&mut bytes, format)
        .map_err(|e| e.to_string())?;
    let bytes = bytes.into_inner();
    let proposed = &request["metadata"];
    if !proposed.is_object() || proposed.to_string().len() > 512 * 1024 {
        return Err("Metadados inválidos.".into());
    }
    let metadata_changed = proposed != &metadata;
    if metadata_changed && sidecar.exists() && io(fs::metadata(&sidecar))?.permissions().readonly()
    {
        return Err("Metadados somente leitura; imagem original preservada.".into());
    }
    // Stage/replace the metadata first. An image write failure restores it, and
    // atomic_write never truncates the original texture on a failed replacement.
    let next_metadata = serde_json::to_vec_pretty(proposed).map_err(|e| e.to_string())?;
    if metadata_changed {
        atomic_write(&sidecar, &next_metadata, false)?;
    }
    if let Err(error) = atomic_write(&file, &bytes, false) {
        if metadata_changed {
            let rollback = match &previous_metadata {
                Some(b) => atomic_write(&sidecar, b, false),
                None => io(fs::remove_file(&sidecar)),
            };
            if let Err(rollback_error) = rollback {
                return Err(format!(
                    "{error}. Falha ao restaurar metadados: {rollback_error}"
                ));
            }
        }
        return Err(error);
    }
    Ok(
        json!({"path":path_string(&file),"sha256":hash(&bytes),"metadataSha256":if metadata_changed{Some(hash(&next_metadata))}else{metadata_sha},"width":image.width(),"height":image.height()}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    fn png() -> Vec<u8> {
        let image = image::RgbaImage::from_pixel(3, 2, image::Rgba([12, 30, 210, 79]));
        let mut bytes = Cursor::new(Vec::new());
        image.write_to(&mut bytes, image::ImageFormat::Png).unwrap();
        bytes.into_inner()
    }
    #[test]
    fn png_and_tga_save_preserve_alpha_dimensions_metadata_and_path() {
        for ext in ["png", "tga"] {
            let temp = tempfile::tempdir().unwrap();
            let file = temp.path().join(format!("texture.{ext}"));
            let source = image::load_from_memory(&png()).unwrap();
            source.save(&file).unwrap();
            let sidecar = file.with_extension("json");
            let original_meta = b"{\"custom\":true, \"nineslice_size\":1}";
            fs::write(&sidecar, original_meta).unwrap();
            let mut store = Store::new(temp.path().join("data")).unwrap();
            store.allowed.insert(canonical(&file).unwrap());
            let read =
                dispatch(&store, &json!({"action":"read","file":path_string(&file)})).unwrap();
            let saved = dispatch(&store, &json!({"action":"save","file":path_string(&file),"png":format!("data:image/png;base64,{}",B64.encode(png())),"expected":read["sha256"],"expectedMetadata":read["metadataSha256"],"metadata":read["metadata"]})).unwrap();
            assert_eq!(saved["width"], 3);
            assert_eq!(saved["height"], 2);
            assert_eq!(
                image::open(&file).unwrap().to_rgba8().get_pixel(0, 0).0,
                [12, 30, 210, 79]
            );
            assert_eq!(fs::read(&sidecar).unwrap(), original_meta);
            assert_eq!(saved["path"], read["path"]);
        }
    }
    #[test]
    fn conflicts_protected_invalid_and_readonly_never_overwrite_original() {
        let temp = tempfile::tempdir().unwrap();
        let file = temp.path().join("texture.png");
        fs::write(&file, png()).unwrap();
        let mut store = Store::new(temp.path().join("data")).unwrap();
        assert!(dispatch(&store, &json!({"action":"read","file":path_string(&file)})).is_err());
        store.allowed.insert(canonical(&file).unwrap());
        let read = dispatch(&store, &json!({"action":"read","file":path_string(&file)})).unwrap();
        let mut request = json!({"action":"save","file":path_string(&file),"png":read["png"],"expected":read["sha256"],"expectedMetadata":read["metadataSha256"],"metadata":{}});
        store.readonly.insert(canonical(temp.path()).unwrap());
        assert!(dispatch(&store, &request).is_err());
        store.readonly.clear();
        request["expected"] = json!("stale");
        assert!(dispatch(&store, &request).is_err());
        request["expected"] = read["sha256"].clone();
        request["png"] = json!("data:image/png;base64,AAAA");
        assert!(dispatch(&store, &request).is_err());
        request["png"] = read["png"].clone();
        fs::write(file.with_extension("json"), b"{\"external\":true}").unwrap();
        assert!(dispatch(&store, &request).is_err());
        request["expectedMetadata"] = json!(hash(b"{\"external\":true}"));
        let original_permissions = fs::metadata(&file).unwrap().permissions();
        let mut perms = original_permissions.clone();
        perms.set_readonly(true);
        fs::set_permissions(&file, perms).unwrap();
        assert!(dispatch(&store, &request).is_err());
        assert_eq!(fs::read(&file).unwrap(), png());
        fs::set_permissions(&file, original_permissions).unwrap();
    }
}
