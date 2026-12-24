//! Vanilla potion appearances. Legacy data values follow the Bedrock Creator guide.

pub fn appearance(id: &str, data: Option<u64>) -> Option<(String, String)> {
    let (kind, bottle, suffix) = if let Some(kind) = id.strip_prefix("minecraft:potion_type:") {
        (kind, "drinkable", "")
    } else {
        let (bottle, suffix) = match id {
            "minecraft:potion" => ("drinkable", ""),
            "minecraft:splash_potion" => ("splash", ".splash"),
            "minecraft:lingering_potion" => ("lingering", ".linger"),
            _ => return None,
        };
        (legacy_kind(data?)?, bottle, suffix)
    };
    let effect = kind
        .strip_prefix("long_")
        .or_else(|| kind.strip_prefix("strong_"))
        .unwrap_or(kind);
    let (key, texture) = match effect {
        "water" => ("emptyPotion", ""),
        "mundane" if kind == "long_mundane" => ("mundane.extended", ""),
        "mundane" => ("mundane", ""),
        "thick" => ("thick", ""),
        "awkward" => ("awkward", ""),
        "nightvision" => ("nightVision", "nightVision"),
        "invisibility" => ("invisibility", "invisibility"),
        "leaping" => ("jump", "jump"),
        "fire_resistance" => ("fireResistance", "fireResistance"),
        "swiftness" => ("moveSpeed", "moveSpeed"),
        "slowness" => ("moveSlowdown", "moveSlowdown"),
        "water_breathing" => ("waterBreathing", "waterBreathing"),
        "healing" => ("heal", "heal"),
        "harming" => ("harm", "harm"),
        "poison" => ("poison", "poison"),
        "regeneration" => ("regeneration", "regeneration"),
        "strength" => ("damageBoost", "damageBoost"),
        "weakness" => ("weakness", "weakness"),
        "decay" => ("wither", "wither"),
        "turtle_master" => ("turtleMaster", "turtleMaster"),
        "slow_falling" => ("slowFalling", "slowFall"),
        "wind_charged" => ("windCharged", "windCharged"),
        "weaving" => ("weaving", "weaving"),
        "oozing" => ("oozing", "oozing"),
        "infested" => ("infested", "infested"),
        _ => return None,
    };
    let texture = if texture.is_empty() {
        bottle.to_owned()
    } else if bottle == "drinkable" {
        texture.to_owned()
    } else {
        format!("{bottle}_{texture}")
    };
    Some((
        format!("potion.{key}{suffix}.name"),
        format!("textures/items/potion_bottle_{texture}"),
    ))
}

fn legacy_kind(data: u64) -> Option<&'static str> {
    Some(match data {
        0 => "water",
        1 => "mundane",
        2 => "long_mundane",
        3 => "thick",
        4 => "awkward",
        5..=6 => "nightvision",
        7..=8 => "invisibility",
        9..=11 => "leaping",
        12..=13 => "fire_resistance",
        14..=16 => "swiftness",
        17..=18 | 42 => "slowness",
        19..=20 => "water_breathing",
        21..=22 => "healing",
        23..=24 => "harming",
        25..=27 => "poison",
        28..=30 => "regeneration",
        31..=33 => "strength",
        34..=35 => "weakness",
        36 => "decay",
        37..=39 => "turtle_master",
        40..=41 => "slow_falling",
        43 => "wind_charged",
        44 => "weaving",
        45 => "oozing",
        46 => "infested",
        _ => return None,
    })
}
