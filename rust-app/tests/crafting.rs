use bedrock_ui_manager_rust::{
    crafting::{archive, layout, recipes, Catalog},
    storage::parse_json,
};
use serde_json::{json, Value};
use std::{
    fs,
    io::{Cursor, Write},
    path::Path,
    sync::atomic::AtomicBool,
};
fn document(kind: &str, body: Value) -> Value {
    let mut b = body;
    b["description"] = json!({"identifier":"test:recipe"});
    json!({"format_version":"1.20.10",format!("minecraft:recipe_{kind}"):b})
}
fn parse(kind: &str, body: Value) -> recipes::Recipe {
    recipes::parse(&document(kind, body), "fixture.json").unwrap()
}
fn write(root: &Path, name: &str, v: Value) {
    let p = root.join(name);
    fs::create_dir_all(p.parent().unwrap()).unwrap();
    fs::write(p, serde_json::to_vec(&v).unwrap()).unwrap();
}
fn pack(root: &Path, name: &str, kind: &str) {
    write(
        root,
        "manifest.json",
        json!({"format_version":2,"header":{"name":name,"uuid":name,"version":[1,0,0]},"modules":[{"type":kind,"uuid":format!("{name}-module"),"version":[1,0,0]}]}),
    );
}
fn fixture(root: &Path) {
    pack(root, "fixture", "data");
    write(
        root,
        "recipes/valid.json",
        document(
            "shaped",
            json!({"tags":["crafting_table"],"pattern":[" A"," A"],"key":{"A":{"item":"test:ingot"}},"result":{"item":"test:sword","count":2}}),
        ),
    );
    for id in ["ingot", "sword"] {
        write(
            root,
            &format!("items/{id}.json"),
            json!({"minecraft:item":{"description":{"identifier":format!("test:{id}")},"components":{"minecraft:icon":{"textures":{"default":id}},"minecraft:display_name":{"value":format!("item.test:{id}.name")},"minecraft:tags":{"tags":["test:metals"]}}}}),
        );
    }
    write(
        root,
        "textures/item_texture.json",
        json!({"texture_data":{"ingot":{"textures":"textures/items/ingot"},"sword":{"textures":"textures/items/sword"}}}),
    );
    fs::create_dir_all(root.join("textures/items")).unwrap();
    for id in ["ingot", "sword"] {
        image::RgbaImage::from_pixel(16, 16, image::Rgba([20, 60, 100, 255]))
            .save(root.join(format!("textures/items/{id}.png")))
            .unwrap();
    }
    fs::create_dir_all(root.join("texts")).unwrap();
    fs::write(
        root.join("texts/pt_BR.lang"),
        "item.test:ingot.name=Barra de teste\n",
    )
    .unwrap();
    fs::write(
        root.join("texts/en_US.lang"),
        "item.test:sword.name=Test Sword\n",
    )
    .unwrap();
}
#[test]
fn shaped_two_by_two_preserves_empty_cells_and_counts() {
    let r = parse(
        "shaped",
        json!({"pattern":[" A","B "],"key":{"A":{"item":"test:a","count":2},"B":{"tag":"test:metal"}},"result":{"item":"test:out","count":3}}),
    );
    assert_eq!(r.grid, [2, 2]);
    assert_eq!((r.inputs[0].column, r.inputs[0].row), (1, 0));
    assert_eq!((r.inputs[1].column, r.inputs[1].row), (0, 1));
    assert_eq!(r.inputs[0].ingredient.count, 2);
    assert_eq!(r.results[0].count, 3);
}
#[test]
fn shaped_three_by_three_and_legacy_data() {
    let r = parse(
        "shaped",
        json!({"pattern":["AAA"," B "," B "],"key":{"A":{"item":"minecraft:planks","data":4},"B":"minecraft:stick"},"result":"minecraft:pickaxe"}),
    );
    assert_eq!(r.inputs.len(), 5);
    assert_eq!(r.inputs[0].ingredient.data, Some(json!(4)));
    assert_eq!(r.grid, [3, 3]);
}
#[test]
fn invalid_patterns_and_unknown_keys_are_errors() {
    for p in [json!(["AAAA"]), json!(["A", "AA"]), json!(["Z"])] {
        assert!(recipes::parse(
            &document(
                "shaped",
                json!({"pattern":p,"key":{"A":"x:a"},"result":"x:b"})
            ),
            "bad"
        )
        .is_err());
    }
}
#[test]
fn shapeless_retains_each_input_without_claiming_fixed_positions() {
    let r = parse(
        "shapeless",
        json!({"ingredients":[{"item":"a:b","count":2},"a:c"],"result":"a:d"}),
    );
    assert!(r.shapeless);
    assert_eq!(r.inputs.len(), 2);
}
#[test]
fn furnace_keeps_all_station_tags_and_does_not_invent_fuel() {
    let r = parse(
        "furnace",
        json!({"tags":["furnace","smoker","campfire"],"input":{"item":"a:raw","count":4},"output":"a:cooked"}),
    );
    assert_eq!(r.tags.len(), 3);
    assert_eq!(r.inputs.len(), 1);
    assert_eq!(r.inputs[0].ingredient.count, 4);
    let l = layout::compose(&r);
    assert!(l["slots"]
        .as_array()
        .unwrap()
        .iter()
        .any(|s| s["role"] == "fuel_illustration" && s["index"].is_null()));
}
#[test]
fn smithing_transform_and_trim_keep_roles_without_fake_trim_result() {
    let r = parse(
        "smithing_transform",
        json!({"template":"a:template","base":"a:base","addition":"a:add","result":"a:out"}),
    );
    assert_eq!(
        r.inputs.iter().map(|i| i.role.as_str()).collect::<Vec<_>>(),
        ["template", "base", "addition"]
    );
    let t = parse(
        "smithing_trim",
        json!({"template":{"tag":"minecraft:trim_templates"},"base":{"tag":"minecraft:trimmable_armors"},"addition":{"tag":"minecraft:trim_materials"}}),
    );
    assert!(t.results.is_empty());
    assert!(!t.warnings.is_empty());
}
#[test]
fn brewing_mix_and_container_are_distinct_recipes() {
    for kind in ["brewing_mix", "brewing_container"] {
        let r = parse(
            kind,
            json!({"input":"minecraft:potion","reagent":"minecraft:gunpowder","output":"minecraft:splash_potion"}),
        );
        assert_eq!(r.kind, kind);
        assert_eq!(r.inputs[1].role, "reagent");
    }
}
#[test]
fn stonecutter_uses_one_input_layout() {
    let r = parse(
        "shapeless",
        json!({"tags":["stonecutter"],"ingredients":["minecraft:stone"],"result":{"item":"minecraft:stone_slab","count":2}}),
    );
    let l = layout::compose(&r);
    assert_eq!(l["slots"].as_array().unwrap().len(), 2);
}
#[test]
fn unknown_recipe_and_invalid_count_do_not_succeed() {
    assert!(recipes::parse(&document("imaginary", json!({})), "x").is_err());
    assert!(recipes::Ingredient::parse(&json!({"item":"a:b","count":0})).is_err());
    assert!(recipes::Ingredient::parse(&json!({"item":"a:b","tag":"a:tag"})).is_err());
}
#[test]
fn custom_items_localization_fallback_icons_and_broken_files() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    fs::write(d.path().join("recipes/broken.json"), "{ broken").unwrap();
    let mut c = Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    assert_eq!(c.recipes.len(), 1);
    assert_eq!(c.diagnostics.len(), 1);
    assert_eq!(c.name("test:ingot", "pt_BR").0, "Barra de teste");
    assert_eq!(c.name("test:sword", "pt_BR").0, "Test Sword");
    assert!(!c.name("test:missing", "pt_BR").1);
    let v = c.view("test:recipe", "pt_BR", &json!({})).unwrap();
    assert_eq!(v["resolved"][0]["icon"]["kind"], "item_2d");
    assert!(v["resolved"][0]["icon"]["data"]
        .as_str()
        .unwrap()
        .starts_with("data:image/png;base64,"));
}
#[test]
fn tag_does_not_silently_select_first_known_item() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    write(
        d.path(),
        "recipes/valid.json",
        document(
            "shapeless",
            json!({"ingredients":[{"tag":"test:metals"}],"result":"test:sword"}),
        ),
    );
    let mut c = Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    let v = c.view("test:recipe", "pt_BR", &json!({})).unwrap();
    assert_eq!(
        v["resolved"][0]["alternatives"].as_array().unwrap().len(),
        2
    );
    assert!(v["resolved"][0]["selected"].is_null());
    let v = c
        .view("test:recipe", "pt_BR", &json!({"0":{"item":"test:ingot"}}))
        .unwrap();
    assert_eq!(v["resolved"][0]["selected"], "test:ingot");
}
#[test]
fn higher_resource_pack_overrides_actual_texture_file() {
    let a = tempfile::tempdir().unwrap();
    fixture(a.path());
    let b = tempfile::tempdir().unwrap();
    pack(b.path(), "override", "resources");
    fs::create_dir_all(b.path().join("textures/items")).unwrap();
    image::RgbaImage::from_pixel(16, 16, image::Rgba([200, 10, 0, 255]))
        .save(b.path().join("textures/items/ingot.png"))
        .unwrap();
    let mut c = Catalog::load(
        &[a.path().into(), b.path().into()],
        &AtomicBool::new(false),
        |_, _| {},
    )
    .unwrap();
    let icon = c.icon("test:ingot", 0);
    assert!(icon["paths"][0]
        .as_str()
        .unwrap()
        .replace('\\', "/")
        .contains("textures/items/ingot.png"));
    assert!(
        Path::new(icon["paths"][0].as_str().unwrap()).starts_with(b.path().canonicalize().unwrap())
            || icon["paths"][0]
                .as_str()
                .unwrap()
                .contains(&b.path().file_name().unwrap().to_string_lossy().to_string())
    );
}
#[test]
fn custom_station_tags_are_associated_only_to_matching_recipes() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    write(
        d.path(),
        "blocks/table.json",
        json!({"minecraft:block":{"description":{"identifier":"test:table"},"components":{"minecraft:crafting_table":{"table_name":"Test Station","crafting_tags":["crafting_table"]}}}}),
    );
    let mut c = Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    assert_eq!(
        c.view("test:recipe", "pt_BR", &json!({})).unwrap()["customStations"][0]["id"],
        "test:table"
    );
}
#[test]
fn unavailable_assets_and_custom_geometry_are_explicit() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    write(
        d.path(),
        "blocks/complex.json",
        json!({"minecraft:block":{"description":{"identifier":"test:complex"},"components":{"minecraft:geometry":"geometry.custom","minecraft:material_instances":{"*":{"texture":"stone"}}}}}),
    );
    let mut c = Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    assert!(c.icon("test:complex", 0)["error"]
        .as_str()
        .unwrap()
        .contains("geometria"));
    assert!(c.icon("minecraft:missing", 0)["error"].is_string());
}
fn zip(entries: Vec<(&str, Vec<u8>)>) -> Vec<u8> {
    let mut z = zip::ZipWriter::new(Cursor::new(vec![]));
    for (name, bytes) in entries {
        z.start_file(name, zip::write::SimpleFileOptions::default())
            .unwrap();
        z.write_all(&bytes).unwrap();
    }
    z.finish().unwrap().into_inner()
}
#[test]
fn nested_mcaddon_and_mcpack_import_real_bytes() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    let entries = archive::files(d.path(), &AtomicBool::new(false)).unwrap();
    let owned = entries
        .iter()
        .map(|p| {
            (
                p.strip_prefix(d.path())
                    .unwrap()
                    .to_string_lossy()
                    .replace('\\', "/"),
                fs::read(p).unwrap(),
            )
        })
        .collect::<Vec<_>>();
    let pack = zip(owned.iter().map(|(n, b)| (n.as_str(), b.clone())).collect());
    let addon = zip(vec![("pack.mcpack", pack)]);
    let file = d.path().join("fixture.mcaddon");
    fs::write(&file, addon).unwrap();
    let out = tempfile::tempdir().unwrap();
    archive::extract(&file, out.path(), &AtomicBool::new(false)).unwrap();
    let c = Catalog::load(&[out.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    assert_eq!(c.recipes.len(), 1);
}
#[test]
fn zip_traversal_and_case_duplicate_paths_are_rejected() {
    for bytes in [
        zip(vec![("../outside.txt", vec![1])]),
        zip(vec![("A.json", vec![1]), ("a.json", vec![2])]),
    ] {
        let d = tempfile::tempdir().unwrap();
        let file = d.path().join("bad.zip");
        fs::write(&file, bytes).unwrap();
        let out = tempfile::tempdir().unwrap();
        assert!(archive::extract(&file, out.path(), &AtomicBool::new(false)).is_err());
    }
}
#[test]
fn excessive_nested_archives_are_rejected() {
    let mut bytes = zip(vec![("a.json", b"{}".to_vec())]);
    for _ in 0..4 {
        bytes = zip(vec![("nested.mcpack", bytes)]);
    }
    let d = tempfile::tempdir().unwrap();
    let file = d.path().join("nested.zip");
    fs::write(&file, bytes).unwrap();
    assert!(archive::extract(&file, &d.path().join("out"), &AtomicBool::new(false)).is_err());
}
#[test]
fn cancellation_is_observed_before_scanning_or_extracting() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    assert!(Catalog::load(&[d.path().into()], &AtomicBool::new(true), |_, _| {}).is_err());
}
#[test]
fn comments_and_version_are_preserved() {
    let v=parse_json("{format_version:'1.12',/*comment*/'minecraft:recipe_furnace':{description:{identifier:'a:r'},input:'a:in',output:'a:out'}}").unwrap();
    let r = recipes::parse(&v, "x").unwrap();
    assert_eq!(r.version, "1.12");
    assert_eq!(r.original, v);
}
#[test]
fn layout_indices_always_reference_real_ingredients_or_empty_slots() {
    let r = parse(
        "shaped",
        json!({"pattern":["A A"," A "],"key":{"A":"a:item"},"result":"a:out"}),
    );
    let l = layout::compose(&r);
    for s in l["slots"].as_array().unwrap() {
        assert!(
            s["index"].is_null()
                || s["index"].as_u64().unwrap() < (r.inputs.len() + r.results.len()) as u64
        );
    }
    assert_eq!(l["fidelity"], "schematic");
}

#[test]
fn crafting_table_keeps_nine_cells_even_when_pattern_fits_personal_grid() {
    let r = parse(
        "shaped",
        json!({"tags":["crafting_table"],"pattern":["A"],"key":{"A":"a:item"},"result":"a:out"}),
    );
    let l = layout::compose(&r);
    assert_eq!(
        l["slots"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|s| s["role"] == "ingredient")
            .count(),
        9
    );
}
#[test]
fn vanilla_asset_sources_do_not_pollute_the_addon_recipe_list() {
    let assets = tempfile::tempdir().unwrap();
    fixture(assets.path());
    let addon = tempfile::tempdir().unwrap();
    fixture(addon.path());
    let mut v = document(
        "furnace",
        json!({"input":"test:ingot","output":"test:sword"}),
    );
    v["minecraft:recipe_furnace"]["description"]["identifier"] = json!("vanilla:recipe");
    write(assets.path(), "recipes/extra.json", v);
    let c = Catalog::load_with_assets(
        &[addon.path().into()],
        &[assets.path().into()],
        &AtomicBool::new(false),
        |_, _| {},
    )
    .unwrap();
    assert_eq!(c.recipes.len(), 1);
    assert_eq!(c.recipes[0].id, "test:recipe");
}
#[test]
fn custom_model_registry_resolves_real_geometry_and_materials() {
    use bedrock_ui_manager_rust::crafting::geometry;
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    let mut model = geometry::builtin("stairs");
    model["description"]["identifier"] = json!("geometry.test");
    write(
        d.path(),
        "models/blocks/model.geo.json",
        json!({"format_version":"1.12.0","minecraft:geometry":[model]}),
    );
    write(
        d.path(),
        "blocks/model.json",
        json!({"minecraft:block":{"description":{"identifier":"test:machine"},"components":{"minecraft:geometry":"geometry.test","minecraft:material_instances":{"*":{"texture":"ingot"}}}}}),
    );
    let mut c = Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    assert_eq!(c.icon("test:machine", 0)["kind"], "block_geometry");
}

#[test]
fn tag_variations_are_explicit_bounded() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    write(
        d.path(),
        "recipes/valid.json",
        document(
            "shaped",
            json!({"pattern":["AA"],"key":{"A":{"tag":"test:metals"}},"result":["test:ingot","test:sword"]}),
        ),
    );
    let c = Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    let plan = c
        .variations(&json!({"ids":["test:recipe"],"includeTags":true}))
        .unwrap();
    assert_eq!(plan["frames"].as_array().unwrap().len(), 4);
    for frame in plan["frames"].as_array().unwrap() {
        assert_eq!(frame["choices"]["0"], frame["choices"]["1"]);
    }
}
