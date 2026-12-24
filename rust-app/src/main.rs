#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use bedrock_ui_manager_rust::{service::Service, storage::*};
use serde_json::{json, Value};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

struct State {
    service: Arc<Mutex<Service>>,
    vanilla: bedrock_ui_manager_rust::vanilla::VanillaJobs,
    crafting: bedrock_ui_manager_rust::crafting::desktop::CraftingJobs,
    data: std::path::PathBuf,
    dirty: AtomicBool,
    allow_close: AtomicBool,
}
#[tauri::command]
async fn studio(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, State>,
    name: String,
    args: Vec<Value>,
) -> Result<Value> {
    let arg = args.first().cloned().unwrap_or(Value::Null);
    #[cfg(target_os = "linux")]
    if name == "reportLinuxSmoke" && std::env::var_os("BUI_RUST_TEST").is_some() {
        let serialized = serde_json::to_vec(&arg).map_err(|error| error.to_string())?;
        if serialized.len() > 8192 {
            return Err("Relatório de teste excede 8 KiB.".into());
        }
        atomic_write(&state.data.join("linux-smoke.json"), &serialized, false)?;
        return Ok(Value::Null);
    }
    if name == "readMinecraftForms" {
        let log = tauri::async_runtime::spawn_blocking(bedrock_ui_manager_rust::form_capture::read)
            .await
            .map_err(|err| err.to_string())??;
        return Ok(json!(log));
    }
    if name == "minecraftWindowSizes" {
        #[cfg(windows)]
        {
            let windows = tauri::async_runtime::spawn_blocking(
                bedrock_ui_manager_rust::minecraft_window::sizes,
            )
            .await
            .map_err(|err| err.to_string())??;
            return Ok(json!(windows));
        }
        #[cfg(not(windows))]
        return Err("A leitura automática da janela está disponível no Windows.".into());
    }
    if name == "captureMinecraftWindow" {
        #[cfg(windows)]
        {
            let window_id = arg["windowId"]
                .as_str()
                .ok_or("Selecione uma janela do Minecraft.")?
                .to_owned();
            let image = tauri::async_runtime::spawn_blocking(move || {
                bedrock_ui_manager_rust::minecraft_window::capture(&window_id)
            })
            .await
            .map_err(|err| err.to_string())??;
            return Ok(json!({"dataUrl":image}));
        }
        #[cfg(not(windows))]
        return Err("A captura da janela está disponível no Windows.".into());
    }
    if name == "craftingStudio" {
        let roots = if arg["action"] == "project" {
            state
                .service
                .lock()
                .map_err(|_| "Estado indisponível.")?
                .crafting_sources()
        } else {
            vec![]
        };
        let assets = if ["import", "project", "reorder", "restore", "generatorItems"]
            .contains(&arg["action"].as_str().unwrap_or_default())
        {
            state
                .service
                .lock()
                .map_err(|_| "Estado indisponível.")?
                .crafting_assets()
        } else {
            vec![]
        };
        return state.crafting.request(arg, roots, assets).await;
    }
    if name == "vanillaLibrary" && arg["action"] != "activate" {
        return state.vanilla.request(arg).await;
    }
    if name == "maintenance" {
        match arg["action"].as_str().unwrap_or_default() {
            "previewReset" => return bedrock_ui_manager_rust::maintenance::preview(&state.data),
            "reset" => {
                if arg["confirmation"] != "REINICIAR" {
                    return Err("Confirme a restauração digitando REINICIAR.".into());
                }
                if state.dirty.load(Ordering::Relaxed) {
                    return Err(
                        "Salve ou feche as abas modificadas antes de restaurar o aplicativo."
                            .into(),
                    );
                }
                state.vanilla.cancel()?;
                bedrock_ui_manager_rust::maintenance::request(&state.data)?;
                state.allow_close.store(true, Ordering::Relaxed);
                let restart = app.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(150));
                    restart.restart();
                });
                return Ok(json!({"restarting":true}));
            }
            _ => return Err("Ação de manutenção inválida.".into()),
        }
    }
    match name.as_str() {
        "setDirty" => {
            state
                .dirty
                .store(arg.as_bool().unwrap_or(false), Ordering::Relaxed);
            return Ok(Value::Null);
        }
        "setEditorFocused" | "setLanguage" => return Ok(Value::Null),
        "fullScreen" => {
            window
                .set_fullscreen(arg.as_bool().unwrap_or(false))
                .map_err(|e| e.to_string())?;
            return Ok(arg);
        }
        "closeState" => {
            let dirty = arg["dirty"]
                .as_bool()
                .unwrap_or(state.dirty.load(Ordering::Relaxed));
            if !dirty {
                state.allow_close.store(true, Ordering::Relaxed);
                window.close().map_err(|e| e.to_string())?;
            } else {
                let win = window.clone();
                tauri::async_runtime::spawn_blocking(move || {
                    let choice = rfd::MessageDialog::new()
                        .set_title("Bedrock UI Manager Rust")
                        .set_description("Há alterações não salvas. Deseja salvar antes de sair?")
                        .set_buttons(rfd::MessageButtons::YesNoCancel)
                        .show();
                    if choice == rfd::MessageDialogResult::Yes {
                        let _ = win.eval("window.__studioEvent('save-close')");
                    }
                    if choice == rfd::MessageDialogResult::No {
                        let _ = win.eval("window.__studioEvent('discard-close')");
                    }
                });
            }
            return Ok(Value::Null);
        }
        "closeSaved" | "closeDiscarded" => {
            if name == "closeSaved" && state.dirty.load(Ordering::Relaxed) {
                return Ok(json!(false));
            }
            state.allow_close.store(true, Ordering::Relaxed);
            window.close().map_err(|e| e.to_string())?;
            return Ok(json!(true));
        }
        "clearRuntimeCache" => return Err("A limpeza seletiva do cache WebView2 ainda não foi migrada. Preferências e rascunhos foram preservados.".into()),
        _ => {}
    }
    let service = state.service.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        service
            .lock()
            .map_err(|_| "Estado interno indisponível.".to_owned())?
            .dispatch(&name, &args)
    })
    .await
    .map_err(|e| e.to_string())?;
    let _ = app;
    result
}
fn main() {
    let data = std::env::var_os("BUI_RUST_DATA")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| {
            dirs::data_dir()
                .unwrap_or_else(std::env::temp_dir)
                .join("bedrock-ui-manager-rust")
        });
    let reset =
        bedrock_ui_manager_rust::maintenance::apply_pending(&data).unwrap_or_else(|error| {
            rfd::MessageDialog::new()
                .set_title("Restauração não concluída")
                .set_description(&error)
                .show();
            std::process::exit(1)
        });
    let mut service = Service::new(data.clone()).unwrap_or_else(|e| {
        rfd::MessageDialog::new().set_description(&e).show();
        std::process::exit(1)
    });
    if reset.is_some() {
        service.clear_open_requests();
    }
    let vanilla = service.vanilla.clone();
    let service = Arc::new(Mutex::new(service));
    tauri::Builder::default()
        .manage(State {
            service: service.clone(),
            vanilla,
            crafting: bedrock_ui_manager_rust::crafting::desktop::CraftingJobs::new(data.clone()),
            data: data.clone(),
            dirty: AtomicBool::new(false),
            allow_close: AtomicBool::new(false),
        })
        .invoke_handler(tauri::generate_handler![studio])
        .setup(move |app| {
            let bridge = (include_str!("../editor-gesture.js").to_owned()
                + "\n"
                + include_str!("../ingame-drag.js")
                + "\n"
                + include_str!("../editor-structure.js")
                + "\n"
                + include_str!("../code-structure.js")
                + "\n"
                + include_str!("../texture-workflow.js")
                + include_str!("../texture-document-workflow.js")
                + include_str!("../settings-navigation.js")
                + include_str!("../color-palette.js")
                + "\n"
                + include_str!("../ore-ui-workspace.js")
                + "\n"
                + include_str!("../crafting-studio.js")
                + "\n"
                + include_str!("../recipe-generator.js")
                + "\n"
                + include_str!("../home-media.js")
                + "\n"
                + include_str!("../form-capture.js")
                + "\n"
                + include_str!("../bridge.js"))
            .replace("__COMMANDS__", include_str!("../commands.json"))
            .replace(
                "__TEST_MODE__",
                if std::env::var_os("BUI_RUST_TEST").is_some() {
                    "true"
                } else {
                    "false"
                },
            );
            let mut builder =
                WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                    .title(concat!(
                        "Bedrock UI Manager Rust ",
                        env!("CARGO_PKG_VERSION")
                    ))
                    .inner_size(1550.0, 980.0)
                    .min_inner_size(1050.0, 680.0)
                    .disable_drag_drop_handler()
                    .data_directory(bedrock_ui_manager_rust::maintenance::browser_profile(&data))
                    .initialization_script(&bridge);
            #[cfg(windows)]
            if std::env::var_os("BUI_RUST_TEST").is_some() {
                let port = std::env::var("BUI_RUST_TEST_PORT")
                    .ok()
                    .and_then(|value| value.parse::<u16>().ok())
                    .filter(|port| *port > 0)
                    .unwrap_or(9223);
                builder =
                    builder.additional_browser_args(&format!("--remote-debugging-port={port}"));
            }
            #[cfg(target_os = "linux")]
            if std::env::var_os("BUI_RUST_TEST").is_some() {
                builder = builder.initialization_script(include_str!("../linux-smoke.js"));
            }
            let window = builder.build()?;
            #[cfg(target_os = "linux")]
            if std::env::var_os("BUI_RUST_TEST").is_some() {
                use webkit2gtk::{SettingsExt, WebViewExt};
                window.with_webview(|webview| {
                    if let Some(settings) = webview.inner().settings() {
                        settings.set_enable_write_console_messages_to_stdout(true);
                    }
                })?;
            }
            let poll = service.clone();
            let win = window.clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(std::time::Duration::from_secs(2));
                let roots = match poll.try_lock() {
                    Ok(service) => service.watched_roots(),
                    Err(_) => continue,
                };
                if roots.is_empty() {
                    continue;
                }
                let snapshot = bedrock_ui_manager_rust::service::resource_snapshot(&roots);
                if let Ok(mut service) = poll.try_lock() {
                    if let Ok(changes) = service.apply_resource_snapshot(&roots, snapshot) {
                        if changes.as_array().is_some_and(|v| !v.is_empty()) {
                            let _ = win.eval(format!(
                                "window.__studioEvent('resources-changed',{changes})"
                            ));
                        }
                    }
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let state = window.state::<State>();
                if !state.allow_close.load(Ordering::Relaxed) {
                    api.prevent_close();
                    if let Some(webview) = window.app_handle().get_webview_window("main") {
                        let _ =
                            webview.eval("window.__studioEvent('close-request','native-close')");
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("Não foi possível iniciar o aplicativo.");
}
