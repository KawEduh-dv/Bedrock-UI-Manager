use crate::{mobile_documents::MobileDocuments, storage::Result, vanilla::VanillaJobs};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

type Documents = Arc<Mutex<MobileDocuments>>;

#[tauri::command]
async fn studio(
    documents: tauri::State<'_, Documents>,
    vanilla: tauri::State<'_, VanillaJobs>,
    palette: tauri::State<'_, tauri::plugin::PluginHandle<tauri::Wry>>,
    name: String,
    args: Vec<Value>,
) -> Result<Value> {
    let arg = args.first().unwrap_or(&Value::Null);
    if name == "exportTexturePalette" {
        let (format, bytes) = crate::storage::palette_export(arg)?;
        let saved: Value = palette
            .run_mobile_plugin_async(
                "exportPalette",
                json!({ "format": format, "data": STANDARD.encode(bytes) }),
            )
            .await
            .map_err(|error| error.to_string())?;
        return Ok(json!(saved["saved"].as_bool().unwrap_or(false)));
    }
    if name == "vanillaLibrary" && arg["action"] != "activate" {
        if !matches!(
            arg["action"].as_str(),
            Some(
                "list"
                    | "status"
                    | "cancel"
                    | "active-metadata"
                    | "retire-replaced"
                    | "releases"
                    | "recommended"
                    | "check-updates"
                    | "install-official"
            )
        ) {
            return Err("Ação indisponível na biblioteca vanilla para Android.".into());
        }
        return vanilla.request(arg.clone()).await;
    }
    let vanilla = vanilla.inner().clone();
    let documents = documents.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut docs = documents.lock().map_err(|_| "Editor indisponível.")?;
        if name == "vanillaLibrary" {
            let id = args
                .first()
                .and_then(|value| value["id"].as_str())
                .ok_or("Biblioteca inválida.")?;
            let metadata = vanilla.metadata(id)?;
            return docs.activate_vanilla(&metadata);
        }
        docs.dispatch(&name, &args)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::mobile_entry_point]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri::plugin::Builder::<tauri::Wry, ()>::new("palette-export")
                .setup(|app, api| {
                    app.manage(api.register_android_plugin(
                        &app.config().identifier,
                        "PaletteExportPlugin",
                    )?);
                    Ok(())
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![studio])
        .setup(|app| {
            let data = app.path().app_data_dir()?;
            let documents = MobileDocuments::new(data.clone()).map_err(std::io::Error::other)?;
            app.manage(VanillaJobs::new(&data));
            app.manage(Arc::new(Mutex::new(documents)));
            let bridge = [
                include_str!("../editor-gesture.js"),
                include_str!("../ingame-drag.js"),
                include_str!("../editor-structure.js"),
                include_str!("../code-structure.js"),
                include_str!("../settings-navigation.js"),
                include_str!("../color-palette.js"),
                include_str!("../texture-document-workflow.js"),
                include_str!("../bridge.js"),
            ]
            .join("\n")
            .replace("__COMMANDS__", include_str!("../commands.json"))
            .replace("__TEST_MODE__", "false");
            let bridge = "window.__studioPlatform = 'android';\n".to_owned() + &bridge;
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Bedrock UI Manager")
                .initialization_script(&bridge)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Não foi possível iniciar o editor Android.");
}
