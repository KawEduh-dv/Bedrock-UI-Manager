//! Vanilla furnace fuels, intersected with the user's loaded item catalog.
//! Reference: https://minecraft.wiki/w/Smelting#Fuel (2026-11-21).
//! Custom items are accepted separately through minecraft:fuel, never by name.
pub fn vanilla(id: &str) -> bool {
    let Some(name) = id.strip_prefix("minecraft:") else {
        return false;
    };
    if [
        "coal",
        "charcoal",
        "coal_block",
        "stick",
        "blaze_rod",
        "lava_bucket",
        "bamboo",
        "bamboo_block",
        "stripped_bamboo_block",
        "bamboo_mosaic",
        "bamboo_mosaic_slab",
        "bamboo_mosaic_stairs",
        "bamboo_raft",
        "bamboo_chest_raft",
        "dried_kelp_block",
        "leaf_litter",
        "deadbush",
        "dead_bush",
        "short_dry_grass",
        "tall_dry_grass",
        "bow",
        "crossbow",
        "fishing_rod",
        "bowl",
        "ladder",
        "scaffolding",
        "chest",
        "trapped_chest",
        "barrel",
        "crafting_table",
        "cartography_table",
        "fletching_table",
        "smithing_table",
        "loom",
        "bookshelf",
        "chiseled_bookshelf",
        "lectern",
        "jukebox",
        "note_block",
        "noteblock",
        "daylight_detector",
        "daylight_detector_inverted",
        "composter",
        "beehive",
        "bee_nest",
        "fence",
        "wooden_door",
        "trapdoor",
        "wooden_button",
        "wooden_pressure_plate",
        "wool",
        "carpet",
        "azalea",
        "flowering_azalea",
        "mangrove_roots",
        "wooden_sword",
        "wooden_axe",
        "wooden_pickaxe",
        "wooden_shovel",
        "wooden_hoe",
    ]
    .contains(&name)
    {
        return true;
    }
    for wood in [
        "oak", "spruce", "birch", "jungle", "acacia", "dark_oak", "mangrove", "cherry", "pale_oak",
        "bamboo",
    ] {
        for part in [
            "log",
            "wood",
            "planks",
            "slab",
            "stairs",
            "fence",
            "fence_gate",
            "door",
            "trapdoor",
            "button",
            "pressure_plate",
            "sign",
            "hanging_sign",
            "boat",
            "chest_boat",
            "sapling",
        ] {
            if name == format!("{wood}_{part}") {
                return true;
            }
        }
        if name == format!("stripped_{wood}_log") || name == format!("stripped_{wood}_wood") {
            return true;
        }
    }
    [
        "white",
        "orange",
        "magenta",
        "light_blue",
        "yellow",
        "lime",
        "pink",
        "gray",
        "light_gray",
        "cyan",
        "purple",
        "blue",
        "brown",
        "green",
        "red",
        "black",
    ]
    .iter()
    .any(|color| name == format!("{color}_wool") || name == format!("{color}_carpet"))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn wooden_and_other_fuels_do_not_include_nether_wood_or_leaves() {
        for id in [
            "oak_planks",
            "spruce_slab",
            "bamboo_mosaic",
            "wooden_pickaxe",
            "red_carpet",
            "leaf_litter",
            "crossbow",
        ] {
            assert!(vanilla(&format!("minecraft:{id}")), "{id}");
        }
        for id in [
            "crimson_planks",
            "warped_fence",
            "oak_leaves",
            "stone_slab",
            "iron_sword",
            "oak_double_slab",
        ] {
            assert!(!vanilla(&format!("minecraft:{id}")), "{id}");
        }
        assert!(!vanilla("addon:oak_planks"));
    }
}
