use crate::storage::*;
use serde_json::{json, Value};
use std::{fs, path::Path};
fn version(value: &Value) -> Value {
    if let Some(values) = value
        .as_array()
        .filter(|v| v.len() == 3 && v.iter().all(Value::is_u64))
    {
        json!(values
            .iter()
            .map(Value::to_string)
            .collect::<Vec<_>>()
            .join("."))
    } else if value.is_string() {
        value.clone()
    } else {
        Value::Null
    }
}
fn describe(root: &Path) -> Option<Value> {
    let file = root.join("manifest.json");
    let meta = fs::symlink_metadata(&file).ok()?;
    if !meta.is_file() || meta.file_type().is_symlink() || meta.len() > 256 * 1024 {
        return None;
    }
    let data = parse_json(&fs::read_to_string(file).ok()?).ok()?;
    let modules = data["modules"].as_array()?;
    let kind = if modules.iter().any(|m| m["type"] == "resources") {
        "resource"
    } else if modules
        .iter()
        .any(|m| m["type"] == "data" || m["type"] == "script")
    {
        "behavior"
    } else {
        "unknown"
    };
    Some(
        json!({"root":path_string(root),"label":data["header"]["name"],"uuid":data["header"]["uuid"].as_str().map(str::to_lowercase),"version":version(&data["header"]["version"]),"kind":kind,"dependencies":data["dependencies"].as_array().cloned().unwrap_or_default().iter().filter_map(|d|Some(json!({"uuid":d["uuid"].as_str()?.to_lowercase(),"version":version(&d["version"])}))).collect::<Vec<_>>()}),
    )
}
pub fn discover(root: &Path) -> Value {
    let Some(resource) = describe(root) else {
        return json!({"resource":null,"links":[],"issues":[],"candidates":0});
    };
    if resource["kind"] != "resource" && resource["kind"] != "behavior" {
        return json!({"resource":resource,"links":[],"issues":[],"candidates":0});
    }
    let Some(parent) = root.parent() else {
        return json!({"resource":resource,"links":[],"issues":[],"candidates":0});
    };
    let mut locations = vec![parent.to_path_buf()];
    let name = parent
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .to_lowercase();
    for (rp, bp) in [
        ("development_resource_packs", "development_behavior_packs"),
        ("resource_packs", "behavior_packs"),
    ] {
        if name == rp {
            if let Some(base) = parent.parent() {
                locations.push(base.join(bp));
            }
        }
        if name == bp {
            if let Some(base) = parent.parent() {
                locations.push(base.join(rp));
            }
        }
    }
    let mut candidates = vec![];
    let mut count = 0;
    let mut truncated = false;
    'locations: for location in locations {
        if let Ok(entries) = fs::read_dir(location) {
            for entry in entries.flatten() {
                let Ok(kind) = entry.file_type() else {
                    continue;
                };
                if !kind.is_dir()
                    || kind.is_symlink()
                    || [".git", "node_modules"]
                        .contains(&entry.file_name().to_string_lossy().as_ref())
                {
                    continue;
                }
                if count >= 256 {
                    truncated = true;
                    break 'locations;
                }
                count += 1;
                if let Some(candidate) = describe(&entry.path()) {
                    if candidate["kind"] != resource["kind"]
                        && ["resource", "behavior"]
                            .iter()
                            .any(|kind| candidate["kind"] == *kind)
                    {
                        candidates.push(candidate);
                    }
                }
            }
        }
    }
    link(resource, candidates, count, truncated)
}
fn link(resource: Value, candidates: Vec<Value>, count: usize, truncated: bool) -> Value {
    let mut links = vec![];
    let mut issues = vec![];
    let requested = resource["dependencies"]
        .as_array()
        .cloned()
        .unwrap_or_default();
    for pack in &candidates {
        let Some(uuid) = pack["uuid"]
            .as_str()
            .filter(|u| uuid::Uuid::parse_str(u).is_ok())
        else {
            continue;
        };
        let forward = requested.iter().find(|d| d["uuid"] == uuid);
        let backward = pack["dependencies"]
            .as_array()
            .and_then(|rows| rows.iter().find(|d| d["uuid"] == resource["uuid"]));
        if forward.is_none() && backward.is_none() {
            continue;
        }
        let matching = candidates
            .iter()
            .filter(|p| p["uuid"] == uuid)
            .collect::<Vec<_>>();
        if matching.len() > 1 {
            issues.push(json!({"kind":"ambiguous","uuid":uuid,"paths":matching.iter().map(|p|&p["root"]).collect::<Vec<_>>()}));
            continue;
        }
        if forward.is_some_and(|d| d["version"].is_null() || d["version"] != pack["version"])
            || backward
                .is_some_and(|d| d["version"].is_null() || d["version"] != resource["version"])
        {
            issues.push(json!({"kind":"version","uuid":uuid,"path":pack["root"]}));
            continue;
        }
        let mut pack = pack.clone();
        pack["association"] = json!(if forward.is_some() {
            if resource["kind"] == "behavior" {
                "bp-dependency-uuid"
            } else {
                "rp-dependency-uuid"
            }
        } else {
            if resource["kind"] == "behavior" {
                "rp-dependency-uuid"
            } else {
                "bp-dependency-uuid"
            }
        });
        links.push(pack);
    }
    for dependency in requested {
        if !candidates.iter().any(|p| p["uuid"] == dependency["uuid"]) {
            issues.push(json!({"kind":"missing","uuid":dependency["uuid"],"expected":dependency["version"]}));
        }
    }
    json!({"resource":resource,"links":links,"issues":issues,"candidates":count,"truncated":truncated})
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reverse_dependency_links_pc_style_pack() {
        let rp = json!({"uuid":"b7c681ac-0ac8-41c0-994b-81b6a11f52c4","version":"1.0.0","dependencies":[]});
        let bp = json!({"uuid":"28c96ddc-cc85-4db8-a5ac-a1106055ceba","version":"1.0.0","root":"bp","dependencies":[{"uuid":rp["uuid"],"version":"1.0.0"}]});
        let result = link(rp, vec![bp], 1, false);
        assert_eq!(result["links"].as_array().unwrap().len(), 1);
        assert_eq!(result["links"][0]["association"], "bp-dependency-uuid");
    }
    #[test]
    fn ambiguous_and_wrong_versions_are_not_linked() {
        let rp = json!({"uuid":"b7c681ac-0ac8-41c0-994b-81b6a11f52c4","version":"1.0.0","dependencies":[]});
        let bp = json!({"uuid":"28c96ddc-cc85-4db8-a5ac-a1106055ceba","version":"1.0.0","root":"bp","dependencies":[{"uuid":rp["uuid"],"version":"2.0.0"}]});
        assert!(link(rp.clone(), vec![bp.clone()], 1, false)["links"]
            .as_array()
            .unwrap()
            .is_empty());
        assert_eq!(
            link(rp, vec![bp.clone(), bp], 2, false)["issues"][0]["kind"],
            "ambiguous"
        );
    }
}
