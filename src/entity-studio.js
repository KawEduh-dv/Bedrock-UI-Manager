import { decodeImage } from './texture-failure.js';
import { playerGeometry, geometries, drawModel, mesh, entityRect } from './entity-model.js';
import { parseUI } from './model.js';
const entityRenderers = new Set([
  'hud_player_renderer',
  'live_player_renderer',
  'paper_doll_renderer',
  'live_horse_renderer',
  'horse_renderer',
  'actor_portrait_renderer',
]);
export class EntityStudio {
  constructor(preview, assets, change) {
    this.preview = preview;
    this.assets = assets;
    this.change = change;
    this.states = {
      player: {
        geometry: playerGeometry(),
        yaw: 180,
        pitch: 0,
        scale: 1,
        framing: 'native',
        pose: {},
        source: 'Modelo cúbico de jogador (editor)',
      },
      horse: {
        geometry: null,
        yaw: 180,
        pitch: 0,
        scale: 1,
        framing: 'native',
        pose: {},
        source: 'Carregando cavalo vanilla…',
      },
    };
    window.studio
      .entityDefaults()
      .then(data => {
        if (data.horse) {
          this.horseDefault = geometries(data.horse)[0];
          if (this.horseDefault.identifier === 'geometry.horse.v3')
            this.horseDefault = {
              ...this.horseDefault,
              bones: this.horseDefault.bones.map(b => ({
                ...b,
                neverRender: b.neverRender || /^(Saddle|Bit|Bridle|Reins|Bag|MuleEar)/.test(b.name),
              })),
            };
          this.states.horse.geometry = this.horseDefault;
          this.states.horse.source = data.source;
        } else this.states.horse.source = 'Geometria padrão indisponível: importe um modelo JSON.';
        this.change();
      })
      .catch(e => (this.states.horse.source = e.message));
  }
  kind(n) {
    return /horse/.test(n.value.renderer) ? 'horse' : 'player';
  }
  handles(n) {
    return entityRenderers.has(n.value.renderer);
  }
  tracksPointer(n) {
    return (
      this.handles(n) &&
      (typeof n.value.property_bag?.['#look_at_cursor'] === 'boolean'
        ? n.value.property_bag['#look_at_cursor']
        : n.value.renderer === 'live_horse_renderer')
    );
  }
  cursorAngles(n, pointer = this.pointer) {
    const r = this.bounds(n);
    return {
      yaw: Math.max(-50, Math.min(50, ((pointer.x - r.x - r.w / 2) / Math.max(1, r.w)) * 60)),
      pitch: Math.max(-25, Math.min(25, (-(pointer.y - r.y - r.h / 2) / Math.max(1, r.h)) * 30)),
    };
  }
  updatePointer(items, point) {
    const previous = this.pointer;
    this.pointer = point;
    return items.some(n => {
      if (!this.tracksPointer(n)) return false;
      if (!previous) return true;
      const before = this.cursorAngles(n, previous),
        after = this.cursorAngles(n, point);
      return before.yaw !== after.yaw || before.pitch !== after.pitch;
    });
  }
  texture(n) {
    return this.kind(n) === 'horse' ? 'textures/entity/horse2/horse_brown' : 'textures/entity/steve';
  }
  bounds(n) {
    return entityRect(n);
  }
  renderGeometry(state, img) {
    if (state.geometry?.identifier === 'editor.player' && img?.naturalWidth === img?.naturalHeight * 2)
      return {
        ...state.geometry,
        texture_height: 32,
        bones: state.geometry.bones.map(b => ({
          ...b,
          cubes: b.cubes?.map(c => ({
            ...c,
            uv: b.name === 'leftArm' ? [40, 16] : b.name === 'leftLeg' ? [0, 16] : c.uv,
          })),
        })),
      };
    return state.geometry;
  }
  draw(ctx, n) {
    if (!this.handles(n)) return false;
    const state = this.states[this.kind(n)],
      img = state.skin || this.assets.images.get(this.texture(n));
    if (state.geometry) {
      const bag = n.value.property_bag || {};
      let options = {
        ...state,
        framing:
          state.framing === 'native'
            ? n.value.renderer === 'paper_doll_renderer'
              ? 'fit'
              : 'width'
            : state.framing,
        clip: n.clip || false,
        scale: state.scale * (Number(bag['#model_scale']) || 1),
        yaw: Number.isFinite(bag['#model_rotation_y']) ? bag['#model_rotation_y'] : state.yaw,
        pitch: Number.isFinite(bag['#model_rotation_x']) ? bag['#model_rotation_x'] : state.pitch,
      };
      if (this.tracksPointer(n) && this.pointer) {
        options.fixedCamera = { yaw: options.yaw, pitch: options.pitch, pose: state.pose };
        const { yaw, pitch } = this.cursorAngles(n);
        options =
          this.kind(n) === 'player'
            ? { ...options, pose: { ...state.pose, head: [pitch, yaw, 0] } }
            : { ...options, yaw: options.yaw + yaw, pitch: options.pitch + pitch };
      }
      state.lastProjection = drawModel(ctx, this.renderGeometry(state, img), img, this.bounds(n), options);
    }
    return true;
  }
  async image(asset) {
    const img = new Image();
    img.src = asset.image;
    await decodeImage(img);
    return img;
  }
  open() {
    const dialog = document.createElement('dialog');
    dialog.className = 'symbol-browser';
    dialog.style.maxWidth = '780px';
    const title = document.createElement('h2');
    title.textContent = 'Modelos 3D · simulação local';
    const note = document.createElement('p');
    note.textContent =
      'Cubos, bones, pivôs e UV da geometria Bedrock. Iluminação/projeção aproximadas; não executa Molang, render controllers ou equipamentos do jogo. Configurações não alteram JSON UI.';
    dialog.append(title, note);
    const kind = document.createElement('select');
    kind.setAttribute('aria-label', 'Entidade da prévia');
    kind.append(new Option('Jogador', 'player'), new Option('Cavalo / modelo JSON', 'horse'));
    dialog.append(kind);
    const controls = document.createElement('div'),
      canvas = document.createElement('canvas');
    canvas.width = 420;
    canvas.height = 360;
    canvas.style.cssText = 'width:420px;height:360px;background:#20232a';
    dialog.append(controls, canvas);
    const draw = () => {
      const state = this.states[kind.value],
        ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 420, 360);
      const texture = kind.value === 'horse' ? 'textures/entity/horse2/horse_brown' : 'textures/entity/steve';
      this.assets.load(texture);
      if (state.geometry) {
        const img = state.skin || this.assets.images.get(texture);
        drawModel(ctx, this.renderGeometry(state, img), img, { x: 0, y: 0, w: 420, h: 360 }, state);
      }
      this.change();
    };
    dialog.addEventListener('close', this.assets.onImageChange(draw));
    const button = (text, callback) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.onclick = async () => {
        try {
          await callback();
        } catch (e) {
          status.textContent = e.message;
        }
      };
      return b;
    };
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    dialog.append(status);
    const refresh = () => {
      controls.replaceChildren();
      const state = this.states[kind.value];
      status.textContent = state.source;
      for (const [name, key, min, max, step] of [
        ['Rotação horizontal', 'yaw', -180, 180, 1],
        ['Rotação vertical', 'pitch', -90, 90, 1],
        ['Escala do modelo', 'scale', 0.1, 3, 0.05],
      ]) {
        const label = document.createElement('label'),
          input = document.createElement('input'),
          output = document.createElement('output');
        input.type = 'range';
        input.min = min;
        input.max = max;
        input.step = step;
        input.value = state[key];
        output.value = String(state[key]);
        input.setAttribute('aria-label', name);
        label.append(name, input, output);
        input.oninput = () => {
          state[key] = Number(input.value);
          output.value = input.value;
          draw();
        };
        controls.append(label, document.createElement('br'));
      }
      const framing = document.createElement('select');
      framing.setAttribute('aria-label', 'Enquadramento do modelo');
      for (const [label, value] of [
        ['Projeção pela largura · recorte dos ancestrais', 'native'],
        ['Modelo inteiro no viewport', 'contain'],
        ['Escala pela largura, com recorte', 'width'],
      ])
        framing.append(new Option(label, value));
      framing.value = state.framing || 'native';
      framing.onchange = () => {
        state.framing = framing.value;
        draw();
      };
      controls.append(framing);
      controls.append(
        button('Escolher skin PNG', async () => {
          const asset = await window.studio.entityAsset('skin');
          if (asset) {
            state.skin = await this.image(asset);
            state.skinName = asset.name;
            status.textContent = 'Skin: ' + asset.name;
            draw();
          }
        }),
        button('Escolher modelo JSON', async () => {
          const asset = await window.studio.entityAsset('model');
          if (!asset) return;
          const parsed = parseUI(asset.text);
          if (parsed.issues.length) throw Error('JSON de geometria inválido.');
          const models = geometries(parsed.data);
          models.forEach(m => {
            mesh(m);
            if ((m.bones || []).length > 512) throw Error('Limite de bones excedido.');
          });
          state.geometry = models[0];
          state.source = asset.name;
          state.models = models;
          refresh();
        }),
        button('Restaurar modelo e skin', () => {
          Object.assign(state, {
            geometry: kind.value === 'horse' ? this.horseDefault : playerGeometry(),
            skin: null,
            yaw: 180,
            pitch: 0,
            scale: 1,
            framing: 'native',
            pose: {},
            source: kind.value === 'horse' ? 'horse vanilla' : 'Jogador padrão',
          });
          refresh();
        }),
      );
      if (state.models?.length > 1) {
        const select = document.createElement('select');
        select.setAttribute('aria-label', 'Geometria do arquivo');
        state.models.forEach((m, i) => select.append(new Option(m.identifier || String(i), String(i))));
        select.onchange = () => {
          state.geometry = state.models[Number(select.value)];
          draw();
        };
        controls.append(select);
      }
      if (kind.value === 'player')
        controls.append(
          button('Modelo slim (braços de 3 pixels)', () => {
            state.geometry = playerGeometry(true);
            refresh();
          }),
        );
      if (state.geometry) {
        const bone = document.createElement('select');
        bone.setAttribute('aria-label', 'Bone da pose');
        (state.geometry.bones || []).forEach(b => bone.append(new Option(b.name, b.name)));
        const angle = document.createElement('input');
        angle.type = 'range';
        angle.min = -90;
        angle.max = 90;
        angle.value = 0;
        angle.setAttribute('aria-label', 'Pose do bone (eixo X)');
        angle.oninput = () => {
          state.pose[bone.value] = [Number(angle.value), 0, 0];
          draw();
        };
        controls.append(document.createElement('br'), 'Pose ', bone, angle);
      }
      draw();
    };
    kind.onchange = refresh;
    dialog.append(
      button('Fechar', () => {
        dialog.close();
        dialog.remove();
      }),
    );
    document.body.append(dialog);
    dialog.showModal();
    refresh();
  }
}
