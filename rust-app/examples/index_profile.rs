use bedrock_ui_manager_rust::storage::{canonical, Store};
use serde_json::{json, Value};
use std::{collections::BTreeSet, fs, path::PathBuf, time::Instant};
fn main() {
    let trace = std::env::args().nth(1).expect("trace JSON path");
    let trace: Value = serde_json::from_slice(&fs::read(trace).unwrap()).unwrap();
    let paths = trace["startupTrace"]["commands"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|row| row["name"] == "index")
        .flat_map(|row| row["paths"].as_array().into_iter().flatten())
        .filter_map(Value::as_str)
        .map(|s| canonical(PathBuf::from(s)).unwrap())
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect::<Vec<_>>();
    assert!(paths.len() > 100);
    let profile = tempfile::tempdir().unwrap();
    let mut store = Store::new(profile.path().into()).unwrap();
    store.allowed.extend(paths.clone());
    let expected = store.index_rows(&paths, false, 1).unwrap();
    let mut runs = vec![];
    for workers in [1, 2, 4, 8, 8, 4, 2, 1, 1, 4, 2, 8] {
        let start = Instant::now();
        let rows = store.index_rows(&paths, false, workers).unwrap();
        let elapsed = start.elapsed().as_secs_f64() * 1000.;
        assert_eq!(rows, expected);
        runs.push(json!({"workers":workers,"elapsedMs":elapsed,"files":rows.len()}));
    }
    println!(
        "{}",
        json!({"files":paths.len(),"scenario":"warm filesystem cache; interleaved worker counts; output equality checked against serial","runs":runs})
    );
}
