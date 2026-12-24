use crate::storage::Result;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use image::{Delay, Frame};
use serde_json::{json, Value};
use std::io::Cursor;
/// Encode the final pixels before asking the user where to save them.
pub fn encode(request: &Value) -> Result<Value> {
    let frames = request["frames"]
        .as_array()
        .filter(|f| !f.is_empty() && f.len() <= 90)
        .ok_or("Escolha de 1 a 90 quadros.")?;
    let delay = request["delayMs"].as_u64().unwrap_or(700).clamp(50, 10000) as u16;
    let mut decoded = vec![];
    let mut size = None;
    let mut pixels = 0u64;
    let mut encoded_bytes = 0;
    for frame in frames {
        let text = frame.as_str().ok_or("Quadro inválido.")?;
        encoded_bytes += text.len();
        if encoded_bytes > 96 * 1024 * 1024 {
            return Err("Quadros comprimidos excedem 96 MiB.".into());
        }
        let bytes = B64
            .decode(
                text.strip_prefix("data:image/png;base64,")
                    .ok_or("Quadros precisam de PNG.")?,
            )
            .map_err(|e| e.to_string())?;
        let dims = image::ImageReader::with_format(Cursor::new(&bytes), image::ImageFormat::Png)
            .into_dimensions()
            .map_err(|e| e.to_string())?;
        pixels += u64::from(dims.0) * u64::from(dims.1);
        if dims.0 == 0 || dims.1 == 0 || pixels > 32 * 1024 * 1024 {
            return Err(
                "Animação excede 32 megapixels somando todos os quadros; reduza escala ou opções."
                    .into(),
            );
        }
        if size.is_some_and(|s| s != dims) {
            return Err("Todos os quadros precisam ter as mesmas dimensões.".into());
        }
        size = Some(dims);
        decoded.push(
            image::load_from_memory_with_format(&bytes, image::ImageFormat::Png)
                .map_err(|e| e.to_string())?
                .into_rgba8(),
        );
    }
    let (width, height) = size.ok_or("Animação vazia.")?;
    let mut output = vec![];
    let (mime, extension) = match request["format"].as_str() {
        Some("gif") => {
            let mut encoder = image::codecs::gif::GifEncoder::new_with_speed(&mut output, 10);
            encoder
                .set_repeat(image::codecs::gif::Repeat::Infinite)
                .map_err(|e| e.to_string())?;
            encoder
                .encode_frames(decoded.into_iter().map(|pixels| {
                    Frame::from_parts(
                        pixels,
                        0,
                        0,
                        Delay::from_numer_denom_ms(u32::from(delay), 1),
                    )
                }))
                .map_err(|e| e.to_string())?;
            ("image/gif", "gif")
        }
        Some("apng") => {
            let mut encoder = png::Encoder::new(&mut output, width, height);
            encoder.set_color(png::ColorType::Rgba);
            encoder.set_depth(png::BitDepth::Eight);
            encoder
                .set_animated(decoded.len() as u32, 0)
                .map_err(|e| e.to_string())?;
            encoder
                .set_frame_delay(delay, 1000)
                .map_err(|e| e.to_string())?;
            encoder
                .set_blend_op(png::BlendOp::Source)
                .map_err(|e| e.to_string())?;
            let mut writer = encoder.write_header().map_err(|e| e.to_string())?;
            for frame in decoded {
                writer
                    .write_image_data(frame.as_raw())
                    .map_err(|e| e.to_string())?;
            }
            writer.finish().map_err(|e| e.to_string())?;
            ("image/png", "apng")
        }
        _ => return Err("Formato animado não suportado. Use GIF ou APNG.".into()),
    };
    if output.len() > 48 * 1024 * 1024 {
        return Err("Animação exportada excede 48 MiB.".into());
    }
    Ok(
        json!({"data":format!("data:{mime};base64,{}",B64.encode(&output)),"extension":extension,"width":width,"height":height,"frames":frames.len(),"delayMs":delay,"bytes":output.len()}),
    )
}
