import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/**
 * 工坊页首屏的弹子锁芯：五颗弹子，一把钥匙。
 *
 * 不是摆拍的动画，是按真实机构算出来的：钥匙的齿形是一条高度函数，每颗下弹子的底端贴着它走，
 * 所以钥匙推进时弹子会被齿峰顶起再落进齿谷；只有完全插到位，五颗下弹子的顶端才同时停在剪切线上，
 * 这时锁芯才转得动。进度完全由外部（滚动）给，场景本身没有常驻循环，只在输入变化时渲染一帧。
 */

export interface TumblerFrame {
  /** 每颗弹子上方标签的屏幕坐标（相对宿主元素，px）与对齐程度 0~1 */
  pins: { x: number; y: number; lit: number }[];
  /** 五颗全部对齐的程度 0~1 */
  seated: number;
  /** 锁芯转动的程度 0~1 */
  turn: number;
}

/** 锁芯在画面里占的位置：中心点和宽高，都是相对舞台的比例（0 到 1） */
export interface TumblerBox { cx: number; cy: number; w: number; h: number }
/** start 是还没滚动时的位置（要给文案让地方），rest 是文案淡出后的位置 */
export interface TumblerLayout { start: TumblerBox; rest: TumblerBox }

const DEFAULT_LAYOUT: TumblerLayout = {
  start: { cx: 0.67, cy: 0.5, w: 0.54, h: 0.62 },
  rest: { cx: 0.67, cy: 0.5, w: 0.54, h: 0.62 },
};

export interface TumblerScene {
  /** 页面量好文案占的位置后告诉场景：锁芯摆在哪、多大 */
  setLayout(layout: TumblerLayout): void;
  /** 0 钥匙在外，约 0.58 插到位，0.66~0.92 转动 */
  setProgress(progress: number): void;
  /** 指针位置，-1~1 */
  setPointer(x: number, y: number): void;
  setActive(active: boolean): void;
  dispose(): void;
}

const PIN_X = [-1.2, -0.6, 0, 0.6, 1.2];
const PIN_R = 0.14;
/** 剪切线：锁芯和锁体的分界 */
const SHEAR = 0.95;
/** 五颗下弹子的长度，各不相同，这就是这把锁的「密码」 */
const KEY_PIN = [0.62, 0.42, 0.74, 0.5, 0.58];
const DRIVER = 0.58;
const CEILING = 2.02;
const CREST = 0.6;
const BLADE = 3.35;
/** 滚动进度到这里钥匙才开始动；之前的一段留给首屏文案淡出 */
const KEY_WAIT = 0.09;
/** 钥匙尖端起点的上限；实际起点按窗口和镜头再往左算（见 measureTipFrom），保证没滚动时整把钥匙在画面外 */
const TIP_FROM = -6.2;
const TIP_TO = 1.7;
const CUT_AT = PIN_X.map((x) => TIP_TO - x);
const CUT_DEPTH = KEY_PIN.map((length) => SHEAR - length);
const INSERTED = 0.58;
const TURN_FROM = 0.66;
const TURN_TO = 0.92;

/** 钥匙齿形：u 是离钥匙尖的距离，返回该处齿面高度 */
function profile(u: number) {
  if (u < 0) return -Infinity;
  let y = Math.min(CREST, -0.12 + (CREST + 0.12) * (u / 0.32));
  for (let i = 0; i < CUT_AT.length; i++) {
    y = Math.min(y, CUT_DEPTH[i] + 1.6 * Math.max(0, Math.abs(u - CUT_AT[i]) - 0.05));
  }
  return y;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** three 不认识 oklch()，借 2D canvas 把任意 CSS 颜色转成 sRGB */
function cssColor(value: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.fillStyle = value;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
}

function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.25, "rgba(255,255,255,.42)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

class Helix extends THREE.Curve<THREE.Vector3> {
  constructor(private turns: number, private radius: number) { super(); }
  getPoint(t: number, target = new THREE.Vector3()) {
    const angle = t * this.turns * Math.PI * 2;
    return target.set(Math.cos(angle) * this.radius, t, Math.sin(angle) * this.radius);
  }
}

function keyGeometry() {
  const bottom = -0.42;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.12);
  for (let u = 0.02; u <= BLADE; u += 0.02) shape.lineTo(-u, profile(u));
  // 钥匙柄：圆角矩形
  const width = 1.5, top = 0.98, base = -0.8, radius = 0.3, x0 = -BLADE, x1 = -BLADE - width;
  shape.lineTo(x0, top - radius);
  shape.quadraticCurveTo(x0, top, x0 - radius, top);
  shape.lineTo(x1 + radius, top);
  shape.quadraticCurveTo(x1, top, x1, top - radius);
  shape.lineTo(x1, base + radius);
  shape.quadraticCurveTo(x1, base, x1 + radius, base);
  shape.lineTo(x0 - radius, base);
  shape.quadraticCurveTo(x0, base, x0, base + radius);
  shape.lineTo(x0, bottom);
  shape.lineTo(-0.16, bottom);
  shape.lineTo(0, -0.3);
  shape.closePath();
  // 柄上的两道竖槽：家族母题
  for (const offset of [-0.13, 0.13]) {
    const cx = -BLADE - width * 0.55 + offset, half = 0.045, y0 = -0.28, y1 = 0.46;
    const slot = new THREE.Path();
    slot.moveTo(cx - half, y0);
    slot.lineTo(cx - half, y1);
    slot.absarc(cx, y1, half, Math.PI, 0, true);
    slot.lineTo(cx + half, y0);
    slot.absarc(cx, y0, half, 0, Math.PI, true);
    shape.holes.push(slot);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.13, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 10,
  });
  geometry.translate(0, 0, -0.065);
  return geometry;
}

function pinGeometry(length: number, pointed: boolean) {
  const r = PIN_R;
  const points = pointed
    ? [[0, 0], [r * 0.42, 0.035], [r, 0.17], [r, length - 0.025], [r - 0.025, length], [0, length]]
    : [[0, 0], [r - 0.025, 0], [r, 0.025], [r, length - 0.025], [r - 0.025, length], [0, length]];
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 28);
}

export async function createTumblerScene(
  host: HTMLElement,
  options: { accents: string[]; layout?: TumblerLayout; onFrame?: (frame: TumblerFrame) => void },
): Promise<TumblerScene> {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.domElement.className = "lk-tumbler-canvas";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 60);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.03);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.62;
  room.dispose();
  pmrem.dispose();

  const keyLight = new THREE.DirectionalLight(0xffe2bd, 2.6);
  keyLight.position.set(-3.5, 5, 6);
  const rim = new THREE.DirectionalLight(0x9fb6ff, 1.1);
  rim.position.set(5, 2, -5);
  scene.add(keyLight, rim);

  const accents = options.accents.map(cssColor);
  const paper = cssColor("#f4e9d8");
  const owned: { dispose(): void }[] = [environment];
  const keep = <T extends { dispose(): void }>(item: T) => { owned.push(item); return item; };

  const brass = keep(new THREE.MeshStandardMaterial({ color: 0xc8a25e, metalness: 1, roughness: 0.3 }));
  const steel = keep(new THREE.MeshStandardMaterial({ color: 0xd3cdc2, metalness: 1, roughness: 0.26 }));
  const wire = keep(new THREE.MeshStandardMaterial({ color: 0xbdb6aa, metalness: 1, roughness: 0.42 }));
  const line = keep(new THREE.MeshBasicMaterial({ color: paper, transparent: true, opacity: 0.2 }));
  const shell = keep(new THREE.MeshStandardMaterial({
    color: 0x6f5a3c, metalness: 0.9, roughness: 0.35, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false,
  }));
  const glowMap = keep(glowTexture());

  const root = new THREE.Group();
  scene.add(root);
  /** 锁芯：跟着钥匙一起转的部分 */
  const plug = new THREE.Group();
  root.add(plug);

  const bar = (width: number, height: number, depth: number, material: THREE.Material) =>
    new THREE.Mesh(keep(new THREE.BoxGeometry(width, height, depth)), material);

  // 锁芯筒：极淡的金属壳 + 两端的环
  const tube = new THREE.Mesh(keep(new THREE.CylinderGeometry(SHEAR, SHEAR, 3.5, 64, 1, true)), shell);
  tube.rotation.z = Math.PI / 2;
  tube.renderOrder = 2;
  plug.add(tube);
  const ringGeometry = keep(new THREE.TorusGeometry(SHEAR, 0.012, 8, 96));
  for (const x of [-1.75, 1.75]) {
    const ring = new THREE.Mesh(ringGeometry, line);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = x;
    plug.add(ring);
  }
  // 锁体：只画弹子仓的轮廓
  const outerGeometry = keep(new THREE.TorusGeometry(1.24, 0.008, 8, 96));
  for (const x of [-1.75, 1.75]) {
    const ring = new THREE.Mesh(outerGeometry, line);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = x;
    root.add(ring);
  }
  for (const [x, y, w, h] of [[0, CEILING + 0.06, 3.5, 0.012], [-1.75, (SHEAR + CEILING) / 2 + 0.03, 0.012, CEILING - SHEAR + 0.06], [1.75, (SHEAR + CEILING) / 2 + 0.03, 0.012, CEILING - SHEAR + 0.06]]) {
    const edge = bar(w, h, 0.012, line);
    edge.position.set(x, y, 0);
    root.add(edge);
  }

  // 钥匙
  const key = new THREE.Mesh(keep(keyGeometry()), brass);
  plug.add(key);

  // 弹子、弹簧、弹子仓的双竖线
  const springGeometry = keep(new THREE.TubeGeometry(new Helix(6.5, 0.095), 150, 0.013, 6));
  const driverGeometry = keep(pinGeometry(DRIVER, false));
  const pins = PIN_X.map((x, index) => {
    const accent = accents[index % accents.length];
    const material = keep(new THREE.MeshStandardMaterial({
      color: accent, metalness: 0.82, roughness: 0.3, emissive: accent, emissiveIntensity: 0.1,
    }));
    const keyPin = new THREE.Mesh(keep(pinGeometry(KEY_PIN[index], true)), material);
    keyPin.position.x = x;
    plug.add(keyPin);
    const driver = new THREE.Mesh(driverGeometry, steel);
    driver.position.x = x;
    root.add(driver);
    const spring = new THREE.Mesh(springGeometry, wire);
    spring.position.x = x;
    root.add(spring);

    const accentLine = keep(new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.5 }));
    for (const [side, material2] of [[-1, line], [1, accentLine]] as const) {
      const upper = bar(0.012, CEILING - SHEAR, 0.012, material2);
      upper.position.set(x + side * 0.205, (SHEAR + CEILING) / 2, 0);
      root.add(upper);
      const lower = bar(0.012, SHEAR - 0.04, 0.012, material2);
      lower.position.set(x + side * 0.205, (SHEAR + 0.04) / 2, 0);
      plug.add(lower);
    }

    const glowMaterial = keep(new THREE.SpriteMaterial({
      map: glowMap, color: accent, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    }));
    const glow = new THREE.Sprite(glowMaterial);
    glow.position.set(x, SHEAR, 0.1);
    glow.scale.set(1.15, 1.15, 1);
    glow.renderOrder = 5;
    root.add(glow);
    return { keyPin, driver, spring, material, glowMaterial, accentLine };
  });

  // 剪切线
  const shearMaterial = keep(new THREE.MeshBasicMaterial({ color: paper, transparent: true, opacity: 0.16 }));
  const shear = bar(3.5, 0.012, 0.012, shearMaterial);
  shear.position.y = SHEAR;
  root.add(shear);
  const sweepMaterial = keep(new THREE.SpriteMaterial({
    map: glowMap, color: paper, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  }));
  const sweep = new THREE.Sprite(sweepMaterial);
  sweep.position.set(0, SHEAR, 0.12);
  sweep.scale.set(5.2, 0.42, 1);
  sweep.renderOrder = 4;
  root.add(sweep);

  const target = new THREE.Vector3(0.05, 0.62, 0);
  const projected = new THREE.Vector3();
  let width = 1, height = 1;
  let progress = 0;
  let active = true, disposed = false, frame = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let layout = options.layout ?? DEFAULT_LAYOUT;

  /** 摆镜头：从钥匙一侧的斜视角，转到正面看弹子对齐，再略微俯视看锁芯转开。px、py 是指针视差（-1 到 1） */
  const aim = (view: THREE.PerspectiveCamera, at: number, px: number, py: number) => {
    const yaw = mix(mix(-0.46, -0.1, smooth(0, INSERTED, at)), 0.2, smooth(TURN_FROM - 0.05, 1, at)) + px * 0.07;
    const pitch = mix(mix(0.2, 0.09, smooth(0, INSERTED, at)), 0.3, smooth(TURN_FROM - 0.05, 1, at)) - py * 0.045;
    // 画框：文案淡出的那一小段里，从「给文案让地方」的位置过渡到最终位置
    const settle = smooth(0.06, 0.42, at);
    const cx = mix(layout.start.cx, layout.rest.cx, settle);
    const cy = mix(layout.start.cy, layout.rest.cy, settle);
    const fitX = mix(layout.start.w, layout.rest.w, settle);
    const fitY = mix(layout.start.h, layout.rest.h, settle);
    const tangent = Math.tan(THREE.MathUtils.degToRad(view.fov / 2));
    const distance = Math.max(5.1 / (2 * tangent * view.aspect * fitX), 3.5 / (2 * tangent * fitY)) * mix(1.08, 1, smooth(0, 0.3, at));
    view.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
      target.y + Math.sin(pitch) * distance,
      target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
    );
    view.lookAt(target);
    // 构图：把机构的中心挪到画框的中心
    view.setViewOffset(width, height, (0.5 - cx) * width, (0.5 - cy) * height, width, height);
    view.updateMatrixWorld();
  };

  /**
   * 钥匙的起点：还没开始滚动时，钥匙必须整把在画面左边之外。
   * 画面能看到多靠左取决于窗口宽高比和指针视差（指针移到边上镜头会多转一点），固定的起点在宽屏上会露出钥匙尖、压到标题文字。
   * 所以每次尺寸变化时，用四个指针极限位置各摆一次镜头，二分找出钥匙尖刚好出画的位置，取最靠左的那个。
   */
  const probe = new THREE.PerspectiveCamera(camera.fov, 1, camera.near, camera.far);
  const corner = new THREE.Vector3();
  let tipFrom = TIP_FROM;
  const measureTipFrom = () => {
    probe.aspect = camera.aspect;
    // 钥匙尖端一截的外框（上下留了余量，前后是厚度）
    const edges = [[-0.5, 0.1], [-0.5, -0.1], [0.7, 0.1], [0.7, -0.1]];
    const inView = (x: number) => edges.some(([y, z]) => {
      corner.set(x, y, z).applyMatrix4(probe.matrixWorldInverse);
      if (corner.z > -probe.near) return false;
      return corner.applyMatrix4(probe.projectionMatrix).x > -1.08;
    });
    let from = TIP_FROM;
    for (const px of [-1, 1]) {
      for (const py of [-1, 1]) {
        aim(probe, 0, px, py);
        if (!inView(TIP_FROM)) continue;
        let outside = -16, inside = TIP_FROM;
        for (let step = 0; step < 18; step += 1) {
          const middle = (outside + inside) / 2;
          if (inView(middle)) inside = middle; else outside = middle;
        }
        from = Math.min(from, outside);
      }
    }
    tipFrom = from;
  };

  const draw = () => {
    frame = 0;
    if (disposed || !active) return;
    // 指针视差：缓动跟随，没追上就继续排下一帧
    pointer.x += (pointer.tx - pointer.x) * 0.09;
    pointer.y += (pointer.ty - pointer.y) * 0.09;
    const chasing = Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) > 0.002;

    // 开头一小段滚动留给标题淡出（见 LockHero），钥匙等它让开了再进画面，两者不叠在一起
    const insert = 1 - Math.pow(1 - clamp01((progress - KEY_WAIT) / (INSERTED - KEY_WAIT)), 1.7);
    const tip = mix(tipFrom, TIP_TO, insert);
    const turn = smooth(TURN_FROM, TURN_TO, progress);
    key.position.x = tip;
    plug.rotation.x = turn * 0.98;

    let seated = 1;
    const lits: number[] = [];
    pins.forEach((pin, index) => {
      const bottom = Math.max(0, profile(tip - PIN_X[index]));
      const top = bottom + KEY_PIN[index];
      const lit = 1 - clamp01(Math.abs(top - SHEAR) / 0.11);
      lits.push(lit);
      seated = Math.min(seated, lit);
      pin.keyPin.position.y = bottom;
      const driverBottom = turn > 0 ? SHEAR : top;
      pin.driver.position.y = driverBottom;
      pin.spring.position.y = driverBottom + DRIVER;
      pin.spring.scale.y = Math.max(0.05, CEILING - driverBottom - DRIVER);
      pin.material.emissiveIntensity = 0.1 + lit * 0.55;
      pin.glowMaterial.opacity = lit * lit * 0.62;
      pin.accentLine.opacity = 0.35 + lit * 0.5;
    });
    shearMaterial.opacity = 0.16 + seated * 0.6;
    sweepMaterial.opacity = seated * 0.5 * (1 - turn * 0.5);

    aim(camera, progress, pointer.x, pointer.y);
    renderer.render(scene, camera);

    if (options.onFrame) {
      options.onFrame({
        seated,
        turn,
        pins: PIN_X.map((x, index) => {
          projected.set(x, CEILING + 0.34, 0).project(camera);
          return { x: (projected.x + 1) / 2 * width, y: (1 - projected.y) / 2 * height, lit: lits[index] };
        }),
      });
    }
    if (chasing) invalidate();
  };
  const invalidate = () => { if (!frame && !disposed && active) frame = requestAnimationFrame(draw); };

  const resize = () => {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    measureTipFrom();
    invalidate();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  host.appendChild(renderer.domElement);
  resize();
  // 等第一帧真正画出来再交给调用方显示，避免闪一下空画布
  await new Promise<void>((resolve) => requestAnimationFrame(() => { draw(); resolve(); }));

  return {
    setProgress(value) { progress = clamp01(value); invalidate(); },
    setPointer(x, y) { pointer.tx = x; pointer.ty = y; invalidate(); },
    setLayout(next) { layout = next; measureTipFrom(); invalidate(); },
    setActive(value) { active = value; if (active) invalidate(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      owned.forEach((item) => item.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
