//! Bounded orthographic renderer for Bedrock cube geometries and inventory shapes.
//! Uses the pack's geometry/UVs; no scripts, Molang, animations or GPU are executed.
use crate::storage::Result;
use image::{Rgba, RgbaImage};
use serde_json::{json, Value};
use std::{collections::HashMap, sync::Arc};
type V = [f32; 3];
#[derive(Clone)]
struct Face {
    vertices: [V; 4],
    uv: [[f32; 2]; 4],
    material: String,
}
fn number(v: &Value, default: f32) -> Result<f32> {
    match v.as_f64() {
        Some(n) if n.is_finite() && n.abs() <= 32768. => Ok(n as f32),
        None if v.is_null() => Ok(default),
        _ => Err("Número inválido na geometria.".into()),
    }
}
fn vector(v: &Value, default: V) -> Result<V> {
    if v.is_null() {
        return Ok(default);
    }
    let a = v
        .as_array()
        .filter(|a| a.len() == 3)
        .ok_or("Vetor 3D inválido.")?;
    Ok([number(&a[0], 0.)?, number(&a[1], 0.)?, number(&a[2], 0.)?])
}
fn rotate(mut p: V, pivot: V, rotation: V) -> V {
    for n in 0..3 {
        p[n] -= pivot[n];
    }
    // Bedrock bind-pose rotation: x1, then y1, then z1, in degrees.
    for (axis, angle) in rotation.iter().enumerate() {
        let (a, b) = match axis {
            0 => (1, 2),
            1 => (2, 0),
            _ => (0, 1),
        };
        let (s, c) = angle.to_radians().sin_cos();
        let x = p[a] * c - p[b] * s;
        let y = p[a] * s + p[b] * c;
        p[a] = x;
        p[b] = y;
    }
    for n in 0..3 {
        p[n] += pivot[n];
    }
    p
}
fn cross(a: V, b: V) -> V {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
fn subtract(a: V, b: V) -> V {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn uv(cube: &Value, face: &str, size: V) -> Result<Option<([[f32; 2]; 4], String)>> {
    let value = &cube["uv"];
    let mut rotation = 0;
    let mut material = face.to_owned();
    let (u, v, w, h) = if value.is_object() {
        let value = &value[face];
        if value.is_null() {
            return Ok(None);
        }
        if let Some(m) = value["material_instance"].as_str() {
            material = m.into();
        }
        rotation = value["uv_rotation"].as_i64().unwrap_or(0);
        if ![0, 90, 180, 270].contains(&rotation) {
            return Err("Rotação UV precisa de 0/90/180/270 graus.".into());
        }
        let default = match face {
            "up" | "down" => [size[0], size[2]],
            "east" | "west" => [size[2], size[1]],
            _ => [size[0], size[1]],
        };
        (
            number(&value["uv"][0], 0.)?,
            number(&value["uv"][1], 0.)?,
            number(&value["uv_size"][0], default[0])?,
            number(&value["uv_size"][1], default[1])?,
        )
    } else {
        let u = number(&value[0], 0.)?;
        let v = number(&value[1], 0.)?;
        let [x, y, z] = size;
        match face {
            "west" => (u, v + z, z, y),
            "north" => (u + z, v + z, x, y),
            "east" => (u + z + x, v + z, z, y),
            "south" => (u + z + x + z, v + z, x, y),
            "up" => (u + z, v, x, z),
            _ => (u + z + x, v, x, z),
        }
    };
    let mut points = [[u, v], [u + w, v], [u + w, v + h], [u, v + h]];
    if cube["mirror"] == true {
        points.swap(0, 1);
        points.swap(2, 3);
    }
    points.rotate_right((rotation / 90) as usize);
    Ok(Some((points, material)))
}
fn faces(model: &Value, visibility: &Value) -> Result<Vec<Face>> {
    let bones = model["bones"]
        .as_array()
        .filter(|a| a.len() <= 256)
        .ok_or("Geometria sem bones ou com mais de 256 bones.")?;
    let mut names = HashMap::new();
    for (n, bone) in bones.iter().enumerate() {
        let name = bone["name"].as_str().ok_or("Bone sem nome.")?;
        if names.insert(name, n).is_some() {
            return Err("Bones duplicados.".into());
        }
    }
    let mut result = vec![];
    let mut count = 0;
    for (index, bone) in bones.iter().enumerate() {
        let mut chain = vec![];
        let mut next = Some(index);
        let mut hidden = false;
        while let Some(n) = next {
            if chain.contains(&n) {
                return Err("Ciclo de parentesco na geometria.".into());
            }
            chain.push(n);
            let b = &bones[n];
            let name = b["name"].as_str().unwrap_or_default();
            if let Some(value) = visibility.get(name) {
                if value == false {
                    hidden = true;
                } else if !value.is_boolean() {
                    return Err("Visibilidade Molang requer estado de jogo; não pode ser deduzida estaticamente.".into());
                }
            }
            next = match b["parent"].as_str() {
                Some(p) => Some(*names.get(p).ok_or("Bone pai ausente.")?),
                None => None,
            };
        }
        if hidden {
            continue;
        }
        if !bone["poly_mesh"].is_null() {
            return Err(
                "poly_mesh ainda não é suportado; nenhuma forma substituta foi gerada.".into(),
            );
        }
        let empty = vec![];
        let cubes = bone["cubes"].as_array().unwrap_or(&empty);
        for cube in cubes {
            count += 1;
            if count > 512 {
                return Err("Modelo excede 512 cubos por ícone.".into());
            }
            let origin = vector(&cube["origin"], [0.; 3])?;
            let size = vector(&cube["size"], [0.; 3])?;
            if size.iter().any(|n| *n < 0.) {
                return Err("Dimensão negativa na geometria.".into());
            }
            let inflate = number(&cube["inflate"], number(&bone["inflate"], 0.)?)?;
            let [x, y, z] = [
                origin[0] - inflate,
                origin[1] - inflate,
                origin[2] - inflate,
            ];
            let [x1, y1, z1] = [
                origin[0] + size[0] + inflate,
                origin[1] + size[1] + inflate,
                origin[2] + size[2] + inflate,
            ];
            let pivot = vector(&cube["pivot"], [0.; 3])?;
            let rotation = vector(&cube["rotation"], [0.; 3])?;
            for (name, mut vertices) in [
                ("north", [[x, y1, z], [x1, y1, z], [x1, y, z], [x, y, z]]),
                (
                    "south",
                    [[x1, y1, z1], [x, y1, z1], [x, y, z1], [x1, y, z1]],
                ),
                ("west", [[x, y1, z1], [x, y1, z], [x, y, z], [x, y, z1]]),
                ("east", [[x1, y1, z], [x1, y1, z1], [x1, y, z1], [x1, y, z]]),
                ("up", [[x, y1, z1], [x1, y1, z1], [x1, y1, z], [x, y1, z]]),
                ("down", [[x, y, z], [x1, y, z], [x1, y, z1], [x, y, z1]]),
            ] {
                let mut uv_cube = cube.clone();
                if uv_cube["mirror"].is_null() {
                    uv_cube["mirror"] = bone["mirror"].clone();
                }
                let Some((uv, material)) = uv(&uv_cube, name, size)? else {
                    continue;
                };
                for point in &mut vertices {
                    *point = rotate(*point, pivot, rotation);
                    for n in &chain {
                        let b = &bones[*n];
                        *point = rotate(
                            *point,
                            vector(&b["pivot"], [0.; 3])?,
                            vector(&b["rotation"], [0.; 3])?,
                        );
                    }
                }
                result.push(Face {
                    vertices,
                    uv,
                    material,
                });
            }
        }
    }
    if result.is_empty() {
        return Err("Modelo sem faces visíveis.".into());
    }
    Ok(result)
}
pub fn render(
    model: &Value,
    visibility: &Value,
    texture: impl FnMut(&str) -> Result<RgbaImage>,
) -> Result<RgbaImage> {
    render_with_transform(model, visibility, &Value::Null, texture)
}
pub fn render_with_transform(
    model: &Value,
    visibility: &Value,
    transform: &Value,
    mut texture: impl FnMut(&str) -> Result<RgbaImage>,
) -> Result<RgbaImage> {
    let mut faces = faces(model, visibility)?;
    if !transform.is_null() {
        let scale = vector(&transform["scale"], [1.; 3])?;
        let mut scale_pivot = vector(&transform["scale_pivot"], [0.; 3])?;
        let rotation = vector(&transform["rotation"], [0.; 3])?;
        let mut rotation_pivot = vector(&transform["rotation_pivot"], [0.; 3])?;
        let translation = vector(&transform["translation"], [0.; 3])?;
        for n in 0..3 {
            scale_pivot[n] *= 16.;
            rotation_pivot[n] *= 16.;
        }
        scale_pivot[1] += 8.;
        rotation_pivot[1] += 8.;
        for face in &mut faces {
            for p in &mut face.vertices {
                for n in 0..3 {
                    p[n] = scale_pivot[n] + (p[n] - scale_pivot[n]) * scale[n];
                }
                *p = rotate(*p, rotation_pivot, rotation);
                for n in 0..3 {
                    p[n] += translation[n] * 16.;
                }
            }
        }
    }
    let width = number(&model["description"]["texture_width"], 16.)?;
    let height = number(&model["description"]["texture_height"], 16.)?;
    if width <= 0. || height <= 0. {
        return Err("Dimensões UV inválidas.".into());
    }
    let project = |p: V| {
        [
            (p[0] + p[2]) * 0.8660254,
            (p[0] - p[2]) * 0.5 - p[1],
            p[0] + p[1] - p[2],
        ]
    };
    let mut min: [f32; 2] = [-13.856407, -24.];
    let mut max: [f32; 2] = [13.856407, 8.];
    for f in &faces {
        for p in f.vertices {
            let p = project(p);
            for i in 0..2 {
                min[i] = min[i].min(p[i]);
                max[i] = max[i].max(p[i]);
            }
        }
    }
    let scale = (240. / (max[0] - min[0]).max(1.)).min(240. / (max[1] - min[1]).max(1.));
    let center = [(min[0] + max[0]) / 2., (min[1] + max[1]) / 2.];
    let screen = |p: V| {
        let p = project(p);
        [
            (p[0] - center[0]) * scale + 128.,
            (p[1] - center[1]) * scale + 128.,
            p[2],
        ]
    };
    faces.sort_by(|a, b| {
        let depth = |f: &Face| f.vertices.iter().map(|p| project(*p)[2]).sum::<f32>();
        depth(a).total_cmp(&depth(b))
    });
    let mut out = RgbaImage::new(256, 256);
    let mut depth = vec![f32::NEG_INFINITY; 256 * 256];
    let mut textures: HashMap<String, Arc<RgbaImage>> = HashMap::new();
    for face in faces {
        let tex = if let Some(t) = textures.get(&face.material) {
            t.clone()
        } else {
            let t = Arc::new(texture(&face.material)?);
            textures.insert(face.material.clone(), t.clone());
            t
        };
        if tex.width() == 0 || tex.height() == 0 {
            return Err("Textura vazia.".into());
        }
        let normal = cross(
            subtract(face.vertices[1], face.vertices[0]),
            subtract(face.vertices[2], face.vertices[0]),
        );
        let norm = (normal.iter().map(|n| n * n).sum::<f32>()).sqrt();
        let shade = if norm > 0. {
            (0.65 + (normal[1] - normal[2] * 0.4 + normal[0] * 0.2) / norm * 0.25).clamp(0.4, 1.)
        } else {
            1.
        };
        let points = face.vertices.map(screen);
        for indices in [[0, 1, 2], [0, 2, 3]] {
            let [a, b, c] = indices.map(|i| points[i]);
            let edge = |p: V, q: V, x: f32, y: f32| {
                (x - p[0]) * (q[1] - p[1]) - (y - p[1]) * (q[0] - p[0])
            };
            let area = edge(a, b, c[0], c[1]);
            if area.abs() < 0.001 {
                continue;
            }
            let minx = a[0].min(b[0]).min(c[0]).floor().clamp(0., 255.) as u32;
            let maxx = a[0].max(b[0]).max(c[0]).ceil().clamp(0., 255.) as u32;
            let miny = a[1].min(b[1]).min(c[1]).floor().clamp(0., 255.) as u32;
            let maxy = a[1].max(b[1]).max(c[1]).ceil().clamp(0., 255.) as u32;
            for y in miny..=maxy {
                for x in minx..=maxx {
                    let px = x as f32 + 0.5;
                    let py = y as f32 + 0.5;
                    let weights = [
                        edge(b, c, px, py) / area,
                        edge(c, a, px, py) / area,
                        edge(a, b, px, py) / area,
                    ];
                    if weights.iter().any(|w| *w < -0.00001) {
                        continue;
                    }
                    let z = weights[0] * a[2] + weights[1] * b[2] + weights[2] * c[2];
                    let index = (y * 256 + x) as usize;
                    if z < depth[index] - 0.00001 {
                        continue;
                    }
                    let mut uv = [0., 0.];
                    for n in 0..3 {
                        for (axis, value) in uv.iter_mut().enumerate() {
                            *value += weights[n] * face.uv[indices[n]][axis];
                        }
                    }
                    let u = (uv[0] / width * tex.width() as f32).floor() as i64;
                    let v = (uv[1] / height * tex.height() as f32).floor() as i64;
                    if u < 0 || v < 0 || u >= tex.width() as i64 || v >= tex.height() as i64 {
                        continue;
                    }
                    let pixel = tex.get_pixel(u as u32, v as u32);
                    if pixel[3] == 0 {
                        continue;
                    }
                    let old = out.get_pixel(x, y);
                    let alpha = pixel[3] as f32 / 255.;
                    let old_alpha = old[3] as f32 / 255.;
                    let combined = alpha + old_alpha * (1. - alpha);
                    let mut color = [0u8; 4];
                    for n in 0..3 {
                        color[n] = ((pixel[n] as f32 * shade * alpha
                            + old[n] as f32 * old_alpha * (1. - alpha))
                            / combined)
                            .round() as u8;
                    }
                    color[3] = (combined * 255.).round() as u8;
                    out.put_pixel(x, y, Rgba(color));
                    depth[index] = z;
                }
            }
        }
    }
    Ok(out)
}
pub fn builtin(shape: &str) -> Value {
    let boxes: Vec<(V, V)> = match shape {
        "slab" => vec![([-8., 0., -8.], [16., 8., 16.])],
        "stairs" => vec![
            ([-8., 0., -8.], [16., 8., 16.]),
            ([-8., 8., 0.], [16., 8., 8.]),
        ],
        "fence" => vec![
            ([-8., 0., -2.], [4., 16., 4.]),
            ([4., 0., -2.], [4., 16., 4.]),
            ([-4., 6., -1.5], [8., 3., 3.]),
            ([-4., 12., -1.5], [8., 3., 3.]),
        ],
        "wall" => vec![
            ([-4., 0., -4.], [8., 16., 8.]),
            ([-8., 0., -3.], [16., 13., 6.]),
        ],
        _ => vec![([-8., 0., -8.], [16., 16., 16.])],
    };
    let cubes:Vec<_>=boxes.iter().map(|(o,s)|{let [x,y,z]=*o;let[w,h,d]=*s;json!({"origin":o,"size":s,"uv":{"north":{"uv":[x+8.,16.-y-h],"uv_size":[w,h]},"south":{"uv":[x+8.,16.-y-h],"uv_size":[w,h]},"west":{"uv":[z+8.,16.-y-h],"uv_size":[d,h]},"east":{"uv":[z+8.,16.-y-h],"uv_size":[d,h]},"up":{"uv":[x+8.,z+8.],"uv_size":[w,d]},"down":{"uv":[x+8.,z+8.],"uv_size":[w,d]}}})}).collect();
    json!({"description":{"texture_width":16,"texture_height":16},"bones":[{"name":"root","cubes":cubes}]})
}
