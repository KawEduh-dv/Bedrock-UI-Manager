use bedrock_ui_manager_rust::storage::{canonical, Store};
use std::fs;
#[test]
fn parallel_index_matches_serial_order_bytes_and_encoding() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = Store::new(dir.path().join("profile")).unwrap();
    let mut paths = vec![];
    for n in 0..129 {
        let file = dir.path().join(format!("{n}.json"));
        let bytes = if n == 2 {
            vec![255, 254, b'{', 0, b'}', 0]
        } else {
            format!("{{\"index\":{n}}}").into_bytes()
        };
        fs::write(&file, bytes).unwrap();
        let file = canonical(file).unwrap();
        store.allowed.insert(file.clone());
        paths.push(file);
    }
    let before = store.index_rows(&paths, false, 1).unwrap();
    for workers in [2, 4, 8] {
        assert_eq!(store.index_rows(&paths, false, workers).unwrap(), before);
    }
    assert_eq!(before[2]["encoding"], "utf-16le");
}
#[test]
fn missing_files_partial_mode_and_unauthorized_entries_match_serial() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = Store::new(dir.path().join("profile")).unwrap();
    let file = dir.path().join("allowed.json");
    fs::write(&file, "{}").unwrap();
    let file = canonical(file).unwrap();
    store.allowed.insert(file.clone());
    let missing = dir.path().join("missing.json");
    store.allowed.insert(missing.clone());
    let denied = dir.path().join("private.json");
    fs::write(&denied, "secret").unwrap();
    let files = vec![file, missing, denied];
    assert!(store.index_rows(&files, false, 4).is_err());
    let serial = store.index_rows(&files, true, 1).unwrap();
    assert_eq!(serial.len(), 2);
    assert_eq!(serial[1]["exists"], false);
    assert_eq!(store.index_rows(&files, true, 4).unwrap(), serial);
    assert!(store.index_rows(&[], true, 4).unwrap().is_empty());
}
#[cfg(windows)]
#[test]
fn replaced_symlink_does_not_bypass_physical_authorization() {
    use std::os::windows::fs::symlink_file;
    let dir = tempfile::tempdir().unwrap();
    let mut store = Store::new(dir.path().join("profile")).unwrap();
    let file = dir.path().join("approved.json");
    fs::write(&file, "{}").unwrap();
    let approved = canonical(&file).unwrap();
    store.allowed.insert(approved.clone());
    let secret = dir.path().join("not-approved.json");
    fs::write(&secret, "private").unwrap();
    fs::remove_file(&file).unwrap();
    if symlink_file(&secret, &file).is_err() {
        return;
    }
    assert!(store.index_rows(&[approved], false, 4).is_err());
}
