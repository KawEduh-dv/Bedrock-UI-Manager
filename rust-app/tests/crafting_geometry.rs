use bedrock_ui_manager_rust::crafting::geometry::{builtin, render};
use image::{Rgba, RgbaImage};
use serde_json::json;
fn texture() -> RgbaImage {
    RgbaImage::from_fn(16, 16, |x, y| {
        Rgba([
            if x < 8 { 200 } else { 20 },
            if y < 8 { 180 } else { 40 },
            80,
            255,
        ])
    })
}
fn opaque(i: &RgbaImage) -> usize {
    i.pixels().filter(|p| p[3] > 0).count()
}
#[test]
fn slab_stairs_and_fence_have_distinct_silhouettes() {
    let images: Vec<_> = ["cube", "slab", "stairs", "fence"]
        .iter()
        .map(|s| render(&builtin(s), &json!({}), |_| Ok(texture())).unwrap())
        .collect();
    assert!(opaque(&images[0]) > opaque(&images[1]));
    assert!(opaque(&images[0]) > opaque(&images[2]));
    assert!(opaque(&images[3]) < opaque(&images[2]));
    for i in 0..images.len() {
        for j in i + 1..images.len() {
            assert_ne!(images[i].as_raw(), images[j].as_raw());
        }
    }
}
#[test]
fn blockbench_cubes_uv_and_parent_rotation_are_rendered() {
    let mut model = json!({"description":{"texture_width":16,"texture_height":16},"bones":[{"name":"root","pivot":[0,8,0],"rotation":[0,0,0]},{"name":"child","parent":"root","cubes":[{"origin":[-6,1,-2],"size":[12,12,4],"uv":{"north":{"uv":[0,0],"uv_size":[16,16]},"east":{"uv":[0,0],"uv_size":[16,16]},"up":{"uv":[0,0],"uv_size":[16,16]}}}]}]});
    let a = render(&model, &json!({}), |_| Ok(texture())).unwrap();
    model["bones"][0]["rotation"] = json!([0, 45, 10]);
    let b = render(&model, &json!({}), |_| Ok(texture())).unwrap();
    assert!(opaque(&a) > 100);
    assert!(opaque(&b) > 100);
    assert_ne!(a.as_raw(), b.as_raw());
}
#[test]
fn uv_rotation_changes_the_sampled_orientation() {
    let mut model = builtin("cube");
    let a = render(&model, &json!({}), |_| Ok(texture())).unwrap();
    model["bones"][0]["cubes"][0]["uv"]["north"]["uv_rotation"] = json!(90);
    let b = render(&model, &json!({}), |_| Ok(texture())).unwrap();
    assert_ne!(a.as_raw(), b.as_raw());
}
#[test]
fn alpha_cutouts_are_not_filled_as_solid_blocks() {
    let a = render(&builtin("cube"), &json!({}), |_| Ok(texture())).unwrap();
    let b = render(&builtin("cube"), &json!({}), |_| {
        Ok(RgbaImage::from_fn(16, 16, |x, y| {
            if x > 4 && x < 12 && y > 4 && y < 12 {
                Rgba([0, 0, 0, 0])
            } else {
                Rgba([200, 100, 50, 255])
            }
        }))
    })
    .unwrap();
    assert!(opaque(&b) < opaque(&a));
}
#[test]
fn cycles_molang_and_unsupported_meshes_are_explicit_errors() {
    let mut m = builtin("cube");
    m["bones"][0]["parent"] = json!("root");
    assert!(render(&m, &json!({}), |_| Ok(texture())).is_err());
    assert!(
        render(&builtin("cube"), &json!({"root":"query.is_alive"}), |_| Ok(
            texture()
        ))
        .is_err()
    );
    let mut m = builtin("cube");
    m["bones"][0]["poly_mesh"] = json!({});
    assert!(render(&m, &json!({}), |_| Ok(texture())).is_err());
}
#[test]
fn visibility_removes_bones_instead_of_replacing_them() {
    assert!(render(&builtin("cube"), &json!({"root":false}), |_| Ok(texture())).is_err());
}

#[test]
fn static_block_transform_changes_geometry_without_mutating_source() {
    use bedrock_ui_manager_rust::crafting::geometry::render_with_transform;
    let model = builtin("stairs");
    let original = model.clone();
    let a = render(&model, &json!({}), |_| Ok(texture())).unwrap();
    let b = render_with_transform(
        &model,
        &json!({}),
        &json!({"rotation":[0,90,0],"scale":[0.8,1.,1.]}),
        |_| Ok(texture()),
    )
    .unwrap();
    assert_ne!(a.as_raw(), b.as_raw());
    assert_eq!(model, original);
}
