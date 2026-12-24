import { paintOutside } from './paint-culling.js';
import { drawStructureGuides } from './structure-guides.js';
import { nativeHoverPanels, drawNativeHover } from './native-hover.js';
import {
  imageMatrix,
  imagePoint,
  imageFit,
  effectiveImageMode,
  imageRegion,
  imageTiles,
  tiledImagePoint,
  tilePattern,
} from './image-fit.js';
import { previewCoordinates } from './coordinates.js';
import { renderQuality } from './quality.js';
import { drawNative } from './native-preview.js';
import { candidatesAt } from './geometry.js';
import { supported } from './validation.js';
import { nineSlices } from './nineslice.js';
import {
  textStyle,
  visibleTextLines,
  labelAlignment,
  drawFormattedLine,
  centeredTextBaseline,
  PREVIEW_FONT_DEFAULT,
} from './text.js';
import { clippedRect } from './preview-state.js';
function rgb(value, fallback) {
  return Array.isArray(value)
    ? `rgb(${value
        .slice(0, 3)
        .map(n => Math.round(Math.max(0, Math.min(1, Number(n) || 0)) * 255))
        .join(',')})`
    : fallback;
}
// Vanilla hotbar: textures/ui/hotbar_0 to hotbar_8.
const HOTBAR_SLOTS = 9;
// Renderers that paint at their own offsets whatever their size (hud_screen gives
// hotbar_slots_renderer a width of 0 so it does not count in "100%c").
const paintsBeyondNode = new Set(['hotbar_slots_renderer']);
export class Preview {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.assets = assets;
    this.items = [];
    this.tints = new WeakMap();
    this.pixels = new WeakMap();
  }
  customTextures(n) {
    if (n.previewItem) return [n.previewItem.texture];
    if (this.entityStudio?.handles(n)) return [this.entityStudio.texture(n)];
    if (['hud_player_renderer', 'live_player_renderer'].includes(n.value.renderer))
      return ['textures/entity/steve'];
    if (n.value.renderer === 'mob_effects_renderer')
      return Array.isArray(n.vars['#preview_effect_textures']) ? n.vars['#preview_effect_textures'] : [];
    const names = {
      heart_renderer: ['heart_background', 'heart', 'heart_half'],
      hunger_renderer: ['hunger_background', 'hunger_full', 'hunger_half'],
      armor_renderer: ['armor_empty', 'armor_full', 'armor_half'],
      horse_jump_renderer: ['horse_jump_empty', 'horse_jump_full'],
      hotbar_slots_renderer: Array.from({ length: HOTBAR_SLOTS }, (_, i) => 'hotbar_' + i),
    };
    return (names[n.value.renderer] || []).map(s => 'textures/ui/' + s);
  }
  custom(ctx, n) {
    if (n.previewItem) {
      const item = n.previewItem,
        img = this.assets.images.get(item.texture);
      if (img?.naturalWidth) {
        ctx.drawImage(img, n.x, n.y, n.w, n.h);
        if (item.count > 1) {
          ctx.font = '8px ' + PREVIEW_FONT_DEFAULT;
          ctx.textAlign = 'right';
          ctx.fillStyle = 'black';
          ctx.fillText(String(item.count), n.x + n.w + 1, n.y + n.h + 1);
          ctx.fillStyle = 'white';
          ctx.fillText(String(item.count), n.x + n.w, n.y + n.h);
        }
        if (item.locked) {
          ctx.fillStyle = '#1119';
          ctx.fillRect(n.x, n.y, n.w, n.h);
        }
      }
      return;
    }
    if (this.entityStudio?.draw(ctx, n)) return;
    const paths = this.customTextures(n);
    if (!paths.length) {
      drawNative(ctx, n);
      return;
    }
    if (['hud_player_renderer', 'live_player_renderer'].includes(n.value.renderer)) {
      const img = this.assets.images.get(paths[0]);
      if (img?.naturalWidth) {
        const scale = n.value.renderer === 'live_player_renderer' ? Math.min(n.w / 16, n.h / 32) : 1,
          ox = n.x + (n.w - 16 * scale) / 2,
          oy = n.y + (n.h - 32 * scale) / 2;
        const parts = [
          [8, 8, 8, 8, 4, 0, 8, 8],
          [20, 20, 8, 12, 4, 8, 8, 12],
          [44, 20, 4, 12, 0, 8, 4, 12],
          [44, 20, 4, 12, 12, 8, 4, 12],
          [4, 20, 4, 12, 4, 20, 4, 12],
          [4, 20, 4, 12, 8, 20, 4, 12],
        ];
        for (const [sx, sy, sw, sh, x, y, w, h] of parts)
          ctx.drawImage(img, sx, sy, sw, sh, ox + x * scale, oy + y * scale, w * scale, h * scale);
      }
      return;
    }
    if (n.value.renderer === 'mob_effects_renderer') {
      paths.slice(0, 8).forEach((path, i) => {
        const img = this.assets.images.get(path);
        const x = n.x + n.w - 27 - i * 26,
          y = n.y;
        ctx.fillStyle = '#202020bb';
        ctx.fillRect(x - 2, y - 2, 24, 24);
        if (img?.naturalWidth) ctx.drawImage(img, x, y, 20, 20);
      });
      return;
    }
    if (n.value.renderer === 'hotbar_slots_renderer') {
      // hud_screen: "this control paints the slots itself at absolute offsets", one 20x22 slot
      // per item of the sibling grid, left to right from the control's own position.
      const grid = n.parent?.kids?.find(k => k !== n && k.value.type === 'grid'),
        count = Math.min(HOTBAR_SLOTS, grid?.kids?.length || HOTBAR_SLOTS);
      for (let i = 0; i < count; i++) {
        const img = this.assets.images.get(paths[i]);
        if (img?.naturalWidth) ctx.drawImage(img, n.x + i * 20, n.y, 20, 22);
      }
      return;
    }
    if (n.value.renderer === 'horse_jump_renderer') {
      if (!n.vars['#preview_jump_visible']) return;
      const progress = Math.max(0, Math.min(1, Number(n.vars['#preview_jump_progress']) || 0)),
        width = Math.max(20, n.w);
      paths.forEach((path, i) => {
        const img = this.assets.images.get(path);
        if (img?.naturalWidth)
          ctx.drawImage(
            img,
            0,
            0,
            img.naturalWidth * (i ? progress : 1),
            img.naturalHeight,
            n.x,
            n.y,
            width * (i ? progress : 1),
            5,
          );
      });
      return;
    }
    const key = { heart_renderer: '#health', hunger_renderer: '#hunger', armor_renderer: '#armor' }[
      n.value.renderer
    ];
    const amount = Math.max(0, Math.min(20, Number(n.vars[key]) || 0)),
      reverse = n.value.renderer === 'hunger_renderer';
    for (let i = 0; i < 10; i++) {
      const x = n.x + (reverse ? -i * 8 : i * 8),
        y = n.y - (n.value.renderer === 'armor_renderer' ? 10 : 0);
      for (const index of [0, amount > i * 2 ? (amount >= i * 2 + 2 ? 1 : 2) : -1]) {
        const img = this.assets.images.get(paths[index]);
        if (img?.naturalWidth) ctx.drawImage(img, x, y, 9, 9);
      }
    }
  }
  // grayscale (wiki: "Render image in black and white") is applied before the
  // color multiply; the order in the game is not confirmed.
  tint(img, color, grayscale = false) {
    const plain = !Array.isArray(color) || color.slice(0, 3).every(v => v === 1);
    if (plain && !grayscale) return img;
    let cache = this.tints.get(img);
    if (!cache) {
      cache = new Map();
      this.tints.set(img, cache);
    }
    const key = JSON.stringify([plain ? null : color.slice(0, 3), grayscale]);
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    if (grayscale) ctx.filter = 'grayscale(1)';
    ctx.drawImage(img, 0, 0);
    ctx.filter = 'none';
    if (!plain) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = rgb(color, 'white');
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(img, 0, 0);
    }
    if (cache.size >= 32) cache.delete(cache.keys().next().value);
    cache.set(key, c);
    return c;
  }
  draw(result, options) {
    const { width, height, zoom, grid, debug, selected, clean } = options;
    this.options = options;
    this.items = result.items;
    this.hasNativeHover = this.items.some(n => n.value.renderer === 'hover_text_renderer');
    let pixelRatio = options.pixelRatio ?? devicePixelRatio;
    if (options.maxBackingPixels)
      pixelRatio = Math.min(
        pixelRatio,
        Math.sqrt(options.maxBackingPixels / Math.max(1, width * height * zoom * zoom)),
      );
    if (options.maxBackingSide)
      pixelRatio = Math.min(pixelRatio, options.maxBackingSide / Math.max(1, width * zoom, height * zoom));
    const quality = renderQuality(options.quality || 'auto', zoom, pixelRatio);
    const c = this.canvas,
      pixelWidth = Math.round(width * zoom * pixelRatio),
      pixelHeight = Math.round(height * zoom * pixelRatio);
    c.style.imageRendering = options.quality === 'high' ? 'auto' : 'pixelated';
    if (c.width !== pixelWidth) {
      c.width = pixelWidth;
      this.backingStoreResizes = (this.backingStoreResizes || 0) + 1;
    }
    if (c.height !== pixelHeight) {
      c.height = pixelHeight;
      this.backingStoreResizes = (this.backingStoreResizes || 0) + 1;
    }
    c.style.width = width * zoom + 'px';
    c.style.height = height * zoom + 'px';
    const ctx = c.getContext('2d');
    // Reset drawing state and clear pixels without resetting unchanged canvas dimensions.
    // The fallback retains compatibility with older external browser runtimes.
    if (typeof ctx.reset === 'function') ctx.reset();
    else c.width = c.width;
    ctx.setTransform(...this.coordinates().drawing);
    ctx.imageSmoothingEnabled = quality.smooth;
    ctx.imageSmoothingQuality = 'high';
    if (!options.transparent) {
      ctx.fillStyle = '#1c2632';
      ctx.fillRect(0, 0, width, height);
    }
    if (grid && !clean) {
      ctx.strokeStyle = '#ffffff0b';
      ctx.lineWidth = 1 / zoom;
      ctx.beginPath();
      for (let x = 0; x < width; x += 8) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y < height; y += 8) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    }
    this.drawn = 0;
    this.culled = 0;
    for (const n of this.items) {
      if (n.hidden || n.stateHidden || n.editorHidden) continue;
      if (options.culling !== false && !debug && paintOutside(n, width, height)) {
        this.culled++;
        continue;
      }
      this.drawn++;
      const v = n.value;
      ctx.save();
      ctx.globalAlpha = n.alpha;
      if (
        quality.pixel &&
        !(
          v.type === 'image' &&
          (v.nineslice_size ?? this.assets.textureMetadata(v.texture).nineslice_size) !== undefined
        )
      )
        ctx.translate(
          (Math.round(n.x * quality.scale) - n.x * quality.scale) / quality.scale,
          (Math.round(n.y * quality.scale) - n.y * quality.scale) / quality.scale,
        );
      if (n.clip) {
        ctx.beginPath();
        ctx.rect(n.clip.x, n.clip.y, n.clip.w, n.clip.h);
        ctx.clip();
      }
      if (
        n.alpha <= 0 ||
        ((n.w <= 0 || n.h <= 0) && !(v.type === 'custom' && paintsBeyondNode.has(v.renderer)))
      ) {
        ctx.restore();
        continue;
      }
      if (v.type === 'image') ctx.transform(...imageMatrix(n));
      if (v.type === 'image') {
        if (v.clip_ratio !== undefined) {
          const r = clippedRect(n);
          ctx.beginPath();
          ctx.rect(r.x, r.y, r.w, r.h);
          ctx.clip();
        }
        if (!v.texture) {
          ctx.restore();
          continue;
        }
        const img = this.assets.images.get(v.texture);
        if (img?.complete && img.naturalWidth) {
          ctx.imageSmoothingEnabled = v.bilinear === true;
          const bitmap = this.tint(img, v.color, v.grayscale === true),
            metadata = this.assets.textureMetadata(v.texture);
          const border = v.nineslice_size ?? metadata.nineslice_size;
          const hasUV = Array.isArray(v.uv) && v.uv.length === 2;
          const region =
            hasUV && Array.isArray(v.uv_size) && v.uv_size.length === 2
              ? v.uv_size
              : [img.naturalWidth, img.naturalHeight];
          const slices =
            border !== undefined
              ? nineSlices(
                  Number(region[0]),
                  Number(region[1]),
                  n.w,
                  n.h,
                  border,
                  v.base_size || (hasUV ? region : metadata.base_size),
                )
              : null;
          if (Array.isArray(v.color) && typeof v.color[3] === 'number') ctx.globalAlpha *= v.color[3];
          if (slices) {
            ctx.imageSmoothingEnabled = false;
            const snap = value => Math.round(value * quality.scale) / quality.scale;
            for (const s of slices) {
              const x = snap(n.x + s.dx),
                y = snap(n.y + s.dy),
                right = snap(n.x + s.dx + s.dw),
                bottom = snap(n.y + s.dy + s.dh);
              if (right > x && bottom > y)
                ctx.drawImage(
                  bitmap,
                  (hasUV ? Number(v.uv[0]) || 0 : 0) + s.sx,
                  (hasUV ? Number(v.uv[1]) || 0 : 0) + s.sy,
                  s.sw,
                  s.sh,
                  x,
                  y,
                  right - x,
                  bottom - y,
                );
            }
          } else if (imageTiles(v)) {
            ctx.translate(n.x, n.y);
            ctx.fillStyle = tilePattern(
              ctx,
              bitmap,
              v,
              imageRegion(v, img.naturalWidth, img.naturalHeight),
              n.w,
              n.h,
            );
            ctx.fillRect(0, 0, n.w, n.h);
          } else {
            const source = imageRegion(v, img.naturalWidth, img.naturalHeight),
              mode = effectiveImageMode(v),
              fit = imageFit(n.w, n.h, source.w, source.h, mode);
            if (mode === 'cover') {
              ctx.beginPath();
              ctx.rect(n.x, n.y, n.w, n.h);
              ctx.clip();
            }
            ctx.drawImage(
              bitmap,
              source.x,
              source.y,
              source.w,
              source.h,
              n.x + fit.x,
              n.y + fit.y,
              fit.w,
              fit.h,
            );
          }
        } else {
          const status = this.assets.imageStatus.get(v.texture);
          if (!status || status.state === 'loading' || status.state === 'unresolved') {
            ctx.fillStyle = '#7d879333';
            ctx.fillRect(n.x, n.y, n.w, n.h);
            ctx.restore();
            continue;
          }
          const tile = this.missingTile || document.createElement('canvas');
          if (!this.missingTile) {
            tile.width = tile.height = 8;
            const tc = tile.getContext('2d');
            tc.fillStyle = '#050505';
            tc.fillRect(0, 0, 8, 8);
            tc.fillStyle = '#e000e0';
            tc.fillRect(0, 0, 4, 4);
            tc.fillRect(4, 4, 4, 4);
            this.missingTile = tile;
          }
          ctx.fillStyle = ctx.createPattern(tile, 'repeat');
          ctx.translate(n.x, n.y);
          ctx.fillRect(0, 0, n.w, n.h);
        }
      } else if (v.type === 'label') {
        if (!debug && /^[#$]/.test(String(v.text || ''))) {
          ctx.restore();
          continue;
        }
        // No clip to the label's own box: what does not fit the height ends in an ellipsis, and
        // only clips_children of an ancestor cuts the text.
        // locked_color and locked_alpha apply when a parent has enabled: false (wiki, label).
        const locked = n.parent?.value?.enabled === false;
        if (locked && typeof v.locked_alpha === 'number') {
          const own = typeof v.alpha === 'number' ? Math.max(0, Math.min(1, v.alpha)) : 1;
          ctx.globalAlpha = (own > 0 ? n.alpha / own : 0) * Math.max(0, Math.min(1, v.locked_alpha));
        }
        const style = textStyle(v);
        ctx.font = style.font;
        ctx.textAlign = labelAlignment(v);
        ctx.textBaseline = 'alphabetic';
        const tx = ctx.textAlign === 'left' ? n.x : ctx.textAlign === 'right' ? n.x + n.w : n.x + n.w / 2;
        const lines = visibleTextLines(v, n.w, n.h);
        lines.forEach((line, i) => {
          const y =
            (lines.length > 1 ? n.y + style.lineHeight * (i + 0.5) : n.y + n.h / 2) +
            centeredTextBaseline(ctx, style.font);
          drawFormattedLine(ctx, line, tx, y, {
            align: ctx.textAlign,
            color: rgb(locked && Array.isArray(v.locked_color) ? v.locked_color : v.color, '#ffffff'),
            shadow: v.shadow,
          });
        });
      } else if (v.type === 'custom') {
        this.custom(ctx, n);
      } else if (
        // Debug overlay only: a button without state controls paints nothing in the game.
        debug &&
        !clean &&
        v.type === 'button' &&
        !v.hover_control &&
        !v.default_control &&
        !v.pressed_control &&
        !n.kids?.some(k => k.value.type === 'image' || k.kids?.length)
      ) {
        ctx.fillStyle = '#425c52';
        ctx.fillRect(n.x, n.y, n.w, n.h);
        ctx.strokeStyle = '#9fbca9';
        ctx.strokeRect(n.x, n.y, n.w, n.h);
      } else if (!supported.has(v.type) && debug) {
        ctx.fillStyle = '#d6a35522';
        ctx.fillRect(n.x, n.y, n.w, n.h);
        ctx.strokeStyle = '#d6a355';
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(n.x, n.y, n.w, n.h);
      }
      ctx.restore();
      if (!clean && debug) {
        ctx.save();
        ctx.lineWidth = 1 / zoom;
        ctx.strokeStyle = selected === n.key ? '#62edb2' : '#9cb4dd66';
        ctx.strokeRect(n.x, n.y, n.w, n.h);
        if (selected === n.key) {
          ctx.fillStyle = '#62edb2';
          ctx.font = `${11 / zoom}px monospace`;
          const label = `${n.runtimeName || n.name.split('@')[0]} · ${Math.round(n.w)} × ${Math.round(n.h)}`;
          ctx.fillText(
            label,
            Math.max(2, Math.min(n.x, width - ctx.measureText(label).width - 2)),
            Math.max(12 / zoom, n.y - 5 / zoom),
          );
          ctx.fillRect(n.x + n.w - 3, n.y + n.h - 3, 6, 6);
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(n.parent.x + n.parent.w / 2, n.parent.y + n.parent.h / 2);
          ctx.lineTo(n.x + n.w / 2, n.y + n.h / 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    for (const n of this.items)
      if (
        n.value.type === 'slider' &&
        n.interaction.value !== undefined &&
        !n.hidden &&
        !n.stateHidden &&
        !n.editorHidden
      ) {
        ctx.save();
        if (n.clip) {
          ctx.beginPath();
          ctx.rect(n.clip.x, n.clip.y, n.clip.w, n.clip.h);
          ctx.clip();
        }
        const ratio = Math.max(0, Math.min(1, n.interaction.value)),
          x = n.x + ratio * Math.max(0, n.w - 8);
        ctx.fillStyle = '#6cc349';
        ctx.fillRect(n.x, n.y + n.h / 2 - 2, n.w * ratio, 4);
        ctx.fillStyle = '#d0d1d4';
        ctx.fillRect(x, n.y, 8, n.h);
        ctx.strokeStyle = '#171718';
        ctx.strokeRect(x, n.y, 8, n.h);
        ctx.restore();
      }
    this.structureGuidesDrawn =
      options.structureGuides && !clean && options.overlays !== false
        ? drawStructureGuides(ctx, this.items, zoom)
        : 0;
    this.nativeHoverPanels =
      options.overlays === false
        ? []
        : nativeHoverPanels(
            this.items,
            options.interactionStates || result.interactionStates,
            { x: 0, y: 0, w: width, h: height },
            this.pointer,
          );
    this.nativeHoverActive = this.nativeHoverPanels.length > 0;
    if (!clean && options.inspectMode && options.inspectMode !== 'visual') {
      ctx.save();
      ctx.lineWidth = 1 / zoom;
      for (const n of this.items) {
        const hidden = n.hidden || n.stateHidden || n.editorHidden || n.alpha <= 0;
        if (hidden && options.inspectMode !== 'invisible') continue;
        ctx.strokeStyle = hidden
          ? '#f095d9'
          : n.value.type === 'panel' || n.value.type === 'stack_panel' || n.value.type === 'grid'
            ? '#71b8ff88'
            : ['button', 'toggle'].includes(n.value.type)
              ? '#ffce65'
              : '#86d56288';
        ctx.setLineDash(hidden ? [3 / zoom, 3 / zoom] : []);
        ctx.strokeRect(n.x, n.y, n.w, n.h);
      }
      ctx.restore();
    }
    if (!clean && selected) {
      const n = this.items.find(n => n.key === selected);
      if (n && !n.editorHidden) {
        ctx.save();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3 / zoom;
        ctx.strokeRect(n.x, n.y, n.w, n.h);
        ctx.strokeStyle = '#69db43';
        ctx.lineWidth = 1 / zoom;
        ctx.strokeRect(n.x, n.y, n.w, n.h);
        if (options.inspectMode === 'layout') {
          ctx.fillStyle = '#fff';
          ctx.font = '9px monospace';
          ctx.fillText(
            'anchor_from: ' +
              (n.value.anchor_from || 'center') +
              ' / to: ' +
              (n.value.anchor_to || 'center') +
              ' · offset ' +
              JSON.stringify(n.value.offset || [0, 0]),
            n.x,
            Math.max(10, n.y - 6),
          );
          ctx.beginPath();
          ctx.moveTo(n.parent.x + n.parent.w / 2, n.parent.y + n.parent.h / 2);
          ctx.lineTo(n.x + n.w / 2, n.y + n.h / 2);
          ctx.stroke();
        }
        const r = 4 / zoom;
        for (const [x, y] of [
          [n.x, n.y],
          [n.x + n.w / 2, n.y],
          [n.x + n.w, n.y],
          [n.x + n.w, n.y + n.h / 2],
          [n.x + n.w, n.y + n.h],
          [n.x + n.w / 2, n.y + n.h],
          [n.x, n.y + n.h],
          [n.x, n.y + n.h / 2],
        ]) {
          ctx.fillStyle = '#fff';
          ctx.fillRect(x - r, y - r, r * 2, r * 2);
          ctx.strokeStyle = '#101010';
          ctx.strokeRect(x - r, y - r, r * 2, r * 2);
        }
        ctx.restore();
      }
    }
    drawNativeHover(ctx, this.nativeHoverPanels);
  }
  coordinates() {
    return previewCoordinates(this.canvas, this.options.width, this.options.height);
  }
  point(event) {
    return this.coordinates().fromClient(event);
  }
  painted(n, point) {
    point = imagePoint(n, point);
    const v = n.value;
    if (v.color?.[3] === 0) return false;
    if (v.type !== 'image') return true;
    const r = clippedRect(n);
    if (point.x < r.x || point.y < r.y || point.x >= r.x + r.w || point.y >= r.y + r.h) return false;
    const img = this.assets.images.get(v.texture);
    if (!img?.naturalWidth) return !!v.texture;
    let pixels = this.pixels.get(img);
    if (!pixels) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        this.pixels.set(img, pixels);
      } catch {
        return true;
      }
    }
    const source = imageRegion(v, img.naturalWidth, img.naturalHeight),
      metadata = this.assets.textureMetadata(v.texture),
      border = v.nineslice_size ?? metadata.nineslice_size;
    const fit = imageFit(n.w, n.h, source.w, source.h, effectiveImageMode(v));
    let x = ((point.x - n.x - fit.x) / fit.w) * source.w,
      y = ((point.y - n.y - fit.y) / fit.h) * source.h;
    if (border !== undefined) {
      const slices = nineSlices(source.w, source.h, n.w, n.h, border, v.base_size || metadata.base_size);
      const s = slices.find(
        s =>
          point.x - n.x >= s.dx &&
          point.x - n.x < s.dx + s.dw &&
          point.y - n.y >= s.dy &&
          point.y - n.y < s.dy + s.dh,
      );
      if (s) {
        x = s.sx + ((point.x - n.x - s.dx) / s.dw) * s.sw;
        y = s.sy + ((point.y - n.y - s.dy) / s.dh) * s.sh;
      }
    } else if (imageTiles(v)) {
      const tile = tiledImagePoint(v, point.x - n.x, point.y - n.y, source.w, source.h, n.w, n.h);
      if (!tile) return false;
      ({ x, y } = tile);
    } else if (
      point.x < n.x + fit.x ||
      point.x >= n.x + fit.x + fit.w ||
      point.y < n.y + fit.y ||
      point.y >= n.y + fit.y + fit.h
    )
      return false;
    x = Math.max(0, Math.min(img.naturalWidth - 1, Math.floor(source.x + x)));
    y = Math.max(0, Math.min(img.naturalHeight - 1, Math.floor(source.y + y)));
    return pixels[(y * img.naturalWidth + x) * 4 + 3] > 8;
  }
  candidates(point, options = {}) {
    return candidatesAt(this.items, point, {
      structural:
        this.structureMode ||
        ['structure', 'hitboxes', 'invisible', 'layout'].includes(this.options.inspectMode),
      invisible: this.options.inspectMode === 'invisible',
      components: this.components !== false,
      painted: (n, p) => this.painted(n, p),
      ...options,
    });
  }
  hit(point) {
    return this.candidates(point)[0];
  }
}
