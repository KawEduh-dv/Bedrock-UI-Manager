use super::recipes::Recipe;
use serde_json::{json, Value};
/// Versioned schematic coordinates, never claimed to be a vanilla screen.
pub fn compose(recipe: &Recipe) -> Value {
    let mut slots = vec![];
    let mut slot = |x: u32, y: u32, index: Option<usize>, role: &str| {
        slots.push(json!({"x":x,"y":y,"size":36,"index":index,"role":role}))
    };
    match recipe.kind.as_str() {
        "shaped" | "shapeless" => {
            if recipe.tags.iter().any(|s| s == "stonecutter") && recipe.inputs.len() == 1 {
                slot(110, 100, Some(0), "input");
            } else {
                let size = if !recipe.tags.iter().any(|s| s == "crafting_table")
                    && recipe.grid[0] <= 2
                    && recipe.grid[1] <= 2
                {
                    2
                } else {
                    3
                };
                for row in 0..size {
                    for col in 0..size {
                        let index = recipe
                            .inputs
                            .iter()
                            .position(|i| i.column == col && i.row == row);
                        slot(70 + col * 40, 65 + row * 40, index, "ingredient");
                    }
                }
            }
        }
        "furnace" => {
            slot(110, 65, Some(0), "input");
            slot(110, 145, None, "fuel_illustration");
        }
        "brewing_mix" | "brewing_container" => {
            slot(110, 145, Some(0), "input");
            slot(110, 65, Some(1), "reagent");
        }
        _ => {
            for (n, input) in recipe.inputs.iter().enumerate() {
                slot(55 + input.column * 50, 100, Some(n), &input.role);
            }
        }
    }
    if recipe.results.is_empty() {
        slot(330, 100, None, "dynamic_result");
    }
    for n in 0..recipe.results.len() {
        slot(
            330 + (n as u32 % 3) * 40,
            100 + (n as u32 / 3) * 40,
            Some(recipe.inputs.len() + n),
            "result",
        );
    }
    json!({"version":1,"width":480,"height":280,"slots":slots,"arrow":{"x":250,"y":115},"fidelity":"schematic"})
}

/// Classic desktop panel coordinates traced from the selected vanilla UI:
/// common.root_panel / inventory_panel / hotbar_grid_template and
/// crafting.work_bench_panel_3x3 / furnace.furnace_panel_top_half.
pub fn compatible_stations(recipe: &Recipe) -> Vec<String> {
    let known = [
        "crafting_table",
        "stonecutter",
        "furnace",
        "blast_furnace",
        "smoker",
        "campfire",
        "soul_campfire",
        "brewing_stand",
        "smithing_table",
    ];
    recipe
        .tags
        .iter()
        .filter(|tag| {
            !known.contains(&tag.as_str())
                || match recipe.kind.as_str() {
                    "shaped" | "shapeless" => {
                        ["crafting_table", "stonecutter"].contains(&tag.as_str())
                    }
                    "furnace" => [
                        "furnace",
                        "blast_furnace",
                        "smoker",
                        "campfire",
                        "soul_campfire",
                    ]
                    .contains(&tag.as_str()),
                    "brewing_mix" | "brewing_container" => tag.as_str() == "brewing_stand",
                    "smithing_transform" | "smithing_trim" => tag.as_str() == "smithing_table",
                    _ => false,
                }
        })
        .cloned()
        .collect()
}
pub fn classic(recipe: &Recipe) -> Value {
    let mut cells = vec![];
    let mut cell = |x: f32, y: f32, size: u32, index: Option<usize>, role: &str| {
        cells.push(json!({"x":x,"y":y,"size":size,"index":index,"role":role}))
    };
    let furnace = recipe.kind == "furnace"
        && recipe
            .tags
            .iter()
            .any(|s| ["furnace", "blast_furnace", "smoker"].contains(&s.as_str()));
    let stonecutter = recipe.tags.iter().any(|s| s == "stonecutter");
    let brewing = recipe.kind.starts_with("brewing");
    let smithing = recipe.kind.starts_with("smithing");
    let crafting = ["shaped", "shapeless"].contains(&recipe.kind.as_str())
        && !recipe.tags.iter().any(|s| s == "stonecutter");
    if crafting {
        for row in 0..3 {
            for col in 0..3 {
                let index = recipe
                    .inputs
                    .iter()
                    .position(|i| i.column == col && i.row == row);
                cell(
                    29. + col as f32 * 18.,
                    16. + row as f32 * 18.,
                    18,
                    index,
                    "ingredient",
                );
            }
        }
        cell(123., 30., 26, Some(recipe.inputs.len()), "result");
    } else if furnace {
        cell(50., 14.5, 18, Some(0), "input");
        cell(50., 52.5, 18, None, "fuel_illustration");
        cell(108., 29.5, 26, Some(recipe.inputs.len()), "result");
    } else if stonecutter {
        cell(43., 36.5, 18, Some(0), "ingredient");
        cell(107., 32.5, 26, Some(recipe.inputs.len()), "result");
    } else if brewing {
        cell(79., 15.5, 18, Some(1), "reagent");
        cell(9., 15.5, 18, None, "fuel_illustration");
        cell(56., 49.5, 18, Some(0), "input");
        cell(79., 56.5, 18, Some(recipe.inputs.len()), "result");
        cell(102., 49.5, 18, None, "bottle_illustration");
    } else if smithing {
        for (n, input) in recipe.inputs.iter().enumerate() {
            cell(7. + n as f32 * 18., 46., 18, Some(n), &input.role);
        }
        cell(
            97.,
            46.,
            18,
            (!recipe.results.is_empty()).then_some(recipe.inputs.len()),
            "result",
        );
    } else {
        // Unvalidated stations keep an explicitly adapted arrangement.
        for (n, input) in recipe.inputs.iter().enumerate() {
            cell(18. + n as f32 * 25., 24., 18, Some(n), &input.role);
        }
        cell(
            137.,
            28.,
            26,
            if recipe.results.is_empty() {
                None
            } else {
                Some(recipe.inputs.len())
            },
            "result",
        );
    }
    let arrow = if brewing {
        json!({"x":99.5,"y":14.5,"w":9,"h":28,"asset":"brewingArrow"})
    } else if stonecutter {
        json!({"x":75.,"y":39.5,"w":18,"h":12,"asset":"largeArrow"})
    } else if smithing {
        json!({"x":70.,"y":49.,"w":18,"h":12,"asset":"largeArrow"})
    } else if furnace {
        json!({"x":77.,"y":35.,"w":22,"h":15,"asset":"furnaceArrow"})
    } else {
        json!({"x":90.,"y":35.5,"w":22,"h":15,"asset":"largeArrow"})
    };
    let title = if stonecutter {
        "container.stonecutter"
    } else if brewing {
        "container.brewing"
    } else if smithing {
        "container.smithing_table.upgrade"
    } else if furnace {
        if recipe.tags.iter().any(|s| s == "blast_furnace") {
            "tile.blast_furnace.name"
        } else if recipe.tags.iter().any(|s| s == "smoker") {
            "tile.smoker.name"
        } else {
            "container.furnace"
        }
    } else {
        "container.crafting"
    };
    let decorations = if brewing {
        json!([{"asset":"brewingPipes","x":73,"y":32.5,"w":30,"h":26},{"asset":"brewingFuelPipes","x":26,"y":26.5,"w":30,"h":22},{"asset":"brewingFuelBar","x":53,"y":42.5,"w":24,"h":6},{"asset":"brewingBubbles","x":59,"y":13.5,"w":12,"h":30}])
    } else if furnace {
        json!([{"asset":"flame","x":52.5,"y":36,"w":13,"h":13}])
    } else if smithing {
        json!([{"asset":"smithingIcon","x":7,"y":7,"w":30,"h":30}])
    } else {
        json!([])
    };
    let label = if smithing {
        json!({"x":43,"y":17,"align":"left","maxWidth":125,"maxLines":2})
    } else if crafting {
        json!({"x":56,"y":5})
    } else {
        json!({"x":88,"y":if furnace { 4 } else { 5 }})
    };
    json!({"version":1,"width":176,"height":166,"slots":cells,"arrow":arrow,"titleKey":title,"decorations":decorations,"inventory":{"x":7,"y":86,"columns":9,"rows":3,"pitch":18,"labelX":8,"labelY":if furnace{76}else{72}},"hotbar":{"x":7,"y":143,"pitch":18},"craftingLabel":label,"fidelity":if brewing||smithing{"adapted_station"}else if crafting||furnace||stonecutter{"classic_profile"}else{"schematic"},"source":["ui/ui_common.json","ui/inventory_screen.json","ui/furnace_screen.json","ui/stonecutter_screen.json","ui/brewing_stand_screen.json","ui/smithing_table_2_screen.json"]})
}
