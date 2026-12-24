//! Text workspace for web-based Ore UI sources. Game runtime code is not executed.
use crate::{
    service::{choose_folder, Service},
    storage::*,
};
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
const TEXT_EXTENSIONS: &[&str] = &[
    "html", "htm", "css", "scss", "js", "mjs", "cjs", "jsx", "ts", "tsx", "json", "jsonc", "map",
    "svg", "txt", "md", "lang",
];
fn text_file(file: &Path) -> bool {
    file.extension()
        .is_some_and(|e| TEXT_EXTENSIONS.contains(&e.to_string_lossy().to_lowercase().as_str()))
}
fn file_arg(a: &Value) -> Result<PathBuf> {
    a["file"]
        .as_str()
        .map(PathBuf::from)
        .ok_or("Selecione um arquivo Ore UI.".into())
}
fn authorized(service: &Service, file: &Path) -> Result<PathBuf> {
    let file = service.store.authorized(file)?;
    if !text_file(&file) || !service.ore_roots.iter().any(|root| file.starts_with(root)) {
        return Err("Arquivo fora da pasta Ore UI aberta.".into());
    }
    Ok(file)
}
pub fn dispatch(service: &mut Service, a: &Value) -> Result<Value> {
    match a["action"].as_str().unwrap_or_default() {
        "open" => {
            let root = if let Some(root) = a["root"].as_str() {
                let root = canonical(root)?;
                if !service.store.sources.contains_key(&root) && !service.ore_roots.contains(&root)
                {
                    return Err("Selecione a pasta pelo diálogo do aplicativo.".into());
                }
                root
            } else {
                let Some(root) =
                    choose_folder("Ore UI — abrir pasta de trabalho (HTML, CSS, JS, TS)")
                else {
                    return Ok(Value::Null);
                };
                canonical(root)?
            };
            let rows = scan(&root, true)?;
            let files = rows
                .into_iter()
                .filter(|r| r["path"].as_str().is_some_and(|p| text_file(Path::new(p))))
                .collect::<Vec<_>>();
            if files.len() > 10000 {
                return Err("A pasta contém mais de 10 mil arquivos de código.".into());
            }
            let installed = root
                .to_string_lossy()
                .to_ascii_lowercase()
                .replace('\\', "/")
                .contains("/windowsapps/");
            if installed {
                service.store.readonly.insert(root.clone());
            }
            for row in &files {
                service.store.allowed.insert(PathBuf::from(
                    row["path"].as_str().ok_or("Caminho inválido")?,
                ));
            }
            let source = json!({"root":path_string(&root),"id":path_string(&root),"role":"ore-ui","files":files,"readOnly":service.store.protected(&root),"label":root.file_name().unwrap_or_default().to_string_lossy()});
            service.ore_roots.insert(root);
            Ok(source)
        }
        "read" => {
            let file = authorized(service, &file_arg(a)?)?;
            let identity = service.store.inspect(&file)?;
            let bytes = encode(
                identity["text"].as_str().unwrap_or_default(),
                identity["encoding"].as_str().unwrap_or("utf-8"),
            );
            let history = crate::backup::previous(&file, &bytes);
            Ok(
                json!({"path":path_string(&file),"name":file.file_name().unwrap_or_default().to_string_lossy(),"text":identity["text"],"identity":identity,"readOnly":service.store.protected(&file)||identity["lossless"]==false,"undoHistory":history.as_ref().ok(),"historyWarning":history.as_ref().err()}),
            )
        }
        "save" => {
            let file = authorized(service, &file_arg(a)?)?;
            if service.store.protected(&file) {
                return Err(
                    "A pasta é somente leitura. Abra uma cópia de trabalho para editar.".into(),
                );
            }
            let text = a["text"].as_str().ok_or("Texto inválido")?;
            atomic_save(&file, text, a["expected"].as_str(), false)
        }
        "reveal" => {
            let file = authorized(service, &file_arg(a)?)?;
            opener::open(file.parent().ok_or("Pasta inválida")?).map_err(|e| e.to_string())?;
            Ok(json!(true))
        }
        _ => Err("Ação Ore UI inválida.".into()),
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    #[test]
    fn web_sources_save_with_history_conflicts_and_root_permissions() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("web");
        fs::create_dir_all(&root).unwrap();
        let file = root.join("screen.css");
        fs::write(&file, "a {color: red}").unwrap();
        let mut s = Service::new(temp.path().join("profile")).unwrap();
        s.store.folder(&root, "project", None).unwrap();
        dispatch(&mut s, &json!({"action":"open","root":path_string(&root)})).unwrap();
        let read = dispatch(&mut s, &json!({"action":"read","file":path_string(&file)})).unwrap();
        assert_eq!(read["text"], "a {color: red}");
        let saved=dispatch(&mut s,&json!({"action":"save","file":path_string(&file),"text":"a {color: #123456}","expected":read["text"]})).unwrap();
        assert_eq!(saved["text"], "a {color: #123456}");
        assert!(crate::backup::backup_path(&file).exists());
        fs::write(&file, "external").unwrap();
        let conflict=dispatch(&mut s,&json!({"action":"save","file":path_string(&file),"text":"lost","expected":saved["text"]})).unwrap();
        assert_eq!(conflict["conflict"], true);
        assert_eq!(fs::read_to_string(&file).unwrap(), "external");
        assert_eq!(
            s.store.sources[&canonical(&root).unwrap()]["role"],
            "project"
        );
        s.store.readonly.insert(canonical(&root).unwrap());
        assert!(dispatch(
            &mut s,
            &json!({"action":"save","file":path_string(&file),"text":"blocked"})
        )
        .is_err());
        assert!(dispatch(
            &mut s,
            &json!({"action":"read","file":path_string(&temp.path().join("outside.css"))})
        )
        .is_err());
    }
}
