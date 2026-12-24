//! Recipe authoring is separate from the read-only imported preview.
use super::{layout, recipes};
use crate::storage::Result;
use serde_json::{json, Value};
pub const KINDS: [&str; 7] = [
    "shaped",
    "shapeless",
    "furnace",
    "brewing_mix",
    "brewing_container",
    "smithing_transform",
    "smithing_trim",
];
fn identifier(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 256
        && id.contains(':')
        && id
            .bytes()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || b"_:./-".contains(&c))
}
fn ingredient(text: &str) -> Result<Value> {
    let (tag, id) = text
        .strip_prefix('#')
        .map(|id| (true, id))
        .unwrap_or((false, text));
    if !identifier(id) {
        return Err("Informe um identificador com namespace, ou #namespace:tag.".into());
    }
    Ok(if tag {
        json!({"tag":id})
    } else {
        json!({"item":id})
    })
}
pub fn build(arg: &Value) -> Result<Value> {
    let id = arg["id"]
        .as_str()
        .filter(|s| identifier(s))
        .ok_or("Identificador da receita inválido.")?;
    let kind = arg["kind"].as_str().unwrap_or("shaped");
    let station = arg["station"].as_str().unwrap_or("crafting_table");
    let slots = arg["slots"]
        .as_array()
        .filter(|s| s.len() <= 9)
        .ok_or("Informe até nove ingredientes.")?;
    let cells = slots
        .iter()
        .map(|s| s.as_str().unwrap_or("").trim())
        .collect::<Vec<_>>();
    let get = |index: usize| ingredient(cells.get(index).copied().unwrap_or(""));
    let result = arg["result"].as_str().unwrap_or_default();
    if kind != "smithing_trim" && !identifier(result) {
        return Err("Resultado precisa de um item com namespace.".into());
    }
    let count = arg["count"]
        .as_u64()
        .filter(|n| *n > 0 && *n <= 65535)
        .ok_or("Quantidade inválida.")?;
    let crafting = ["shaped", "shapeless"].contains(&kind);
    let mut tags = vec![station];
    if let Some(extra) = arg["stations"].as_array() {
        for tag in extra.iter().filter_map(Value::as_str) {
            if tag.is_empty() || tag.len() > 128 || tag.contains(char::is_whitespace) {
                return Err("Tag de estação inválida.".into());
            }
            if !tags.contains(&tag) {
                tags.push(tag);
            }
        }
    }
    let mut body =
        json!({"description":{"identifier":id},"tags":tags,"result":{"item":result,"count":count}});
    if crafting {
        let results = arg["extraResults"].as_array();
        if let Some(results) = results.filter(|rows| !rows.is_empty()) {
            if results.len() > 8 {
                return Err("Use até oito resultados adicionais.".into());
            }
            let mut output = vec![body["result"].clone()];
            for row in results {
                let item = row["item"]
                    .as_str()
                    .filter(|id| identifier(id))
                    .ok_or("Informe o item de cada resultado adicional.")?;
                let count = row["count"]
                    .as_u64()
                    .filter(|n| *n > 0 && *n <= 65535)
                    .ok_or("Quantidade inválida em resultado adicional.")?;
                output.push(json!({"item":item,"count":count}));
            }
            body["result"] = json!(output);
        }
        if let Some(group) = arg["group"].as_str().filter(|value| !value.is_empty()) {
            body["group"] = json!(group);
        }
        if let Some(priority) = arg["priority"].as_i64() {
            let priority = i32::try_from(priority).map_err(|_| "Prioridade fora do intervalo.")?;
            body["priority"] = json!(priority);
        }
        let unlock = arg["unlock"].as_str().unwrap_or_default();
        if !unlock.is_empty() {
            body["unlock"] = json!(if ["AlwaysUnlocked", "PlayerInWater", "PlayerHasManyItems"]
                .contains(&unlock)
            {
                vec![json!({"context":unlock})]
            } else {
                if !identifier(unlock) {
                    return Err("Informe um item válido para desbloquear a receita.".into());
                }
                vec![json!({"item":unlock})]
            });
        }
    }
    match kind {
        "shaped" => {
            if cells.len() != 9 {
                return Err("A grade de edição precisa de nove células.".into());
            }
            let occupied = (0..9).filter(|n| !cells[*n].is_empty()).collect::<Vec<_>>();
            if occupied.is_empty() {
                return Err("Adicione pelo menos um ingrediente.".into());
            }
            let minx = occupied.iter().map(|n| n % 3).min().unwrap();
            let maxx = occupied.iter().map(|n| n % 3).max().unwrap();
            let miny = occupied.iter().map(|n| n / 3).min().unwrap();
            let maxy = occupied.iter().map(|n| n / 3).max().unwrap();
            let mut key = serde_json::Map::new();
            let mut pattern = vec![];
            for y in miny..=maxy {
                let mut row = String::new();
                for x in minx..=maxx {
                    let n = y * 3 + x;
                    if cells[n].is_empty() {
                        row.push(' ');
                    } else {
                        let symbol = (b'A' + n as u8) as char;
                        key.insert(symbol.to_string(), get(n)?);
                        row.push(symbol);
                    }
                }
                pattern.push(row);
            }
            body["pattern"] = json!(pattern);
            body["key"] = json!(key);
            if let Some(symmetry) = arg["symmetry"].as_bool() {
                body["assume_symmetry"] = json!(symmetry);
            }
        }
        "shapeless" => {
            body["ingredients"] = json!(cells
                .iter()
                .filter(|s| !s.is_empty())
                .map(|s| ingredient(s))
                .collect::<Result<Vec<_>>>()?);
        }
        "furnace" => {
            body.as_object_mut().unwrap().remove("result");
            if count != 1 {
                return Err("Fornalha exporta um resultado por operação.".into());
            }
            body["input"] = get(0)?;
            body["output"] = json!(result);
        }
        "brewing_mix" | "brewing_container" => {
            body.as_object_mut().unwrap().remove("result");
            if count != 1 || cells.iter().take(2).any(|s| s.starts_with('#')) {
                return Err("Poções exigem itens explícitos e quantidade um.".into());
            }
            get(0)?;
            get(1)?;
            body["input"] = json!(cells.first().copied().unwrap_or(""));
            body["reagent"] = json!(cells.get(1).copied().unwrap_or(""));
            body["output"] = json!(result);
        }
        "smithing_transform" | "smithing_trim" => {
            for (n, role) in ["template", "base", "addition"].iter().enumerate() {
                body[*role] = get(n)?;
            }
            if kind == "smithing_trim" {
                body.as_object_mut().unwrap().remove("result");
            }
        }
        _ => return Err("Tipo de receita não disponível no gerador.".into()),
    }
    if tags.contains(&"stonecutter") && cells.iter().filter(|s| !s.is_empty()).count() != 1 {
        return Err("Cortador de pedras aceita um ingrediente por receita.".into());
    }
    if kind == "smithing_transform" && count != 1 {
        return Err("Ferraria produz um equipamento por operação.".into());
    }
    let doc = json!({"format_version":"1.21.60",format!("minecraft:recipe_{kind}"):body});
    let parsed = recipes::parse(&doc, "generator.json")?;
    if layout::compatible_stations(&parsed).len() != tags.len() {
        return Err("Esta estação não aceita o tipo de receita selecionado.".into());
    }
    Ok(doc)
}

pub fn layout_draft(kind: &str, station: &str) -> Result<Value> {
    if !KINDS.contains(&kind) {
        return Err("Tipo de receita inválido.".into());
    }
    let inputs = if kind.starts_with("smithing") {
        ["template", "base", "addition"]
            .into_iter()
            .enumerate()
            .map(|(i, role)| recipes::Input {
                role: role.into(),
                column: i as u32,
                row: 0,
                ingredient: recipes::Ingredient {
                    item: None,
                    tag: None,
                    count: 1,
                    data: None,
                },
            })
            .collect()
    } else {
        vec![]
    };
    Ok(layout::classic(&recipes::Recipe {
        id: String::new(),
        kind: kind.into(),
        version: String::new(),
        source: String::new(),
        tags: vec![station.into()],
        inputs,
        results: vec![],
        grid: [3, 3],
        shapeless: kind == "shapeless",
        warnings: vec![],
        original: Value::Null,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shaped_recipe_keeps_book_settings_and_multiple_results() {
        let value = json!({
            "id":"demo:boards","kind":"shaped","station":"crafting_table",
            "slots":["#minecraft:planks","","","","","","","",""],"result":"minecraft:stick","count":4,
            "extraResults":[{"item":"minecraft:bowl","count":2}],
            "group":"demo","priority":-5,"unlock":"minecraft:crafting_table","symmetry":false
        });
        let document = build(&value).unwrap();
        let body = &document["minecraft:recipe_shaped"];
        assert_eq!(body["group"], "demo");
        assert_eq!(body["priority"], -5);
        assert_eq!(body["unlock"][0]["item"], "minecraft:crafting_table");
        assert_eq!(body["assume_symmetry"], false);
        let recipe = recipes::parse(&document, "generator.json").unwrap();
        assert_eq!(recipe.results.len(), 2);
        assert_eq!(
            recipe.inputs[0].ingredient.tag.as_deref(),
            Some("minecraft:planks")
        );
    }

    #[test]
    fn trim_has_three_slots_and_a_dynamic_result() {
        let document = build(&json!({
            "id":"demo:trim","kind":"smithing_trim","station":"smithing_table",
            "slots":["minecraft:spire_armor_trim_smithing_template","#minecraft:trimmable_armors","minecraft:diamond"],
            "count":1
        })).unwrap();
        let recipe = recipes::parse(&document, "generator.json").unwrap();
        assert_eq!(recipe.inputs.len(), 3);
        assert!(recipe.results.is_empty());
        assert!(document["minecraft:recipe_smithing_trim"]
            .get("result")
            .is_none());
        let blank = layout_draft("smithing_trim", "smithing_table").unwrap();
        assert_eq!(blank["slots"].as_array().unwrap().len(), 4);
    }
}
