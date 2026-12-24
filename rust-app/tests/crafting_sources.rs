use bedrock_ui_manager_rust::{
    crafting::{
        sources::{fingerprint, linked_roots, reusable, SavedSources},
        Catalog,
    },
    storage::canonical,
};
use serde_json::{json, Value};
use std::{collections::HashMap, fs, path::Path, sync::atomic::AtomicBool};
fn write(root: &Path, name: &str, value: Value) {
    let p = root.join(name);
    fs::create_dir_all(p.parent().unwrap()).unwrap();
    fs::write(p, serde_json::to_vec(&value).unwrap()).unwrap();
}
fn fixture(base: &Path) -> (std::path::PathBuf, std::path::PathBuf) {
    let bp = base.join("development_behavior_packs/Behavior");
    let rp = base.join("development_resource_packs/Resources");
    let rp_id = "b7c681ac-0ac8-41c0-994b-81b6a11f52c4";
    write(
        &rp,
        "manifest.json",
        json!({"header":{"name":"pack.name","uuid":rp_id,"version":[1,0,0]},"modules":[{"type":"resources"}]}),
    );
    write(
        &bp,
        "manifest.json",
        json!({"header":{"name":"Behavior","uuid":"28c96ddc-cc85-4db8-a5ac-a1106055ceba","version":[1,0,0]},"modules":[{"type":"data"}],"dependencies":[{"uuid":rp_id,"version":[1,0,0]}]}),
    );
    write(
        &bp,
        "items/ingot.json",
        json!({"minecraft:item":{"description":{"identifier":"test:ingot"},"components":{"minecraft:icon":"ingot","minecraft:display_name":{"value":"item.test:ingot.name"}}}}),
    );
    write(
        &bp,
        "recipes/item.json",
        json!({"minecraft:recipe_shapeless":{"description":{"identifier":"test:recipe"},"tags":["crafting_table"],"ingredients":["test:ingot"],"result":"test:ingot"}}),
    );
    write(
        &rp,
        "textures/item_texture.json",
        json!({"texture_data":{"ingot":{"textures":"textures/items/ingot"}}}),
    );
    fs::create_dir_all(rp.join("textures/items")).unwrap();
    image::RgbaImage::from_pixel(4, 4, image::Rgba([30, 180, 70, 255]))
        .save(rp.join("textures/items/ingot.png"))
        .unwrap();
    fs::create_dir_all(rp.join("texts")).unwrap();
    fs::write(rp.join("texts/pt_BR.lang"),"pack.name=Addon traduzido\nitem.test:ingot.name=Lingote Traduzido\ntile.planks.oak.name=Tábuas de Carvalho\ntile.log.oak.name=Tora de Carvalho\ntile.fence.name=Cerca de Carvalho").unwrap();
    (canonical(bp).unwrap(), canonical(rp).unwrap())
}
#[test]
fn importing_behavior_root_finds_matching_resource_pack_and_translations() {
    let base = tempfile::tempdir().unwrap();
    let (bp, rp) = fixture(base.path());
    let roots = linked_roots(std::slice::from_ref(&bp));
    assert!(roots.contains(&rp));
    let mut catalog = Catalog::load(&roots, &AtomicBool::new(false), |_, _| {}).unwrap();
    assert_eq!(
        catalog.name("test:ingot", "pt_BR"),
        ("Lingote Traduzido".into(), true)
    );
    let view = catalog.view("test:recipe", "pt_BR", &json!({})).unwrap();
    assert!(view["resolved"][0]["icon"]["data"].is_string());
    assert_eq!(
        catalog.summary("pt_BR")["recipes"][0]["name"],
        "Lingote Traduzido"
    );
}
#[test]
fn known_legacy_block_keys_are_resolved_without_inventing_names() {
    let base = tempfile::tempdir().unwrap();
    let (bp, _) = fixture(base.path());
    let c = Catalog::load(&linked_roots(&[bp]), &AtomicBool::new(false), |_, _| {}).unwrap();
    assert_eq!(
        c.name("minecraft:oak_planks", "pt_BR"),
        ("Tábuas de Carvalho".into(), true)
    );
    assert_eq!(
        c.name("minecraft:oak_log", "pt_BR"),
        ("Tora de Carvalho".into(), true)
    );
    assert_eq!(
        c.name("minecraft:oak_fence", "pt_BR"),
        ("Cerca de Carvalho".into(), true)
    );
    assert_eq!(
        c.name("other:oak_log", "pt_BR"),
        ("other:oak_log".into(), false)
    );
}
#[test]
fn saved_sources_restore_managed_archives_and_reject_external_cache_reuse() {
    let base = tempfile::tempdir().unwrap();
    let data = base.path().join("profile");
    let cached = data.join("crafting-imports/source-test/packs");
    fs::create_dir_all(&cached).unwrap();
    let cached = canonical(cached).unwrap();
    let source = base.path().join("fixture.zip");
    fs::write(&source, b"archive bytes").unwrap();
    let key = fingerprint(&source, &AtomicBool::new(false)).unwrap();
    let saved = SavedSources {
        roots: vec![cached.clone()],
        archives: HashMap::from([(key.clone(), cached.clone())]),
    };
    saved.save(&data).unwrap();
    let restored = SavedSources::load(&data);
    assert_eq!(restored.roots, saved.roots);
    assert_eq!(restored.archives[&key], cached);
    saved.save(&data).unwrap();
    fs::write(data.join("crafting-sources.json"), b"broken").unwrap();
    assert_eq!(SavedSources::load(&data).roots, saved.roots);
    assert!(reusable(&cached, &data));
    assert!(!reusable(base.path(), &data));
    assert_eq!(fingerprint(&source, &AtomicBool::new(false)).unwrap(), key);
}
#[test]
fn missing_locale_falls_back_to_english_and_other_locales_remain_available() {
    let base = tempfile::tempdir().unwrap();
    let (bp, rp) = fixture(base.path());
    fs::write(
        rp.join("texts/en_US.lang"),
        "item.test:ingot.name=Translated Ingot",
    )
    .unwrap();
    fs::write(
        rp.join("texts/es_ES.lang"),
        "item.test:ingot.name=Lingote Traducido",
    )
    .unwrap();
    let c = Catalog::load(&linked_roots(&[bp]), &AtomicBool::new(false), |_, _| {}).unwrap();
    assert_eq!(
        c.name("test:ingot", "fr_FR"),
        ("Translated Ingot".into(), true)
    );
    assert_eq!(
        c.name("test:ingot", "pt_BR"),
        ("Lingote Traduzido".into(), true)
    );
    assert_eq!(
        c.name("test:ingot", "es_ES"),
        ("Lingote Traducido".into(), true)
    );
}
