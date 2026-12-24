use bedrock_ui_manager_rust::{packs::*, storage::*};
use serde_json::json;
use std::{collections::BTreeMap, fs, io::Write};

#[test]
fn encoding_roundtrip_and_atomic_save_preserve_original_bytes() {
    let root = tempfile::tempdir().unwrap();
    let file = root.path().join("tela.jsonc");
    let original = "// comentário brasileiro\r\n{\"namespace\":\"ação_🐟\",}\r\n";
    for encoding in ["utf-8", "utf-8-bom", "utf-16le", "utf-16be"] {
        let bytes = encode(original, encoding);
        fs::write(&file, &bytes).unwrap();
        let read = decode(&fs::read(&file).unwrap());
        assert_eq!(read.text, original);
        assert!(read.lossless);
        assert_eq!(read.encoding, encoding);
        let changed = original.replace("ação_🐟", "nova_área");
        let result = atomic_save(&file, &changed, Some(original), false).unwrap();
        assert_ne!(result["conflict"], true);
        assert_eq!(fs::read(&file).unwrap(), encode(&changed, encoding));
        assert_eq!(
            bedrock_ui_manager_rust::backup::previous(&file, &encode(&changed, encoding))
                .unwrap()
                .last()
                .unwrap(),
            original
        );
    }
}
#[test]
fn external_change_is_reported_without_touching_either_version() {
    let root = tempfile::tempdir().unwrap();
    let file = root.path().join("tela.json");
    fs::write(&file, "externo").unwrap();
    let outcome = atomic_save(&file, "edição", Some("anterior"), false).unwrap();
    assert_eq!(outcome["conflict"], true);
    assert_eq!(fs::read_to_string(&file).unwrap(), "externo");
    assert!(!root.path().join("tela.json.bak").exists());
}
#[test]
fn malformed_encoding_cannot_be_silently_overwritten() {
    let root = tempfile::tempdir().unwrap();
    let file = root.path().join("inválido.json");
    let bad = vec![0xff, 0x80];
    fs::write(&file, &bad).unwrap();
    assert!(!decode(&bad).lossless);
    assert!(atomic_save(&file, "texto", None, false).is_err());
    assert_eq!(fs::read(file).unwrap(), bad);
}
#[test]
fn reject_traversal_absolute_paths_ads_and_windows_aliases() {
    let root = tempfile::tempdir().unwrap();
    for relative in [
        "../escape.json",
        "/outside.json",
        "C:/outside.json",
        "textures\\..\\secret",
        "ui/file.json:stream",
        "ui/file.json.",
        "ui/file.json ",
    ] {
        assert!(safe_join(root.path(), relative).is_err(), "{relative}");
    }
    assert!(safe_join(root.path(), "ui/pasta/ação.json").is_ok());
}
#[test]
fn new_pack_opens_exports_reimports_and_preserves_edits() {
    let temp = tempfile::tempdir().unwrap();
    let parent = canonical(temp.path()).unwrap();
    let root = create_pack(&parent, "Meu pack", "Teste", "minha_tela").unwrap();
    assert!(create_pack(&parent, "Meu pack", "Teste", "minha_tela").is_err());
    let mut store = Store::new(parent.join("data")).unwrap();
    let folder = store.folder(&root, "project", None).unwrap();
    assert_eq!(folder["files"].as_array().unwrap().len(), 3);
    let file = canonical(root.join("ui/minha_tela.json")).unwrap();
    let row = store.read(&file).unwrap();
    assert_eq!(row["name"], "minha_tela.json");
    let changed = row["text"].as_str().unwrap().replace("320", "480");
    let request = json!({"project":path_string(&root),"changes":[{"path":path_string(&file),"text":changed}]});
    let entries = export_entries(&store, &request).unwrap();
    let zip = zip_bytes(&entries).unwrap();
    let archive = parent.join("pack.mcpack");
    fs::write(&archive, zip).unwrap();
    let (_, roots, bp) = import_archive(&archive, &parent.join("imports")).unwrap();
    assert!(bp.is_empty());
    assert_eq!(roots.len(), 1);
    assert_eq!(
        fs::read_to_string(roots[0].join("ui/minha_tela.json")).unwrap(),
        changed
    );
    assert_eq!(
        fs::read_to_string(&file).unwrap(),
        row["text"].as_str().unwrap()
    );
    assert_eq!(
        fs::read(root.join("manifest.json")).unwrap(),
        fs::read(roots[0].join("manifest.json")).unwrap()
    );
}
#[test]
fn malicious_zip_does_not_escape_import_folder() {
    let temp = tempfile::tempdir().unwrap();
    let mut writer = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    writer
        .start_file("../escape.txt", zip::write::SimpleFileOptions::default())
        .unwrap();
    writer.write_all(b"bad").unwrap();
    let bytes = writer.finish().unwrap().into_inner();
    let target = temp.path().join("target");
    fs::create_dir(&target).unwrap();
    assert!(extract_zip(&bytes, &target).is_err());
    assert!(!temp.path().join("escape.txt").exists());
}
#[test]
fn zip_case_collisions_are_rejected() {
    let root = tempfile::tempdir().unwrap();
    let entries = BTreeMap::from([
        ("ui/A.json".to_owned(), b"a".to_vec()),
        ("ui/a.json".to_owned(), b"b".to_vec()),
    ]);
    assert!(extract_zip(&zip_bytes(&entries).unwrap(), root.path()).is_err());
}
#[test]
fn references_are_readonly_and_unselected_files_cannot_be_read() {
    let temp = tempfile::tempdir().unwrap();
    let root = canonical(temp.path()).unwrap();
    let project = create_pack(&root, "Reference", "", "main").unwrap();
    let mut store = Store::new(root.join("data")).unwrap();
    let file = canonical(project.join("ui/main.json")).unwrap();
    assert!(store.read(&file).is_err());
    store.folder(&project, "vanilla", None).unwrap();
    assert_eq!(store.read(&file).unwrap()["readOnly"], true);
    assert!(store
        .writable_root(&json!({"project":path_string(&project)}))
        .is_err());
}
#[test]
fn jsonc_accepts_comments_trailing_commas_and_bom() {
    let parsed =
        parse_json("\u{feff}// exemplo\n{\"namespace\":\"ui\",\"controls\":[/*x*/],}").unwrap();
    assert_eq!(parsed["namespace"], "ui");
}

#[test]
fn export_excludes_unrelated_files_and_registers_new_ui() {
    let temp = tempfile::tempdir().unwrap();
    let parent = canonical(temp.path()).unwrap();
    let root = create_pack(&parent, "Export", "", "main").unwrap();
    fs::write(root.join("personal.txt"), "documento fora do pack").unwrap();
    fs::write(
        root.join("ui/extra.json"),
        "{\"namespace\":\"extra\",\"main\":{\"type\":\"panel\"}}",
    )
    .unwrap();
    let mut store = Store::new(parent.join("data")).unwrap();
    store.folder(&root, "project", None).unwrap();
    let entries = export_entries(&store, &json!({"project":path_string(&root)})).unwrap();
    assert!(!entries.contains_key("personal.txt"));
    let catalog = parse_json(&decode(entries.get("ui/_ui_defs.json").unwrap()).text).unwrap();
    assert!(catalog["ui_defs"]
        .as_array()
        .unwrap()
        .contains(&json!("ui/extra.json")));
    let entries = export_entries(
        &store,
        &json!({"project":path_string(&root),"includeOutside":true}),
    )
    .unwrap();
    assert!(entries.contains_key("personal.txt"));
}
#[test]
fn exported_catalog_keeps_comments_encoding_and_custom_fields_through_zip_roundtrip() {
    let temp = tempfile::tempdir().unwrap();
    let parent = canonical(temp.path()).unwrap();
    let catalog = "// catálogo pessoal ☃\r\n{custom: {ui_defs: ['leave alone']},\r\n  ui_defs: [\r\n    'ui/main.json' // origem preservada\r\n  ], note: 'não reformatar',\r\n}\r\n";
    let expected = catalog.replace(
        "'ui/main.json' // origem preservada\r\n  ]",
        "'ui/main.json', // origem preservada\r\n    \"ui/extra.json\"\r\n  ]",
    );
    for encoding in ["utf-8", "utf-8-bom", "utf-16le", "utf-16be"] {
        let root = create_pack(&parent, encoding, "", "main").unwrap();
        let original = encode(catalog, encoding);
        fs::write(root.join("ui/_ui_defs.json"), &original).unwrap();
        fs::write(
            root.join("ui/extra.json"),
            "{namespace:'extra', main:{type:'panel'}}",
        )
        .unwrap();
        let mut store = Store::new(parent.join(format!("data-{encoding}"))).unwrap();
        store.folder(&root, "project", None).unwrap();
        let entries = export_entries(&store, &json!({"project":path_string(&root)})).unwrap();
        let exported = entries.get("ui/_ui_defs.json").unwrap();
        assert_eq!(exported, &encode(&expected, encoding));
        assert_eq!(fs::read(root.join("ui/_ui_defs.json")).unwrap(), original);
        let archive = parent.join(format!("{encoding}.mcpack"));
        fs::write(&archive, zip_bytes(&entries).unwrap()).unwrap();
        let (_, roots, _) =
            import_archive(&archive, &parent.join(format!("imports-{encoding}"))).unwrap();
        assert_eq!(
            fs::read(roots[0].join("ui/_ui_defs.json")).unwrap(),
            *exported
        );
    }
}
#[test]
fn export_refuses_invalid_ui_without_touching_project() {
    let temp = tempfile::tempdir().unwrap();
    let parent = canonical(temp.path()).unwrap();
    let root = create_pack(&parent, "Broken", "", "main").unwrap();
    fs::write(root.join("ui/main.json"), "{ invalid").unwrap();
    let mut store = Store::new(parent.join("data")).unwrap();
    store.folder(&root, "project", None).unwrap();
    assert!(export_entries(&store, &json!({"project":path_string(&root)})).is_err());
    assert_eq!(
        fs::read_to_string(root.join("ui/main.json")).unwrap(),
        "{ invalid"
    );
}

#[test]
fn imports_pack_exported_by_the_actual_distributed_backend() {
    let temp = tempfile::tempdir().unwrap();
    let archive = temp.path().join("legacy.mcpack");
    fs::write(&archive, include_bytes!("fixtures/distributed-0714.mcpack")).unwrap();
    let (_, roots, _) = import_archive(&archive, &temp.path().join("imports")).unwrap();
    assert_eq!(roots.len(), 1);
    let file = roots[0].join("ui/legacy.json");
    let bytes = fs::read(&file).unwrap();
    let decoded = decode(&bytes);
    assert_eq!(decoded.encoding, "utf-16le");
    assert!(decoded.text.contains("Olá, mundo 🐟"));
    assert_eq!(
        parse_json(&decoded.text).unwrap()["namespace"],
        "legado_ação"
    );
    let mut store = Store::new(temp.path().join("profile")).unwrap();
    store.folder(&roots[0], "archive", None).unwrap();
    let entries = export_entries(&store, &json!({"project":path_string(&roots[0])})).unwrap();
    assert_eq!(entries["ui/legacy.json"], bytes);
    assert!(decode(&entries["texts/pt_BR.lang"])
        .text
        .contains("Olá, mundo!"));
}
