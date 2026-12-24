use crate::storage::Result;
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Ingredient {
    pub item: Option<String>,
    pub tag: Option<String>,
    pub count: u32,
    pub data: Option<Value>,
}
impl Ingredient {
    pub fn parse(value: &Value) -> Result<Self> {
        let (item, tag) = if let Some(id) = value.as_str() {
            (Some(id.to_owned()), None)
        } else {
            (
                value["item"].as_str().map(str::to_owned),
                value["tag"].as_str().map(str::to_owned),
            )
        };
        if item.is_some() == tag.is_some()
            || item
                .as_ref()
                .or(tag.as_ref())
                .is_none_or(|v| v.is_empty() || v.len() > 256)
        {
            return Err("Ingrediente precisa de item OU tag válido.".into());
        }
        let count = match value.get("count") {
            Some(v) => v
                .as_u64()
                .filter(|n| *n > 0 && *n <= 65535)
                .ok_or("Quantidade inválida.")? as u32,
            None => 1,
        };
        Ok(Self {
            item,
            tag,
            count,
            data: value.get("data").cloned(),
        })
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Input {
    pub role: String,
    pub column: u32,
    pub row: u32,
    pub ingredient: Ingredient,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Recipe {
    pub id: String,
    pub kind: String,
    pub version: String,
    pub source: String,
    pub tags: Vec<String>,
    pub inputs: Vec<Input>,
    pub results: Vec<Ingredient>,
    pub grid: [u32; 2],
    pub shapeless: bool,
    pub warnings: Vec<String>,
    pub original: Value,
}
pub fn parse(document: &Value, source: &str) -> Result<Recipe> {
    let entries: Vec<_> = document
        .as_object()
        .ok_or("Raiz da receita precisa ser um objeto.")?
        .iter()
        .filter(|(k, _)| k.starts_with("minecraft:recipe_"))
        .collect();
    if entries.len() != 1 {
        return Err("Esperada exatamente uma definição minecraft:recipe_*.".into());
    }
    let (kind, body) = entries[0];
    let id = body["description"]["identifier"]
        .as_str()
        .filter(|s| !s.is_empty())
        .ok_or("Receita sem identificador.")?;
    let mut recipe = Recipe {
        id: id.into(),
        kind: kind.trim_start_matches("minecraft:recipe_").into(),
        version: document["format_version"]
            .as_str()
            .unwrap_or("desconhecida")
            .into(),
        source: source.into(),
        tags: body["tags"]
            .as_array()
            .map(|a| {
                a.iter()
                    .filter_map(Value::as_str)
                    .map(str::to_owned)
                    .collect()
            })
            .unwrap_or_default(),
        inputs: vec![],
        results: vec![],
        grid: [1, 1],
        shapeless: false,
        warnings: vec![],
        original: document.clone(),
    };
    match recipe.kind.as_str() {
        "shaped" => {
            let pattern = body["pattern"]
                .as_array()
                .filter(|p| !p.is_empty() && p.len() <= 3)
                .ok_or("Pattern precisa de 1 a 3 linhas.")?;
            let mut width = 0;
            for (row, line) in pattern.iter().enumerate() {
                let line = line.as_str().ok_or("Linha do pattern inválida.")?;
                let n = line.chars().count();
                if n == 0 || n > 3 || (row > 0 && n != width) {
                    return Err("Pattern precisa ser retangular, com até 3 colunas.".into());
                }
                width = n;
                for (column, symbol) in line.chars().enumerate() {
                    if symbol == ' ' {
                        continue;
                    }
                    let key = &body["key"][symbol.to_string()];
                    recipe.inputs.push(Input {
                        role: "ingredient".into(),
                        column: column as u32,
                        row: row as u32,
                        ingredient: Ingredient::parse(key)
                            .map_err(|e| format!("Chave {symbol}: {e}"))?,
                    });
                }
            }
            if recipe.inputs.is_empty() {
                return Err("Pattern sem ingredientes.".into());
            }
            recipe.grid = [width as u32, pattern.len() as u32];
        }
        "shapeless" => {
            recipe.shapeless = true;
            let values = body["ingredients"]
                .as_array()
                .filter(|a| !a.is_empty() && a.len() <= 9)
                .ok_or("Shapeless precisa de 1 a 9 ingredientes.")?;
            let size = if values.len() <= 4 { 2 } else { 3 };
            recipe.grid = [size, size];
            for (n, v) in values.iter().enumerate() {
                recipe.inputs.push(Input {
                    role: "ingredient".into(),
                    column: n as u32 % size,
                    row: n as u32 / size,
                    ingredient: Ingredient::parse(v)?,
                });
            }
        }
        "furnace" | "brewing_mix" | "brewing_container" => {
            recipe.inputs.push(Input {
                role: "input".into(),
                column: 0,
                row: 0,
                ingredient: Ingredient::parse(&body["input"])?,
            });
            if recipe.kind.starts_with("brewing") {
                recipe.inputs.push(Input {
                    role: "reagent".into(),
                    column: 0,
                    row: 1,
                    ingredient: Ingredient::parse(&body["reagent"])?,
                });
            }
        }
        "smithing_transform" | "smithing_trim" => {
            for (column, role) in ["template", "base", "addition"].iter().enumerate() {
                if body[*role].is_null()
                    && *role == "template"
                    && recipe.kind == "smithing_transform"
                {
                    recipe
                        .warnings
                        .push("Formato legado sem template: conferir versão do jogo.".into());
                    continue;
                }
                recipe.inputs.push(Input {
                    role: (*role).into(),
                    column: column as u32,
                    row: 0,
                    ingredient: Ingredient::parse(&body[*role])?,
                });
            }
            recipe.grid = [3, 1];
            if recipe.kind == "smithing_trim" {
                recipe.warnings.push("Resultado do trim depende do equipamento, padrão e material; não é um ícone estático.".into());
            }
        }
        _ => {
            return Err(format!(
                "Tipo de receita ainda não suportado: {}",
                recipe.kind
            ))
        }
    }
    if recipe.kind != "smithing_trim" {
        let result = if recipe.kind == "furnace" || recipe.kind.starts_with("brewing") {
            &body["output"]
        } else {
            &body["result"]
        };
        if let Some(values) = result.as_array() {
            for v in values {
                recipe.results.push(Ingredient::parse(v)?);
            }
        } else {
            recipe.results.push(Ingredient::parse(result)?);
        }
        if recipe.results.is_empty()
            || recipe.results.len() > 9
            || recipe.results.iter().any(|v| v.tag.is_some())
        {
            return Err("Esperados de 1 a 9 resultados com item explícito.".into());
        }
    }
    if recipe.inputs.iter().any(|i| i.ingredient.tag.is_some()) {
        recipe.warnings.push("Ingredientes com tags aceitam alternativas; selecione uma representação, sem alterar a regra.".into());
    }
    Ok(recipe)
}
