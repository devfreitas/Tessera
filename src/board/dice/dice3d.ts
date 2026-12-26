// Dados 3D com física (three + cannon-es). Carregado sob demanda pelo dice-fx.
//
// O servidor é quem sorteia. Aqui a queda é simulada de verdade (offline, em passos fixos), lemos qual face
// ficou para cima e trocamos os números das faces para que a de cima mostre o valor sorteado. Depois a
// simulação gravada é reproduzida em tempo real. Assim a queda é natural e o resultado é o do servidor.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export interface Die3D {
  sides: number;
  v: number;
  sign: 1 | -1;
  kept: boolean;
}
export interface Roll3DOpts {
  host: HTMLElement;
  dice: Die3D[];
  onHit: (strength: number) => void;
}

type V3 = [number, number, number];
interface Face {
  idx: number[];
  n: THREE.Vector3;
  c: THREE.Vector3;
}
interface Shape {
  verts: THREE.Vector3[];
  faces: Face[];
  labels: number[];
}

// ---------- geometria: vértices + triângulos → faces poligonais ----------
function buildFaces(points: V3[], tris: [number, number, number][]): { verts: THREE.Vector3[]; faces: Face[] } {
  // normaliza para circunraio 1 e centra na origem
  const verts = points.map((p) => new THREE.Vector3(...p));
  const ctr = verts.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(verts.length);
  verts.forEach((v) => v.sub(ctr));
  const R = Math.max(...verts.map((v) => v.length()));
  verts.forEach((v) => v.divideScalar(R));
  type G = { n: THREE.Vector3; set: Set<number> };
  const groups: G[] = [];
  for (const [a, b, c] of tris) {
    const n = new THREE.Vector3()
      .subVectors(verts[b], verts[a])
      .cross(new THREE.Vector3().subVectors(verts[c], verts[a]))
      .normalize();
    const mid = verts[a].clone().add(verts[b]).add(verts[c]);
    if (n.dot(mid) < 0) n.negate(); // sempre para fora
    let g = groups.find((x) => x.n.dot(n) > 0.999);
    if (!g) {
      g = { n, set: new Set() };
      groups.push(g);
    }
    g.set.add(a);
    g.set.add(b);
    g.set.add(c);
  }
  const faces: Face[] = groups.map((g, idx) => {
    const ids = [...g.set];
    const c = ids.reduce((s, i) => s.add(verts[i]), new THREE.Vector3()).divideScalar(ids.length);
    const u = verts[ids[0]].clone().sub(c).normalize(),
      w = new THREE.Vector3().crossVectors(g.n, u);
    ids.sort(
      (p, q) =>
        Math.atan2(verts[p].clone().sub(c).dot(w), verts[p].clone().sub(c).dot(u)) -
        Math.atan2(verts[q].clone().sub(c).dot(w), verts[q].clone().sub(c).dot(u)),
    );
    void idx;
    return { idx: ids, n: g.n.clone(), c };
  });
  return { verts, faces };
}

function fromThree(geo: THREE.BufferGeometry): { points: V3[]; tris: [number, number, number][] } {
  const g = geo.index ? geo.toNonIndexed() : geo,
    pos = g.getAttribute('position');
  const points: V3[] = [],
    tris: [number, number, number][] = [],
    key = new Map<string, number>();
  const id = (i: number) => {
    const p: V3 = [pos.getX(i), pos.getY(i), pos.getZ(i)],
      k = p.map((x) => x.toFixed(4)).join(',');
    if (!key.has(k)) {
      key.set(k, points.length);
      points.push(p);
    }
    return key.get(k) as number;
  };
  for (let i = 0; i < pos.count; i += 3) tris.push([id(i), id(i + 1), id(i + 2)]);
  return { points, tris };
}

function trapezohedron(): { points: V3[]; tris: [number, number, number][] } {
  // trapezoedro pentagonal (d10): dois anéis alternados + dois ápices; c garante faces planas
  const z0 = 1 / 9.472135955,
    c = 1,
    pts: V3[] = [],
    rad = (d: number) => (d * Math.PI) / 180;
  pts.push([0, 0, c], [0, 0, -c]); // 0 topo, 1 base
  for (let k = 0; k < 5; k++) pts.push([Math.cos(rad(72 * k)), Math.sin(rad(72 * k)), z0]); // 2..6  anel A
  for (let k = 0; k < 5; k++) pts.push([Math.cos(rad(72 * k + 36)), Math.sin(rad(72 * k + 36)), -z0]); // 7..11 anel B
  const A = (k: number) => 2 + (k % 5),
    B = (k: number) => 7 + (k % 5),
    tris: [number, number, number][] = [];
  for (let k = 0; k < 5; k++) {
    tris.push([0, A(k), B(k)], [0, B(k), A(k + 1)]); // pipa de cima
    tris.push([1, B(k), A(k + 1)], [1, A(k + 1), B(k + 1)]); // pipa de baixo
  }
  return { points: pts.map((p) => [p[0], p[2], -p[1]] as V3), tris };
}

const SIZE: Record<number, number> = { 4: 1.05, 6: 0.8, 8: 1, 10: 1.02, 12: 1, 20: 1.02 };
const shapeCache = new Map<number, Shape>();
export function shapeOf(sides: number): Shape {
  const hit = shapeCache.get(sides);
  if (hit) return hit;
  let src: { points: V3[]; tris: [number, number, number][] };
  if (sides === 4) src = fromThree(new THREE.TetrahedronGeometry(1));
  else if (sides === 6) src = fromThree(new THREE.BoxGeometry(1, 1, 1));
  else if (sides === 8) src = fromThree(new THREE.OctahedronGeometry(1));
  else if (sides === 10) src = trapezohedron();
  else if (sides === 12) src = fromThree(new THREE.DodecahedronGeometry(1));
  else src = fromThree(new THREE.IcosahedronGeometry(1));
  const { verts, faces } = buildFaces(src.points, src.tris);
  // numeração: faces opostas somam (lados + 1), como nos dados de verdade
  const labels = new Array<number>(faces.length).fill(0);
  let k = 1;
  faces.forEach((f, i) => {
    if (labels[i]) return;
    const o = faces.findIndex((g, j) => j !== i && !labels[j] && g.n.dot(f.n) < -0.999);
    labels[i] = k;
    if (o >= 0) labels[o] = faces.length + 1 - k;
    k++;
  });
  // sem oposto (d4): completa com o que sobrou
  const used = new Set(labels.filter(Boolean));
  let free = 1;
  labels.forEach((l, i) => {
    if (!l) {
      while (used.has(free)) free++;
      labels[i] = free;
      used.add(free);
    }
  });
  const s = { verts, faces, labels };
  shapeCache.set(sides, s);
  return s;
}

// ---------- aparência ----------
interface Look {
  body: THREE.Color;
  ink: THREE.Color;
  rim: THREE.Color;
  neg: THREE.Color;
}
function cssColor(host: HTMLElement, expr: string, fallback: string): THREE.Color {
  const probe = document.createElement('i');
  probe.style.cssText = `position:absolute;visibility:hidden;color:${fallback}`;
  probe.style.color = expr;
  host.appendChild(probe);
  const rgb = getComputedStyle(probe).color;
  probe.remove();
  const c = new THREE.Color();
  c.setStyle(rgb || fallback);
  return c;
}
function readLook(): Look {
  const scope = (document.getElementById('legacy-app') || document.body) as HTMLElement;
  const acc = cssColor(scope, 'var(--acc)', '#c5a36a'),
    acc2 = cssColor(scope, 'var(--acc-2, var(--acc))', '#e7cf9b');
  const panel = cssColor(scope, 'var(--panel)', '#222');
  const body = panel.clone().lerp(acc, 0.5).multiplyScalar(1.1);
  return {
    body,
    ink: acc2.clone().lerp(new THREE.Color('#ffffff'), 0.7),
    rim: acc.clone(),
    neg: new THREE.Color('#5a1515'),
  };
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
const texCache: THREE.Texture[] = [];
function faceMaterial(
  sides: number,
  faceIdx: number,
  value: number,
  look: Look,
  neg: boolean,
  themeKey: string,
): THREE.MeshStandardMaterial {
  const key = `${themeKey}|${sides}|${faceIdx}|${value}|${neg ? 1 : 0}`;
  const hit = matCache.get(key);
  if (hit) return hit;
  const S = 128,
    cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d') as CanvasRenderingContext2D;
  const body = neg ? look.neg : look.body;
  g.fillStyle = '#' + body.getHexString();
  g.fillRect(0, 0, S, S);
  // polígono da face (mesmo mapeamento do UV) como filete
  const sh = shapeOf(sides),
    f = sh.faces[faceIdx],
    pts = faceUV(sh, f);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x * S, (1 - y) * S) : g.moveTo(x * S, (1 - y) * S)));
  g.closePath();
  const grad = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S * 0.5);
  grad.addColorStop(0, 'rgba(255,255,255,.10)');
  grad.addColorStop(1, 'rgba(0,0,0,.18)');
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = '#' + look.rim.getHexString();
  g.globalAlpha = 0.55;
  g.stroke();
  g.globalAlpha = 1;
  const txt = String(value) + (sides >= 10 && (value === 6 || value === 9) ? '.' : '');
  const fs = sides === 4 ? 44 : sides === 6 ? 62 : sides === 20 ? 40 : sides === 12 ? 44 : 46;
  g.font = `700 ${txt.length > 2 ? fs - 8 : fs}px Georgia, 'Times New Roman', serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.strokeText(txt, S / 2, S / 2 + 3);
  g.fillStyle = '#' + look.ink.getHexString();
  g.fillText(txt, S / 2, S / 2 + 3);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.push(tex);
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38, metalness: 0.22 });
  matCache.set(key, m);
  return m;
}

/** coordenadas de textura (0–1) dos vértices de uma face; o número fica no centro, "para cima" = direção de um vértice */
function faceUV(sh: Shape, f: Face): [number, number][] {
  const p0 = sh.verts[f.idx[0]].clone().sub(f.c),
    u = p0.clone().normalize(),
    w = new THREE.Vector3().crossVectors(f.n, u);
  const xy = f.idx.map((i) => {
    const d = sh.verts[i].clone().sub(f.c);
    return [d.dot(u), d.dot(w)] as [number, number];
  });
  const r = Math.max(...xy.map(([x, y]) => Math.hypot(x, y))),
    k = 0.46 / r;
  // visto de fora, "para cima" = direção do 1º vértice e "direita" = u × n = -w
  return xy.map(([x, y]) => [0.5 - y * k, 0.5 + x * k] as [number, number]);
}

function dieGeometry(sides: number, radius: number): THREE.BufferGeometry {
  const sh = shapeOf(sides),
    pos: number[] = [],
    uv: number[] = [],
    geo = new THREE.BufferGeometry();
  let start = 0;
  sh.faces.forEach((f, fi) => {
    const uvs = faceUV(sh, f),
      vs = f.idx.map((i) => sh.verts[i].clone().multiplyScalar(radius));
    let count = 0;
    for (let i = 1; i < vs.length - 1; i++) {
      for (const j of [0, i, i + 1]) {
        pos.push(vs[j].x, vs[j].y, vs[j].z);
        uv.push(uvs[j][0], uvs[j][1]);
        count++;
      }
    }
    geo.addGroup(start, count, fi);
    start += count;
  });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

// ---------- física ----------
interface Sim {
  frames: number;
  pos: Float32Array[];
  quat: Float32Array[];
  hits: { f: number; s: number }[];
  top: number[];
}
const CAM_H = 30,
  FOV = 30,
  STEP = 1 / 60,
  MAX_FRAMES = 60 * 7;

export function simulate(dice: Die3D[], radius: number, halfW: number, halfH: number): Sim {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -70, 0) });
  world.allowSleep = true;
  world.defaultContactMaterial.friction = 0.5;
  world.defaultContactMaterial.restitution = 0.32;
  const floor = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
  floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(floor);
  const wall = (x: number, z: number, rot: number) => {
    const b = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    b.position.set(x, 0, z);
    b.quaternion.setFromEuler(0, rot, 0);
    world.addBody(b);
  };
  const wx = halfW * 0.86,
    zTop = -halfH * 0.78,
    zBot = halfH * 0.42;
  wall(-wx, 0, Math.PI / 2);
  wall(wx, 0, -Math.PI / 2);
  wall(0, zTop, 0);
  wall(0, zBot, Math.PI);
  const n = dice.length;
  const bodies = dice.map((d, i) => {
    const sh = shapeOf(d.sides),
      r = radius * SIZE[d.sides];
    const shape = new CANNON.ConvexPolyhedron({
      vertices: sh.verts.map((v) => new CANNON.Vec3(v.x * r, v.y * r, v.z * r)),
      faces: sh.faces.map((f) => f.idx.slice()),
    });
    const b = new CANNON.Body({
      mass: 1,
      shape,
      allowSleep: true,
      sleepSpeedLimit: 0.6,
      sleepTimeLimit: 0.35,
      linearDamping: 0.22,
      angularDamping: 0.08,
    });
    const side = Math.random() < 0.5 ? -1 : 1;
    const cols = Math.min(n, 4),
      cx = ((i % cols) - (cols - 1) / 2) * radius * 2.6,
      cz = (Math.floor(i / cols) - 0.5) * radius * 2.6;
    b.position.set(
      side * wx * 0.42,
      5 + Math.random() * 3 + i * 0.25,
      -halfH * 0.02 + cz + (Math.random() - 0.5) * radius,
    );
    b.velocity.set(-side * (6 + Math.random() * 5) - cx * 0.5, -3 - Math.random() * 4, (Math.random() - 0.5) * 5);
    b.angularVelocity.set((Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40);
    b.quaternion.setFromEuler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    return b;
  });
  const hits: { f: number; s: number }[] = [];
  let frame = 0;
  bodies.forEach((b) => {
    b.addEventListener('collide', (e: { contact: CANNON.ContactEquation }) => {
      const s = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (s > 3.5) hits.push({ f: frame, s: Math.min(1, s / 30) });
    });
    world.addBody(b);
  });

  const pos: Float32Array[] = [],
    quat: Float32Array[] = [];
  let still = 0;
  for (frame = 0; frame < MAX_FRAMES; frame++) {
    world.step(STEP);
    const P = new Float32Array(bodies.length * 3),
      Q = new Float32Array(bodies.length * 4);
    let moving = false;
    bodies.forEach((b, i) => {
      P.set([b.position.x, b.position.y, b.position.z], i * 3);
      Q.set([b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], i * 4);
      if (b.velocity.length() > 0.35 || b.angularVelocity.length() > 0.5) moving = true;
    });
    pos.push(P);
    quat.push(Q);
    still = moving ? 0 : still + 1;
    if (still > 25) {
      frame++;
      break;
    }
  }
  // face de cima de cada dado
  const up = new THREE.Vector3(0, 1, 0);
  const top = bodies.map((b, i) => {
    const sh = shapeOf(dice[i].sides),
      q = new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    let best = 0,
      bd = -2;
    sh.faces.forEach((f, fi) => {
      const d = f.n.clone().applyQuaternion(q).dot(up);
      if (d > bd) {
        bd = d;
        best = fi;
      }
    });
    return best;
  });
  return { frames: pos.length, pos, quat, hits, top };
}

/** troca de lugar os números u e v: a face de cima passa a mostrar o valor sorteado */
export function labelsFor(sides: number, topFace: number, want: number): number[] {
  const base = shapeOf(sides).labels.slice(),
    cur = base[topFace];
  if (cur === want) return base;
  const j = base.indexOf(want);
  if (j >= 0) {
    base[topFace] = want;
    base[j] = cur;
  }
  return base;
}

// ---------- cena e reprodução ----------
export interface Roll3DResult {
  positions: { x: number; y: number }[];
  done: Promise<void>;
  stop: () => void;
}

export async function roll3D(o: Roll3DOpts): Promise<Roll3DResult> {
  const W = innerWidth,
    H = innerHeight,
    dpr = Math.min(2, devicePixelRatio || 1);
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:1';
  o.host.appendChild(cv);
  const renderer = new THREE.WebGLRenderer({
    canvas: cv,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  renderer.setClearAlpha(0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(FOV, W / H, 1, 100);
  cam.position.set(0, CAM_H, 0.001);
  cam.up.set(0, 0, -1);
  cam.lookAt(0, 0, 0);
  const halfH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_H,
    halfW = halfH * (W / H);
  const n = o.dice.length,
    scale = n <= 1 ? 1.15 : n <= 2 ? 1.05 : n <= 4 ? 0.9 : n <= 8 ? 0.74 : 0.6;
  const radius = scale * (H / 900) ** 0.5 * 1.0;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9));
  const sun = new THREE.DirectionalLight(0xfff1dd, 1.7);
  sun.position.set(-9, 26, -7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -halfW;
  sc.right = halfW;
  sc.top = halfH;
  sc.bottom = -halfH;
  sc.near = 5;
  sc.far = 60;
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2.4, halfH * 2.4),
    new THREE.ShadowMaterial({ opacity: 0.38 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const sim = simulate(o.dice, radius, halfW, halfH);
  const look = readLook(),
    themeKey = '#' + look.body.getHexString() + look.ink.getHexString();
  const meshes = o.dice.map((d, i) => {
    const labels = labelsFor(d.sides, sim.top[i], d.v);
    const mats = labels.map((lab, fi) => faceMaterial(d.sides, fi, lab, look, d.sign < 0, themeKey));
    const mesh = new THREE.Mesh(dieGeometry(d.sides, radius * SIZE[d.sides]), mats);
    mesh.castShadow = true;
    scene.add(mesh);
    return { mesh, mats };
  });

  const toScreen = (i: number) => {
    const P = sim.pos[sim.frames - 1],
      v = new THREE.Vector3(P[i * 3], 0, P[i * 3 + 2]).project(cam);
    return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
  };
  const positions = o.dice.map((_, i) => toScreen(i));

  let raf = 0,
    stopped = false,
    settled = false;
  const t0 = performance.now(),
    hits = sim.hits.slice().sort((a, b) => a.f - b.f);
  let hi = 0;
  const tick = (now: number) => {
    if (stopped) return;
    const f = Math.max(0, Math.min(sim.frames - 1, Math.floor(((now - t0) / 1000) * 60)));
    const P = sim.pos[f],
      Q = sim.quat[f];
    meshes.forEach(({ mesh }, i) => {
      mesh.position.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      mesh.quaternion.set(Q[i * 4], Q[i * 4 + 1], Q[i * 4 + 2], Q[i * 4 + 3]);
    });
    while (hi < hits.length && hits[hi].f <= f) o.onHit(hits[hi++].s);
    renderer.render(scene, cam);
    if (f >= sim.frames - 1 && !settled) {
      settled = true;
      onSettled();
    }
    raf = requestAnimationFrame(tick);
  };
  let resolveDone: () => void = () => undefined;
  const done = new Promise<void>((r) => {
    resolveDone = r;
  });
  // quando assenta: descartados ficam apagados; 20 e 1 do d20 ganham um clarão colorido
  const onSettled = () => {
    o.dice.forEach((d, i) => {
      if (!d.kept) {
        meshes[i].mesh.material = (meshes[i].mesh.material as THREE.MeshStandardMaterial[]).map((m) => {
          const c = m.clone();
          c.transparent = true;
          c.opacity = 0.35;
          return c;
        });
      } else if (d.sides === 20 && (d.v === 20 || d.v === 1)) {
        const light = new THREE.PointLight(d.v === 20 ? 0xffd36b : 0xff4d4d, 60, 9),
          P = sim.pos[sim.frames - 1];
        light.position.set(P[i * 3], 3.4, P[i * 3 + 2]);
        scene.add(light);
      }
    });
    resolveDone();
  };
  raf = requestAnimationFrame(tick);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    resolveDone();
    meshes.forEach(({ mesh }) => {
      scene.remove(mesh);
      mesh.geometry.dispose();
      if (!mesh.userData.shared)
        (mesh.material as THREE.Material[]).forEach((m) => {
          if (m.transparent) m.dispose();
        });
    });
    ground.geometry.dispose();
    (ground.material as THREE.Material).dispose();
    renderer.dispose();
    cv.remove();
    if (texCache.length > 400) {
      texCache.splice(0).forEach((t) => t.dispose());
      matCache.forEach((m) => m.dispose());
      matCache.clear();
    }
  };
  return { positions, done, stop };
}
