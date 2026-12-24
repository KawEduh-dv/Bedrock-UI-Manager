use base64::{engine::general_purpose::STANDARD as B64, Engine};
use bedrock_ui_manager_rust::crafting::animation;
use image::{AnimationDecoder, Rgba, RgbaImage};
use serde_json::json;
use std::io::Cursor;
fn frame(color: [u8; 4]) -> String {
    let pixels = RgbaImage::from_pixel(8, 8, Rgba(color));
    let mut bytes = Cursor::new(vec![]);
    image::DynamicImage::ImageRgba8(pixels)
        .write_to(&mut bytes, image::ImageFormat::Png)
        .unwrap();
    format!("data:image/png;base64,{}", B64.encode(bytes.into_inner()))
}
#[test]
fn gif_contains_all_frames_and_selected_timing() {
    let v = animation::encode(
        &json!({"format":"gif","delayMs":700,"frames":[frame([255,0,0,255]),frame([0,255,0,255])]}),
    )
    .unwrap();
    let bytes = B64
        .decode(v["data"].as_str().unwrap().split_once(',').unwrap().1)
        .unwrap();
    let decoder = image::codecs::gif::GifDecoder::new(Cursor::new(bytes)).unwrap();
    let frames = decoder.into_frames().collect_frames().unwrap();
    assert_eq!(frames.len(), 2);
    assert_eq!(frames[0].delay().numer_denom_ms(), (700, 1));
    assert_ne!(
        frames[0].buffer().get_pixel(0, 0),
        frames[1].buffer().get_pixel(0, 0)
    );
}
#[test]
fn apng_preserves_rgba_and_all_frames() {
    let v = animation::encode(
        &json!({"format":"apng","delayMs":800,"frames":[frame([255,0,0,128]),frame([0,255,0,0])]}),
    )
    .unwrap();
    let bytes = B64
        .decode(v["data"].as_str().unwrap().split_once(',').unwrap().1)
        .unwrap();
    let mut reader = png::Decoder::new(Cursor::new(bytes)).read_info().unwrap();
    assert_eq!(reader.info().animation_control.unwrap().num_frames, 2);
    let mut buffer = vec![0; reader.output_buffer_size().unwrap()];
    reader.next_frame(&mut buffer).unwrap();
    assert_eq!(&buffer[..4], &[255, 0, 0, 128]);
    reader.next_frame(&mut buffer).unwrap();
    assert_eq!(&buffer[..4], &[0, 255, 0, 0]);
}
#[test]
fn invalid_frames_and_unsupported_formats_fail() {
    assert!(animation::encode(&json!({"format":"mp4","frames":[frame([0,0,0,255])]})).is_err());
    assert!(animation::encode(&json!({"format":"gif","frames":[]})).is_err());
    assert!(animation::encode(&json!({"format":"gif","frames":["not-an-image"]})).is_err());
}
