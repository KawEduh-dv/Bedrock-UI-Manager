use base64::{engine::general_purpose::STANDARD as B64, Engine};
use bedrock_ui_manager_rust::{
    home,
    storage::{hash, path_string, Store},
};
use serde_json::json;
use std::{fs, io::Cursor};
#[test]
fn legacy_and_malformed_recent_rows_do_not_panic() {
    let d = tempfile::tempdir().unwrap();
    let rows = home::recent_entries(
        &[
            json!("missing.json"),
            json!(null),
            json!({"path":"missing.json","thumbnail":""}),
        ],
        d.path(),
    );
    assert_eq!(rows.len(), 3);
    assert!(rows
        .iter()
        .all(|r| r.is_object() && r["imageIssues"].as_array().unwrap().len() >= 2));
}
fn image(format: image::ImageFormat) -> (String, Vec<u8>) {
    let mut b = Cursor::new(vec![]);
    image::DynamicImage::ImageRgba8(image::RgbaImage::from_pixel(
        4,
        4,
        image::Rgba([20, 150, 40, 255]),
    ))
    .write_to(&mut b, format)
    .unwrap();
    let b = b.into_inner();
    (
        format!(
            "data:image/{};base64,{}",
            if format == image::ImageFormat::WebP {
                "webp"
            } else {
                "png"
            },
            B64.encode(&b)
        ),
        b,
    )
}
#[test]
fn png_and_webp_snapshots_are_accepted_and_keep_their_real_extension() {
    for format in [image::ImageFormat::Png, image::ImageFormat::WebP] {
        let (data, bytes) = image(format);
        let (result, extension) = home::thumbnail(&data).unwrap();
        assert_eq!(result, bytes);
        assert_eq!(
            extension,
            if format == image::ImageFormat::WebP {
                "webp"
            } else {
                "png"
            }
        );
    }
}
#[test]
fn false_mime_and_invalid_images_are_rejected() {
    let (data, _) = image(image::ImageFormat::WebP);
    assert!(home::thumbnail(&data.replace("image/webp", "image/png")).is_err());
    assert!(home::thumbnail("data:image/png;base64,bm90LWltYWdl").is_err());
    assert!(home::thumbnail("file:///private/file.png").is_err());
}
#[test]
fn reopening_recent_file_preserves_thumbnail_and_metadata() {
    let d = tempfile::tempdir().unwrap();
    let file = d.path().join("screen.json");
    fs::write(&file, "{}").unwrap();
    let mut store = Store::new(d.path().join("data")).unwrap();
    let (data, _) = image(image::ImageFormat::Png);
    store.recents =
        vec![json!({"path":path_string(&file),"thumbnail":data,"pack":{"name":"Pack"}})];
    store.record(&file).unwrap();
    assert_eq!(store.recents[0]["thumbnail"], data);
    assert_eq!(store.recents[0]["pack"]["name"], "Pack");
    assert!(store.recents[0]["opened"].is_string());
}
#[test]
fn cache_pack_icon_and_localized_name_are_loaded_from_the_correct_project() {
    let d = tempfile::tempdir().unwrap();
    let file = d.path().join("ui/screen.json");
    fs::create_dir_all(file.parent().unwrap()).unwrap();
    fs::write(&file, "{}").unwrap();
    fs::write(
        d.path().join("manifest.json"),
        r#"{"header":{"name":"pack.name","uuid":"pack"}}"#,
    )
    .unwrap();
    fs::create_dir_all(d.path().join("texts")).unwrap();
    fs::write(
        d.path().join("texts/pt_BR.lang"),
        "pack.name=Projeto correto",
    )
    .unwrap();
    let (_, bytes) = image(image::ImageFormat::Png);
    fs::write(d.path().join("pack_icon.png"), &bytes).unwrap();
    let data = d.path().join("data");
    fs::create_dir_all(data.join("thumbnails")).unwrap();
    let p = path_string(&file);
    fs::write(
        data.join("thumbnails")
            .join(format!("{}.png", hash(p.as_bytes()))),
        bytes,
    )
    .unwrap();
    let rows = home::recent_entries(&[json!({"path":p,"name":"screen"})], &data);
    assert!(rows[0]["thumbnail"]
        .as_str()
        .unwrap()
        .starts_with("data:image/png"));
    assert!(rows[0]["pack"]["icon"]
        .as_str()
        .unwrap()
        .starts_with("data:image/png"));
    assert_eq!(rows[0]["pack"]["names"]["pt_BR"], "Projeto correto");
}
#[test]
fn missing_project_and_thumbnail_have_accessible_diagnostics() {
    let d = tempfile::tempdir().unwrap();
    let rows = home::recent_entries(
        &[
            json!({"path":path_string(&d.path().join("missing.json")),"thumbnail":"https://wrong-project.test/image.png"}),
        ],
        d.path(),
    );
    assert_eq!(rows[0]["exists"], false);
    assert!(rows[0]["imageIssues"].as_array().unwrap().len() >= 2);
    assert!(rows[0]["thumbnail"].is_null());
}
