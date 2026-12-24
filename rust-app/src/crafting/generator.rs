//! Recipe authoring is separate from the read-only imported preview.
use super::{layout, recipes};
use crate::storage::Result;
use serde_json::{json, Value};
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
    let result = arg["result"]
        .as_str()
        .filter(|s| identifier(s))
        .ok_or("Resultado precisa de um item com namespace.")?;
    let count = arg["count"]
        .as_u64()
        .filter(|n| *n > 0 && *n <= 65535)
        .ok_or("Quantidade inválida.")?;
    let mut body = json!({"description":{"identifier":id},"tags":[station],"result":{"item":result,"count":count}});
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
        "smithing_transform" => {
            for (n, role) in ["template", "base", "addition"].iter().enumerate() {
                body[*role] = get(n)?;
            }
        }
        _ => return Err("Tipo de receita não disponível no gerador.".into()),
    }
    if station == "stonecutter" && cells.iter().filter(|s| !s.is_empty()).count() != 1 {
        return Err("Cortador de pedras aceita um ingrediente por receita.".into());
    }
    if kind == "smithing_transform" && count != 1 {
        return Err("Ferraria produz um equipamento por operação.".into());
    }
    let doc = json!({"format_version":"1.21.60",format!("minecraft:recipe_{kind}"):body});
    let parsed = recipes::parse(&doc, "generator.json")?;
    if !layout::compatible_stations(&parsed)
        .iter()
        .any(|s| s == station)
    {
        return Err("Esta estação não aceita o tipo de receita selecionado.".into());
    }
    Ok(doc)
}
