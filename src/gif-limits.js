export const gifLimits = Object.freeze({
  dimension: 4096,
  frames: 3600,
  fps: 60,
  pixels: 2_000_000_000,
  bytes: 32 * 1024 * 1024,
});
export function validateGif({ width, height, fps = 12, count = 1 }) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > gifLimits.dimension ||
    height > gifLimits.dimension ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > gifLimits.frames ||
    width * height * count > gifLimits.pixels ||
    !Number.isInteger(fps) ||
    fps < 1 ||
    fps > gifLimits.fps
  )
    throw Error(
      'GIF fora dos limites de exportação: 4096 px, 3600 quadros, 60 FPS e 2 bilhões de pixels processados.',
    );
}
