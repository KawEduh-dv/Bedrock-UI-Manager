use bedrock_ui_manager_rust::crafting::{generator, layout, recipes, Catalog};
use serde_json::{json, Value};
use std::{fs, path::Path, sync::atomic::AtomicBool};
fn write(root: &Path, name: &str, value: Value) {
    let p = root.join(name);
    fs::create_dir_all(p.parent().unwrap()).unwrap();
    fs::write(p, serde_json::to_vec(&value).unwrap()).unwrap();
}
fn args() -> Value {
    json!({"id":"test:new_sword","kind":"shaped","station":"crafting_table","slots":["","minecraft:iron_ingot","","","minecraft:iron_ingot","","","minecraft:stick",""],"result":"minecraft:iron_sword","count":1})
}
#[test]
fn generator_trims_outer_empty_cells_and_preserves_recipe_shape() {
    let doc = generator::build(&args()).unwrap();
    let r = recipes::parse(&doc, "test").unwrap();
    assert_eq!(r.grid, [1, 3]);
    assert_eq!(r.inputs.len(), 3);
    assert_eq!(
        doc["minecraft:recipe_shaped"]["pattern"],
        json!(["B", "E", "H"])
    );
    assert_eq!(layout::compatible_stations(&r), vec!["crafting_table"]);
}
#[test]
fn generator_rejects_wrong_station_empty_grids_and_invalid_counts() {
    for update in [
        json!({"station":"furnace"}),
        json!({"slots":["","","","","","","","",""]}),
        json!({"count":0}),
        json!({"result":"#test:tag"}),
    ] {
        let mut a = args();
        for (k, v) in update.as_object().unwrap() {
            a[k] = v.clone();
        }
        assert!(generator::build(&a).is_err());
    }
}
#[test]
fn generator_preserves_custom_tags_and_furnace_station() {
    let mut a = args();
    a["kind"] = json!("shapeless");
    a["slots"] = json!(["#my_pack:metals"]);
    let d = generator::build(&a).unwrap();
    assert_eq!(
        d["minecraft:recipe_shapeless"]["ingredients"][0]["tag"],
        "my_pack:metals"
    );
    a["kind"] = json!("furnace");
    a["station"] = json!("smoker");
    assert!(generator::build(&a).is_ok());
    a["count"] = json!(2);
    assert!(generator::build(&a).is_err());
}
fn fixture(root: &Path) {
    write(
        root,
        "manifest.json",
        json!({"header":{"name":"test","uuid":"test"},"modules":[{"type":"data"}]}),
    );
    for id in ["fuel", "not_fuel"] {
        write(
            root,
            &format!("items/{id}.json"),
            json!({"minecraft:item":{"description":{"identifier":format!("test:{id}")},"components":if id=="fuel"{json!({"minecraft:fuel":{"duration":80}})}else{json!({"minecraft:tags":{"tags":["test:regular"]}})}}}),
        );
    }
    for (id, input, reagent, output) in [
        ("base", "test:water", "test:wart", "test:awkward"),
        ("strength", "test:awkward", "test:powder", "test:strength"),
    ] {
        write(
            root,
            &format!("recipes/{id}.json"),
            json!({"format_version":"1.21.60","minecraft:recipe_brewing_mix":{"description":{"identifier":format!("test:{id}")},"tags":["brewing_stand"],"input":input,"reagent":reagent,"output":output}}),
        );
    }
    write(
        root,
        "recipes/furnace.json",
        json!({"minecraft:recipe_furnace":{"description":{"identifier":"test:furnace"},"tags":["furnace","smoker"],"input":"test:ore","output":"test:bar"}}),
    );
}
#[test]
fn custom_fuel_is_real_component_not_arbitrary_item_tag() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    let c = Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    assert_eq!(c.fuel_ids(), vec!["test:fuel"]);
    let plan = c
        .variations(&json!({"ids":["test:furnace"],"includeFuels":true}))
        .unwrap();
    assert_eq!(plan["frames"][0]["choices"]["fuel"]["item"], "test:fuel");
}
#[test]
fn brewing_routes_are_ordered_and_do_not_mutate_catalog() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    let c = Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    let before = c.recipes.len();
    assert_eq!(
        c.brewing_paths("test:strength").unwrap(),
        vec![vec!["test:base".to_string(), "test:strength".to_string()]]
    );
    let plan = c
        .variations(&json!({"ids":["test:strength"],"includeBrewingChain":true}))
        .unwrap();
    assert_eq!(plan["frames"][0]["id"], "test:base");
    assert_eq!(plan["frames"][1]["id"], "test:strength");
    assert_eq!(c.recipes.len(), before);
}
#[test]
fn station_options_cannot_turn_a_crafting_recipe_into_a_furnace() {
    let doc = generator::build(&args()).unwrap();
    let mut r = recipes::parse(&doc, "test").unwrap();
    r.tags.push("furnace".into());
    assert_eq!(layout::compatible_stations(&r), vec!["crafting_table"]);
    let classic = layout::classic(&r);
    assert_eq!(classic["slots"].as_array().unwrap().len(), 10);
}

#[test]
fn preview_and_animation_share_sorted_tag_options_and_keep_repeated_slots_together() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    write(
        d.path(),
        "items/another.json",
        json!({"minecraft:item":{"description":{"identifier":"test:another"},"components":{"minecraft:tags":{"tags":["test:regular","test:regular"]}}}}),
    );
    write(
        d.path(),
        "recipes/tagged.json",
        json!({"minecraft:recipe_shapeless":{"description":{"identifier":"test:tagged"},"tags":["crafting_table"],"ingredients":[{"tag":"test:regular"},{"tag":"test:regular"}],"result":"test:bar"}}),
    );
    let mut catalog =
        Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    let plan = catalog
        .variations(&json!({"ids":["test:tagged"],"includeTags":true}))
        .unwrap();
    assert_eq!(plan["frames"].as_array().unwrap().len(), 2);
    let view = catalog
        .view("test:tagged", "pt_BR", &plan["frames"][0]["choices"])
        .unwrap();
    for slot in &view["resolved"].as_array().unwrap()[..2] {
        assert_eq!(
            slot["alternatives"],
            json!(["test:another", "test:not_fuel"])
        );
        assert_eq!(slot["selected"], "test:another");
    }
}

#[test]
fn furnace_preview_uses_first_recipe_station_and_resolves_an_atlas_only_item() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    write(
        d.path(),
        "recipes/furnace.json",
        json!({"minecraft:recipe_furnace":{"description":{"identifier":"test:furnace"},"tags":["furnace","blast_furnace"],"input":"minecraft:raw_iron","output":"test:bar"}}),
    );
    write(
        d.path(),
        "textures/item_texture.json",
        json!({"texture_data":{"raw_iron":{"textures":"textures/items/raw_iron"}}}),
    );
    let icons = d.path().join("textures/items");
    fs::create_dir_all(&icons).unwrap();
    image::RgbaImage::from_pixel(2, 2, image::Rgba([120, 80, 60, 255]))
        .save(icons.join("raw_iron.png"))
        .unwrap();
    let mut catalog =
        Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    let view = catalog.view("test:furnace", "pt_BR", &json!({})).unwrap();
    assert_eq!(view["classicLayout"]["titleKey"], "container.furnace");
    assert_eq!(
        view["stationLayouts"]["blast_furnace"]["titleKey"],
        "tile.blast_furnace.name"
    );
    assert_eq!(view["resolved"][0]["icon"]["kind"], "item_2d");
}

#[test]
fn recipe_preview_uses_distinct_bottle_sprites_for_modern_and_legacy_potion_inputs() {
    let d = tempfile::tempdir().unwrap();
    fixture(d.path());
    write(
        d.path(),
        "recipes/potions.json",
        json!({"minecraft:recipe_brewing_mix":{"description":{"identifier":"test:potions"},"tags":["brewing_stand"],"input":{"item":"minecraft:potion","data":0},"reagent":"test:powder","output":"minecraft:potion_type:strong_strength"}}),
    );
    let icons = d.path().join("textures/items");
    fs::create_dir_all(&icons).unwrap();
    for (sprite, color) in [
        ("drinkable", [40, 60, 230, 255]),
        ("damageBoost", [220, 20, 60, 255]),
    ] {
        image::RgbaImage::from_pixel(2, 2, image::Rgba(color))
            .save(icons.join(format!("potion_bottle_{sprite}.png")))
            .unwrap();
    }
    let mut catalog =
        Catalog::load(&[d.path().into()], &AtomicBool::new(false), |_, _| {}).unwrap();
    let view = catalog.view("test:potions", "pt_BR", &json!({})).unwrap();
    let rows = view["resolved"].as_array().unwrap();
    let sprite = |index: usize| rows[index]["icon"]["paths"][0].as_str().unwrap();
    assert!(sprite(0).ends_with("potion_bottle_drinkable.png"));
    assert!(sprite(2).ends_with("potion_bottle_damageBoost.png"));
    assert!(rows[0]["variantWarning"].is_null());
}
