use super::*;

#[tokio::test]
async fn zip_prefers_pack_ui_over_more_nineslice_metadata_files() {
    let dir = tempfile::tempdir().unwrap();
    let zip_path = dir.path().join("official-layout.zip");
    let mut archive = zip::ZipWriter::new(fs::File::create(&zip_path).unwrap());
    let options = zip::write::SimpleFileOptions::default();
    for (name, text) in [
        (
            "samples/resource_pack/ui/start_screen.json",
            r#"{"namespace":"start","start_screen":{"type":"screen"}}"#,
        ),
        (
            "samples/resource_pack/ui/_ui_defs.json",
            r#"{"ui_defs":["ui/start_screen.json"]}"#,
        ),
        (
            "samples/resource_pack/textures/ui/a.json",
            r#"{"nineslice_size":4}"#,
        ),
        (
            "samples/resource_pack/textures/ui/b.json",
            r#"{"nineslice_size":2}"#,
        ),
        (
            "samples/resource_pack/textures/ui/c.json",
            r#"{"nineslice_size":1}"#,
        ),
        (
            "samples/resource_pack/textures/ui/custom.json",
            r#"{"namespace":"texture_metadata","nineslice_size":1}"#,
        ),
        ("samples/resource_pack/textures/ui/a.png", "image fixture"),
    ] {
        archive.start_file(name, options).unwrap();
        archive.write_all(text.as_bytes()).unwrap();
    }
    archive.finish().unwrap();
    let jobs = VanillaJobs::new(&dir.path().join("data"));
    jobs.start(json!({"action":"import","kind":"zip","source":path_string(&zip_path)}))
        .unwrap();
    let done = terminal(&jobs).await;
    assert_eq!(done["phase"], "completed", "{done}");
    let metadata = jobs.metadata(done["id"].as_str().unwrap()).unwrap();
    let installed = PathBuf::from(metadata["root"].as_str().unwrap());
    assert!(
        installed.join("ui/start_screen.json").is_file(),
        "resource-pack layouts must be preserved"
    );
    assert!(
        installed.join("textures/ui/a.json").is_file(),
        "nine-slice metadata must stay under textures"
    );
    assert!(installed.join("textures/ui/a.png").is_file());
    assert!(
        !installed.join("ui/a.json").exists(),
        "texture metadata must not masquerade as a screen"
    );
    assert_eq!(metadata["ui"], 2);
    assert_eq!(metadata["uiTextures"], 1);
}

#[tokio::test]
async fn texture_metadata_only_zip_is_not_a_json_ui_library() {
    let dir = tempfile::tempdir().unwrap();
    let zip_path = dir.path().join("textures-only.zip");
    let mut archive = zip::ZipWriter::new(fs::File::create(&zip_path).unwrap());
    archive
        .start_file(
            "pack/textures/ui/button.json",
            zip::write::SimpleFileOptions::default(),
        )
        .unwrap();
    archive
        .write_all(br#"{"nineslice_size":4,"base_size":[16,16]}"#)
        .unwrap();
    archive.finish().unwrap();
    let jobs = VanillaJobs::new(&dir.path().join("data"));
    jobs.start(json!({"action":"import","kind":"zip","source":path_string(&zip_path)}))
        .unwrap();
    let done = terminal(&jobs).await;
    assert_eq!(done["phase"], "failed");
    assert!(
        jobs.libraries().unwrap().is_empty(),
        "never register image metadata as screen layouts"
    );
}

#[tokio::test]
async fn ui_named_wrapper_does_not_hide_a_nested_resource_pack_without_textures() {
    let dir = tempfile::tempdir().unwrap();
    let zip_path = dir.path().join("wrapped-text-only.zip");
    let mut archive = zip::ZipWriter::new(fs::File::create(&zip_path).unwrap());
    archive
        .start_file(
            "archive/ui/resource_pack/ui/main.jsonc",
            zip::write::SimpleFileOptions::default(),
        )
        .unwrap();
    archive
        .write_all(b"\xef\xbb\xbf{ // comment\nnamespace: 'fixture', main: {type: 'panel'}, }")
        .unwrap();
    archive.finish().unwrap();
    let jobs = VanillaJobs::new(&dir.path().join("data"));
    jobs.start(json!({"action":"import","kind":"zip","source":path_string(&zip_path)}))
        .unwrap();
    let done = terminal(&jobs).await;
    assert_eq!(done["phase"], "completed", "{done}");
    let metadata = jobs.metadata(done["id"].as_str().unwrap()).unwrap();
    let installed = PathBuf::from(metadata["root"].as_str().unwrap());
    assert!(installed.join("ui/main.jsonc").is_file());
    assert!(!installed.join("ui/resource_pack").exists());
}

fn source(dir: &Path) -> PathBuf {
    let root = dir.join("source");
    fs::create_dir_all(root.join("ui")).unwrap();
    fs::create_dir_all(root.join("textures")).unwrap();
    fs::write(
        root.join("ui/main.json"),
        "{\"namespace\":\"vanilla\",\"main\":{\"type\":\"panel\"}}",
    )
    .unwrap();
    fs::write(root.join("textures/a.png"), [1, 2, 3]).unwrap();
    root
}

#[tokio::test]
async fn external_destination_preserves_registry_and_existing_libraries() {
    let dir = tempfile::tempdir().unwrap();
    let data = dir.path().join("data");
    let external = dir.path().join("another-drive");
    fs::create_dir(&external).unwrap();
    fs::write(external.join("keep.txt"), "user file").unwrap();
    let input = source(dir.path());
    let jobs = VanillaJobs::new(&data);
    let request = json!({"action":"import","kind":"folder","source":path_string(&input)});
    jobs.start(request.clone()).unwrap();
    let default = terminal(&jobs).await;
    assert_eq!(default["phase"], "completed");
    jobs.set_destination(Some(&external)).unwrap();
    let jobs = VanillaJobs::new(&data);
    jobs.start(request).unwrap();
    let custom = terminal(&jobs).await;
    assert_eq!(custom["phase"], "completed", "{custom}");
    let id = custom["id"].as_str().unwrap();
    let expected = canonical(&external.join(CUSTOM_LIBRARY_FOLDER)).unwrap();
    assert!(expected.join(id).join("ui/main.json").is_file());
    assert_eq!(jobs.libraries().unwrap().len(), 2);
    jobs.set_destination(None).unwrap();
    assert_eq!(jobs.destination().unwrap(), data.join("vanilla"));
    assert!(jobs.metadata(id).is_ok());
    assert_eq!(jobs.remove_library(id).unwrap(), true);
    assert!(!expected.join(id).exists());
    assert!(external.join("keep.txt").is_file());
    assert!(jobs.metadata(default["id"].as_str().unwrap()).is_ok());
}

#[test]
fn retire_keeps_other_channels_and_the_current_installation() {
    let dir = tempfile::tempdir().unwrap();
    let data = dir.path().join("data");
    let jobs = VanillaJobs::new(&data);
    let rows = [
        ("old", "v1.20.0", false),
        ("active", "v1.21.0", false),
        ("preview", "v1.20.0-preview", true),
    ];
    let libraries: Vec<_> = rows
        .into_iter()
        .map(|(id, tag, prerelease)| {
            let root = jobs.root.join(id);
            fs::create_dir_all(root.join("ui")).unwrap();
            json!({"id":id,"root":path_string(&root),"official":{"tag":tag,"prerelease":prerelease}})
        })
        .collect();
    fs::write(
        jobs.root.join("libraries.json"),
        json!(libraries).to_string(),
    )
    .unwrap();
    fs::write(
        data.join("resource-sources.json"),
        json!({"vanillaId":"active"}).to_string(),
    )
    .unwrap();
    assert_eq!(jobs.retire_replaced("preview").unwrap(), false);
    assert_eq!(jobs.retire_replaced("active").unwrap(), false);
    assert_eq!(jobs.retire_replaced("old").unwrap(), true);
    assert!(!jobs.root.join("old").exists());
    assert!(jobs.root.join("active").is_dir());
    assert!(jobs.root.join("preview").is_dir());
}
async fn terminal(jobs: &VanillaJobs) -> Value {
    tokio::time::timeout(Duration::from_secs(10), async {
        loop {
            let status = jobs.status().unwrap();
            if ["completed", "failed", "cancelled"]
                .contains(&status["phase"].as_str().unwrap_or_default())
            {
                return status;
            }
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
    })
    .await
    .unwrap()
}
#[tokio::test]
async fn completion_includes_id_for_renderer_auto_activation() {
    let dir = tempfile::tempdir().unwrap();
    let input = source(dir.path());
    fs::create_dir_all(input.join("textures/ui")).unwrap();
    fs::write(input.join("textures/ui/button.png"), [4, 5, 6]).unwrap();
    fs::write(input.join("library-index.json"), b"not a pack asset").unwrap();
    let jobs = VanillaJobs::new(&dir.path().join("data"));
    let start = jobs
        .start(json!({"action":"import","kind":"folder","source":path_string(&input)}))
        .unwrap();
    let done = terminal(&jobs).await;
    assert_eq!(done["phase"], "completed");
    assert_eq!(done["id"], start["id"]);
    let metadata = jobs.metadata(done["id"].as_str().unwrap()).unwrap();
    assert_eq!(done["metadata"]["metadataVersion"], STATS_VERSION);
    assert_eq!(metadata["count"], 3);
    assert_eq!(metadata["ui"], 1);
    assert_eq!(metadata["textures"], 2);
    assert_eq!(metadata["uiTextures"], 1);
    assert_eq!(
        metadata["bytes"],
        fs::metadata(input.join("ui/main.json")).unwrap().len() + 6
    );
    assert!(Path::new(metadata["root"].as_str().unwrap())
        .join("library-index.json")
        .is_file());
}
#[test]
fn legacy_library_metadata_is_rebuilt_and_backed_up() {
    let dir = tempfile::tempdir().unwrap();
    let data = dir.path().join("data");
    let root = data.join("vanilla/legacy/resource_pack");
    fs::create_dir_all(root.join("ui")).unwrap();
    fs::create_dir_all(root.join("textures/ui")).unwrap();
    fs::create_dir_all(root.join("textures/items")).unwrap();
    fs::write(root.join("ui/main.json"), b"{}").unwrap();
    fs::write(root.join("textures/ui/button.png"), [1, 2, 3, 4]).unwrap();
    fs::write(root.join("textures/items/item.png"), [5, 6, 7]).unwrap();
    fs::write(root.join("library-index.json"), b"not a pack asset").unwrap();
    let index = data.join("vanilla/libraries.json");
    fs::write(
        &index,
        serde_json::to_vec(&vec![json!({"id":"legacy","root":path_string(&root),"label":"Antiga","metadataVersion":2,"count":0})]).unwrap(),
    )
    .unwrap();

    let jobs = VanillaJobs::new(&data);
    let libraries = jobs.repaired_libraries().unwrap();
    assert_eq!(libraries[0]["ui"], 1);
    assert_eq!(libraries[0]["textures"], 2);
    assert_eq!(libraries[0]["uiTextures"], 1);
    assert_eq!(libraries[0]["bytes"], 9);
    assert_eq!(libraries[0]["count"], 3);
    assert_eq!(libraries[0]["metadataVersion"], STATS_VERSION);
    assert!(data.join("vanilla/libraries.json.bak").is_file());
}

#[test]
fn stats_repair_preserves_a_library_added_after_scan_started() {
    let dir = tempfile::tempdir().unwrap();
    let data = dir.path();
    let cache = data.join("vanilla");
    fs::create_dir(&cache).unwrap();
    let old = json!({"id":"legacy","root":"legacy"});
    let added = json!({"id":"new","root":"new"});
    let index = cache.join("libraries.json");
    fs::write(
        &index,
        serde_json::to_vec(&vec![old.clone(), added.clone()]).unwrap(),
    )
    .unwrap();
    let jobs = VanillaJobs::new(data);
    let summary = json!({"metadataVersion":STATS_VERSION,"count":2,"bytes":9,"ui":1,"textures":1,"uiTextures":1});
    let repaired = jobs
        .persist_library_repairs(vec![(&old, Ok(summary))])
        .unwrap();
    assert_eq!(repaired[0]["uiTextures"], 1);
    assert_eq!(repaired[1], added);
    assert_eq!(jobs.libraries().unwrap(), repaired);
}

#[test]
fn public_release_catalog_handles_numeric_channels_and_duplicate_tags() {
    let feed = r#"<link href="https://github.com/Mojang/bedrock-samples/releases/tag/v1.27.0.20-preview"/>
        <id>https://github.com/Mojang/bedrock-samples/releases/tag/v1.27.0.20-preview</id>
        <link href="https://github.com/Mojang/bedrock-samples/releases/tag/v1.26.60.5"/>
        <link href="https://github.com/Mojang/bedrock-samples/releases/tag/v1.27.1/path"/>
        <link href="https://github.com/Mojang/bedrock-samples/releases/tag/invalid"/>"#;
    let rows = fallback_releases(feed, Some("1.26.60.5"));
    assert_eq!(rows.len(), 2);
    assert_eq!(rows[0]["tag"], "v1.26.60.5");
    assert_eq!(rows[0]["prerelease"], false);
    assert_eq!(rows[1]["prerelease"], true);
    assert_eq!(rows[1]["url"], "https://github.com/Mojang/bedrock-samples/releases/download/v1.27.0.20-preview/bedrock-samples-v1.27.0.20-preview-full.zip");
    assert!(rows[1]["digest"].is_null());
}

#[test]
fn auto_update_only_advances_a_stable_numeric_release() {
    let installed = |tag, prerelease| json!({"official":{"tag":tag,"prerelease":prerelease}});
    let latest = |tag, prerelease| json!({"tag":tag,"prerelease":prerelease});
    assert!(can_auto_update(
        &installed("v1.26.9", false),
        &latest("v1.26.10", false)
    ));
    assert!(!can_auto_update(
        &installed("v1.26.60.5", false),
        &latest("v1.26.60", false)
    ));
    assert!(!can_auto_update(
        &installed("v1.26.60", true),
        &latest("v1.26.61", false)
    ));
    assert!(!can_auto_update(
        &installed("v1.26.60", false),
        &latest("v1.26.61", true)
    ));
    assert!(!can_auto_update(
        &installed("main", false),
        &latest("v1.26.61", false)
    ));
    assert!(!can_auto_update(&Value::Null, &latest("v1.26.61", false)));
    assert!(can_auto_update(
        &installed("v1.26.70.9-preview", true),
        &latest("v1.26.70.10-preview", true)
    ));
    assert!(!can_auto_update(
        &installed("v1.26.70.10-preview", true),
        &latest("v1.26.70.9-preview", true)
    ));
}
#[tokio::test]
async fn immediate_cancel_does_not_publish_or_overwrite_next_job() {
    let dir = tempfile::tempdir().unwrap();
    let input = source(dir.path());
    let jobs = VanillaJobs::new(&dir.path().join("data"));
    let request = json!({"action":"import","kind":"folder","source":path_string(&input)});
    let first = jobs.start(request.clone()).unwrap();
    let now = Instant::now();
    assert_eq!(jobs.cancel().unwrap()["phase"], "cancelled");
    assert!(now.elapsed() < Duration::from_millis(200));
    let second = jobs.start(request).unwrap();
    assert_ne!(first["id"], second["id"]);
    let done = terminal(&jobs).await;
    assert_eq!(done["phase"], "completed");
    assert_eq!(done["id"], second["id"]);
    tokio::time::sleep(Duration::from_millis(50)).await;
    assert_eq!(jobs.status().unwrap()["id"], second["id"]);
    assert_eq!(jobs.libraries().unwrap().len(), 1);
}
#[tokio::test]
async fn failed_extraction_is_terminal_and_keeps_original_archive() {
    let dir = tempfile::tempdir().unwrap();
    let archive = dir.path().join("bad.zip");
    fs::write(&archive, b"not a zip").unwrap();
    let jobs = VanillaJobs::new(&dir.path().join("data"));
    jobs.start(json!({"action":"import","kind":"zip","source":path_string(&archive)}))
        .unwrap();
    let done = terminal(&jobs).await;
    assert_eq!(done["phase"], "failed");
    assert!(done["error"].is_string());
    assert!(jobs.libraries().unwrap().is_empty());
    assert_eq!(fs::read(archive).unwrap(), b"not a zip");
    assert!(jobs.inner.lock().unwrap().control.is_none());
}
#[tokio::test]
async fn legacy_download_can_be_reused_offline_with_completion_id() {
    let dir = tempfile::tempdir().unwrap();
    let input = source(dir.path());
    let data = dir.path().join("data");
    fs::create_dir_all(data.join("vanilla")).unwrap();
    let metadata = json!({"id":"legacy-download","root":path_string(&input),"label":"Antiga","official":{"tag":"v1.26.60.5"},"count":2});
    fs::write(
        data.join("vanilla/libraries.json"),
        serde_json::to_vec(&vec![metadata]).unwrap(),
    )
    .unwrap();
    let jobs = VanillaJobs::with_endpoint(&data, Some("http://127.0.0.1:1/releases".into()));
    let done = jobs
        .request(json!({"action":"install-official"}))
        .await
        .unwrap();
    assert_eq!(done["phase"], "completed");
    assert_eq!(done["id"], "legacy-download");
    assert_eq!(done["reused"], true);
    assert_eq!(jobs.libraries().unwrap().len(), 1);
}

#[tokio::test]
async fn deleting_cached_library_preserves_external_source_and_active_library() {
    let dir = tempfile::tempdir().unwrap();
    let input = source(dir.path());
    let data = dir.path().join("data");
    let jobs = VanillaJobs::new(&data);
    jobs.start(json!({"action":"import","kind":"folder","source":path_string(&input)}))
        .unwrap();
    let done = terminal(&jobs).await;
    let id = done["id"].as_str().unwrap();
    fs::write(
        data.join("resource-sources.json"),
        serde_json::to_vec(&json!({"vanillaId":id})).unwrap(),
    )
    .unwrap();
    assert!(jobs.remove_library(id).is_err());
    fs::write(data.join("resource-sources.json"), b"{}").unwrap();
    assert_eq!(jobs.remove_library(id).unwrap(), true);
    assert!(jobs.libraries().unwrap().is_empty());
    assert!(input.join("ui/main.json").exists());
}
