// Lulu the Pig (1998): vacation trailer near Lake Erie, Jo Ann's heart
// attack (respectful, slumped/sitting only), Bear barking, Lulu squeezes
// through the dog door, plays dead in the road, stops a car, driver
// follows her home, ambulance, ASPCA hero award, family callback.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, SHOTS, camAt, smooth, clamp01, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 162 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 162 },
  6: { az: 162 }, 7: { az: 162 }, 8: { az: 162 }, 9: { az: 162 }, 10: { az: 162 },
  11: { az: 162 }, 12: { az: 162 }, 13: { az: 165, el: 20 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private camp = new THREE.Group(); private interior = new THREE.Group();
  private road = new THREE.Group(); private hospital = new THREE.Group(); private award = new THREE.Group();
  private pig = new THREE.Group(); private pigHead = new THREE.Group(); private pigTail = new THREE.Group();
  private medal = new THREE.Group(); private dog = new THREE.Group(); private dogHead = new THREE.Group();
  private car1 = new THREE.Group(); private car2 = new THREE.Group(); private ambulance = new THREE.Group();
  private cone = new THREE.Group(); private clock = new THREE.Group(); private gate = new THREE.Group();
  private dogDoorFlap = new THREE.Group(); private hearts: THREE.Mesh[] = []; private confetti: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const grassM = lam("grassHD", () => ({ map: grassHD(), color: "#7f9a72" }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a"), gold = M("medalGold", "#e8b93a");
    const teal = M("seaTeal", "#2f7fa3"), asphalt = M("asphalt", "#4a4e57"), pink = M("pigPink", "#e8a0b4");
    const pigSkin = M("pigSkin", "#6b5560"), pigDark = M("pigDark", "#4a3a42");

    // ---------- Lulu the pot-bellied pig (3D hero, facing +x, origin at hooves) ----------
    {
      const P = this.pig;
      P.add(sph(pigSkin, 0.85, 0, 0.78, 0, 1.2, 0.92, 0.95)); // big pot belly body
      P.add(sph(pink, 0.62, -0.05, 0.52, 0, 1.25, 0.8, 0.88)); // pale belly underside
      for (let i = 0; i < 3; i++) { // dark saddle patches
        const st = mesh(new THREE.TorusGeometry(0.8 - Math.abs(i - 1) * 0.06, 0.09, 8, 22), pigDark, -0.55 + i * 0.5, 0.8, 0);
        st.rotation.y = Math.PI / 2; st.scale.set(1, 0.92, 0.95); P.add(st);
      }
      for (const [lx, lz] of [[0.62, 0.42], [0.62, -0.42], [-0.72, 0.44], [-0.72, -0.44]] as const) {
        P.add(cyl(pigSkin, 0.16, 0.19, 0.55, lx, 0.28, lz, 10));
        P.add(bx(pigDark, lx - 0.05, 0, lz - 0.14, lx + 0.22, 0.14, lz + 0.14)); // hoof
      }
      const H = this.pigHead; H.position.set(1.05, 0.95, 0);
      H.add(sph(pigSkin, 0.55, 0, 0, 0, 1, 0.92, 0.92)); // head
      const snout = cyl(pink, 0.3, 0.36, 0.42, 0.52, -0.12, 0, 16); snout.rotation.z = Math.PI / 2; H.add(snout);
      for (const nz of [-0.13, 0.13]) H.add(sph(pigDark, 0.07, 0.74, -0.12, nz, 0.6, 1, 1)); // nostrils
      for (const ez of [-0.34, 0.34]) { // floppy ears
        const ear = sph(pigDark, 0.3, -0.18, 0.48, ez, 0.75, 1.15, 0.35);
        ear.rotation.x = ez > 0 ? -0.5 : 0.5; ear.rotation.z = 0.35; H.add(ear);
        const inner = sph(pink, 0.19, -0.1, 0.44, ez * 1.08, 0.7, 1.05, 0.25);
        inner.rotation.x = ez > 0 ? -0.5 : 0.5; H.add(inner);
      }
      for (const ez of [-0.26, 0.26]) H.add(sph(black, 0.08, 0.42, 0.16, ez, 0.6, 1.1, 1)); // eyes
      for (const cz of [-0.42, 0.42]) H.add(sph(pink, 0.16, 0.3, -0.28, cz, 0.7, 0.8, 0.5)); // cheeks
      P.add(H);
      const T = this.pigTail; T.position.set(-1.12, 1.0, 0);
      let px = 0, py = 0;
      for (let i = 0; i < 7; i++) { // curly tail
        const a = i * 0.95, nx = -0.12 - Math.cos(a) * 0.16, ny = 0.12 + Math.sin(a) * 0.16 + i * 0.045;
        T.add(cableBetween(pink, V(px, py, 0), V(nx, ny, 0), 0.05));
        px = nx; py = ny;
      }
      P.add(T);
      // ASPCA hero medal on red ribbon (award + callback shots)
      const MD = this.medal;
      MD.add(bx(red, 0.72, 0.72, -0.14, 0.9, 1.18, 0.14));
      const disc = cyl(gold, 0.34, 0.34, 0.1, 0.86, 0.5, 0.3, 22); disc.rotation.z = Math.PI / 2; MD.add(disc);
      const discIn = cyl(M("brass", "#b07a3a"), 0.22, 0.22, 0.12, 0.86, 0.5, 0.3, 18); discIn.rotation.z = Math.PI / 2; MD.add(discIn);
      MD.visible = false; P.add(MD);
      P.traverse((o) => { o.frustumCulled = false; });
      R.add(P);
    }
    // ---------- Bear the American Eskimo dog (white, fluffy, facing +x) ----------
    {
      const D = this.dog;
      const fur = M("bearFur", "#f4efe2"), furShade = M("bearShade", "#ddd2ba");
      D.add(sph(fur, 0.52, 0, 0.62, 0, 1.3, 0.9, 0.85));
      D.add(sph(furShade, 0.4, -0.35, 0.78, 0, 1, 0.9, 0.9)); // fluffy ruff/back
      for (const [lx, lz] of [[0.42, 0.28], [0.42, -0.28], [-0.48, 0.3], [-0.48, -0.3]] as const) {
        D.add(cyl(fur, 0.11, 0.13, 0.5, lx, 0.25, lz, 10));
        D.add(sph(fur, 0.14, lx + 0.07, 0.08, lz, 1.3, 0.55, 1));
      }
      const H = this.dogHead; H.position.set(0.68, 0.95, 0);
      H.add(sph(fur, 0.4, 0, 0, 0, 1, 0.95, 0.92));
      const muzzle = mesh(new THREE.ConeGeometry(0.24, 0.55, 12), fur, 0.42, -0.1, 0);
      muzzle.rotation.z = -Math.PI / 2 + 0.1; H.add(muzzle);
      H.add(sph(black, 0.09, 0.7, -0.06, 0));
      for (const ez of [-0.22, 0.22]) {
        const ear = mesh(new THREE.ConeGeometry(0.17, 0.42, 10), fur, -0.1, 0.46, ez);
        ear.rotation.x = ez > 0 ? -0.2 : 0.2; H.add(ear);
        H.add(sph(pink, 0.09, -0.04, 0.44, ez * 1.05, 0.8, 1.2, 0.5));
        H.add(sph(black, 0.065, 0.32, 0.1, ez * 0.85, 0.6, 1.1, 1));
      }
      D.add(H);
      // curled fluffy tail over back
      let px = -0.66, py = 0.8;
      for (let i = 0; i < 5; i++) {
        const nx = px + 0.16, ny = py + (i < 2 ? 0.2 : -0.05);
        D.add(sph(fur, 0.2 - i * 0.015, nx, ny, 0, 1, 0.9, 0.9));
        px = nx; py = ny;
      }
      D.add(bx(red, 0.42, 0.72, -0.34, 0.58, 0.9, 0.34)); // collar
      D.traverse((o) => { o.frustumCulled = false; });
      R.add(D);
    }
    // ---------- cars / ambulance (facing +x) ----------
    const makeCar = (G: THREE.Group, bodyCol: string, van = false) => {
      const body = M("car" + bodyCol, bodyCol);
      if (van) {
        G.add(bx(body, -2.4, 0.55, -1.05, 2.2, 2.55, 1.05));
        G.add(bx(red, -2.42, 1.15, -1.07, 2.22, 1.32, 1.07)); // stripe
        G.add(bx(glassSolid, 1.32, 1.75, -0.85, 2.22, 2.35, 0.85)); // windshield band
        for (const sz of [-1, 1]) { // red cross on sides (no text)
          G.add(bx(red, -0.9, 1.75, sz > 0 ? 1.05 : -1.14, -0.35, 1.95, sz > 0 ? 1.14 : -1.05));
          G.add(bx(red, -0.72, 1.58, sz > 0 ? 1.05 : -1.14, -0.52, 2.12, sz > 0 ? 1.14 : -1.05));
        }
        G.add(sph(new THREE.MeshBasicMaterial({ color: "#ff5a4a" }), 0.22, 0.9, 2.78, -0.45));
        G.add(sph(new THREE.MeshBasicMaterial({ color: "#5a8cff" }), 0.22, 0.9, 2.78, 0.45));
      } else {
        G.add(bx(body, -2.1, 0.45, -0.95, 2.1, 1.15, 0.95));
        G.add(sph(body, 0.95, 2.0, 0.8, 0, 0.7, 0.42, 1)); // rounded nose
        G.add(bx(body, -1.25, 1.15, -0.82, 0.95, 1.95, 0.82)); // cabin
        G.add(bx(glassSolid, -1.1, 1.32, -0.85, 0.8, 1.85, 0.85));
        G.add(bx(body, -0.18, 1.3, -0.86, 0.02, 1.88, 0.86)); // pillar
        for (const hz of [-0.58, 0.58]) G.add(sph(new THREE.MeshBasicMaterial({ color: "#ffe9a8" }), 0.17, 2.55, 0.85, hz, 0.6, 1, 1));
        for (const hz of [-0.6, 0.6]) G.add(bx(red, -2.18, 0.78, hz - 0.16, -2.08, 1.0, hz + 0.16));
      }
      for (const [wx, wz] of [[1.28, 0.95], [1.28, -0.95], [-1.28, 0.95], [-1.28, -0.95]] as const) {
        const wheel = cyl(black, 0.46, 0.46, 0.3, wx, 0.46, wz, 18);
        wheel.rotation.x = Math.PI / 2; G.add(wheel);
        const hub = cyl(steel, 0.2, 0.2, 0.34, wx, 0.46, wz, 12);
        hub.rotation.x = Math.PI / 2; G.add(hub);
      }
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    };
    makeCar(this.car1, "#c0392f");
    makeCar(this.car2, "#2f6fb5");
    makeCar(this.ambulance, "#f4f1ea", true);
    // traffic cone + alarm clock props
    {
      const C = this.cone;
      const orange = M("coneOrange", "#e86a2c");
      C.add(bx(orange, -0.55, 0, -0.55, 0.55, 0.14, 0.55));
      C.add(mesh(new THREE.ConeGeometry(0.52, 1.3, 18), orange, 0, 0.89, 0));
      C.add(cyl(white, 0.34, 0.42, 0.34, 0, 0.95, 0, 18));
      C.traverse((o) => { o.frustumCulled = false; }); R.add(C);
      const K = this.clock;
      const face = cyl(cream, 0.42, 0.42, 0.16, 0, 0, 0, 22); face.rotation.x = Math.PI / 2; K.add(face);
      const rim = mesh(new THREE.TorusGeometry(0.42, 0.07, 10, 24), red, 0, 0, 0.06); K.add(rim);
      K.add(bx(black, -0.04, 0, 0.1, 0.04, 0.3, 0.14));
      const hand = bx(black, 0, -0.04, 0.1, 0.26, 0.04, 0.14); K.add(hand);
      for (const bxPos of [-0.3, 0.3]) K.add(sph(yellow, 0.16, bxPos, 0.48, 0, 1, 0.7, 1)); // bells
      K.traverse((o) => { o.frustumCulled = false; }); R.add(K);
    }
    // hearts (family / callback) + confetti (award)
    for (let i = 0; i < 10; i++) {
      const h = sph(new THREE.MeshBasicMaterial({ color: "#e86a8a", transparent: true, opacity: 0.85 }), 0.22, 0, 0, 0, 1, 1.15, 0.55);
      h.castShadow = false; h.layers.set(NOINK); this.hearts.push(h); R.add(h);
    }
    for (let i = 0; i < 30; i++) {
      const cf = mesh(new THREE.PlaneGeometry(0.22, 0.34),
        new THREE.MeshBasicMaterial({ color: ["#e86a2c", "#e8b93a", "#c25a7a", "#2f6fb5", "#5d7a3a"][i % 5], side: THREE.DoubleSide }), 0, 0, 0);
      cf.castShadow = false; this.confetti.push(cf); R.add(cf);
    }

    // ---------- shared set builders ----------
    const ground = (G: THREE.Group, w = 90, d = 60) => {
      const g = mesh(new THREE.PlaneGeometry(w, d), grassM, 0, -0.02, -8);
      g.rotation.x = -Math.PI / 2; g.castShadow = false; G.add(g);
    };
    const trees = (G: THREE.Group, list: [number, number, number][]) => {
      const b = new Batch();
      list.forEach(([x, z, h], i) => prop(b, kit, i % 3 ? "tree_oak" : "tree_cone", x, 0, z, h));
      b.build(G, false);
    };
    const trailer = (G: THREE.Group, x: number, z: number, yaw = 0) => {
      const T = new THREE.Group(); T.position.set(x, 0, z); T.rotation.y = yaw;
      const siding = M("trailerSiding", "#e8dcc0"), trim = M("trailerTrim", "#2f7f8c");
      T.add(bx(siding, -4.6, 0.7, -1.7, 4.6, 3.5, 1.7));
      T.add(bx(trim, -4.7, 3.5, -1.8, 4.7, 3.85, 1.8)); // roof
      T.add(bx(trim, -4.65, 0.55, -1.75, 4.65, 0.85, 1.75)); // skirt stripe
      for (const wx of [-3.4, -1.2, 2.6]) {
        T.add(bx(white, wx - 0.75, 1.9, 1.68, wx + 0.75, 3.0, 1.78));
        T.add(bx(glassSolid, wx - 0.62, 2.02, 1.78, wx + 0.62, 2.88, 1.84));
        T.add(bx(white, wx - 0.05, 2.02, 1.84, wx + 0.05, 2.88, 1.88));
      }
      // door with little dog door (front, right of centre)
      T.add(bx(trim, 0.55, 0.7, 1.68, 1.85, 3.3, 1.82));
      T.add(bx(glassSolid, 0.8, 2.35, 1.82, 1.38, 3.05, 1.88));
      T.add(sph(yellow, 0.09, 1.68, 2.0, 1.92));
      T.add(bx(black, 0.82, 0.78, 1.8, 1.58, 1.32, 1.9)); // dog-door hole (dark)
      T.add(bx(planks, 0.35, 0.32, 1.85, 2.05, 0.55, 2.7)); // steps
      T.add(bx(planks, 0.5, 0.05, 2.6, 1.9, 0.3, 3.3));
      for (const wx of [-3.2, 3.2]) {
        const wheel = cyl(black, 0.55, 0.55, 0.35, wx, 0.55, 1.32, 18);
        wheel.rotation.x = Math.PI / 2; T.add(wheel);
      }
      // awning + string lights
      const awn = bx(M("awning", "#c25a7a"), -4.4, 3.25, 1.8, 0.2, 3.42, 3.6);
      awn.rotation.x = 0.18; T.add(awn);
      for (let i = 0; i < 7; i++) T.add(sph(new THREE.MeshBasicMaterial({ color: "#ffd98a" }), 0.09, -4.1 + i * 0.68, 3.05 - Math.sin(i) * 0.08, 3.55));
      T.traverse((o) => { o.frustumCulled = false; });
      G.add(T);
      return T;
    };
    const fenceRun = (G: THREE.Group, x0: number, x1: number, z: number) => {
      for (let x = x0; x <= x1; x += 1.1) G.add(bx(planks, x - 0.09, 0, z - 0.06, x + 0.09, 1.25, z + 0.06));
      G.add(bx(wood, x0, 0.95, z - 0.05, x1, 1.1, z + 0.05));
      G.add(bx(wood, x0, 0.35, z - 0.05, x1, 0.5, z + 0.05));
    };
    const roadStrip = (G: THREE.Group, zc: number, w = 90) => {
      const r = mesh(new THREE.PlaneGeometry(w, 5.2), asphalt, 0, 0.01, zc);
      r.rotation.x = -Math.PI / 2; r.castShadow = false; G.add(r);
      for (let x = -28; x <= 28; x += 4) G.add(bx(yellow, x, 0.03, zc - 0.14, x + 2.0, 0.06, zc + 0.14));
      G.add(bx(white, -w / 2, 0.03, zc - 2.45, w / 2, 0.06, zc - 2.25));
      G.add(bx(white, -w / 2, 0.03, zc + 2.25, w / 2, 0.06, zc + 2.45));
    };

    // ---------- camp set: trailer, yard fence+gate, lake, dock, road ----------
    {
      const G = this.camp;
      ground(G);
      const lake = mesh(new THREE.PlaneGeometry(160, 55), teal, 0, -0.25, -38);
      lake.rotation.x = -Math.PI / 2; lake.castShadow = false; G.add(lake);
      for (let i = 0; i < 14; i++) {
        const wcap = sph(white, 1, -36 + ((i * 53) % 72), -0.12, -16 - ((i * 29) % 22), 2.4, 0.14, 0.7);
        wcap.castShadow = false; G.add(wcap);
      }
      for (let i = 0; i < 5; i++) {
        const hill = sph(M("hill" + (i % 3), ["#7d8c5a", "#8a9668", "#6e7f52"][i % 3]), 15, -44 + i * 22, -5, -52 - (i % 2) * 8, 1.3, 0.42, 0.7);
        hill.castShadow = false; G.add(hill);
      }
      trailer(G, -1.3, -5.5);
      fenceRun(G, -9.5, -1.38, 1.8);
      fenceRun(G, 1.38, 9.5, 1.8);
      // gate (animated, hinged at x=-1.6)
      const GT = this.gate; GT.position.set(-1.38, 0, 1.8);
      for (let i = 0; i < 3; i++) GT.add(bx(planks, 0.25 + i * 1.1, 0, -0.06, 0.43 + i * 1.1, 1.25, 0.06));
      GT.add(bx(wood, 0, 0.95, -0.05, 3.2, 1.1, 0.05));
      GT.add(bx(wood, 0, 0.35, -0.05, 3.2, 0.5, 0.05));
      GT.traverse((o) => { o.frustumCulled = false; }); G.add(GT);
      // dog-door flap on trailer door (animated)
      const DF = this.dogDoorFlap; DF.position.set(-0.3, 1.32, -3.62);
      DF.add(bx(M("flap", "#8a5a44"), -0.36, -0.72, -0.04, 0.36, 0, 0.04));
      DF.traverse((o) => { o.frustumCulled = false; }); G.add(DF);
      roadStrip(G, 5.6);
      // dock + fishing boat right
      G.add(bx(planks, 5.2, 0.25, -13.5, 7.4, 0.5, -7.5));
      const boat = new THREE.Group(); boat.position.set(8.6, -0.1, -11); boat.rotation.y = 0.4;
      boat.add(bx(M("boatHull", "#2f6fb5"), -1.9, 0, -0.75, 1.9, 0.75, 0.75));
      boat.add(sph(M("boatHull2", "#2f6fb5"), 0.75, 1.9, 0.38, 0, 1, 0.5, 1));
      boat.add(bx(planks, -1.2, 0.75, -0.6, -0.4, 0.95, 0.6));
      boat.add(bx(planks, 0.6, 0.75, -0.6, 1.24, 0.95, 0.6));
      G.add(boat);
      // picnic table + cooler left
      G.add(bx(planks, -7.6, 0.95, -1.38, -5.2, 1.12, -0.2));
      for (const lx of [-7.3, -5.5]) G.add(bx(wood, lx, 0, -1.3, lx + 0.22, 0.95, -0.3));
      G.add(bx(red, -6.9, 1.12, -1.2, -6.1, 1.62, -0.65));
      trees(G, [[-12, -8, 8], [11.3, -6, 9], [-14, -2, 7], [14, 0, 8], [-10.5, -13, 10], [12.5, -13, 9], [-16, -10, 9], [17, -9, 10]]);
      const b = new Batch();
      for (let i = 0; i < 10; i++) prop(b, kit, i % 2 ? "flower_redA" : "flower_yellowA", -9 + i * 2.0, 0, 0.6 + (i % 3) * 0.5, 0.9);
      b.build(G, false);
      R.add(G);
    }
    // ---------- interior set: trailer living room ----------
    {
      const G = this.interior;
      const floor = mesh(new THREE.PlaneGeometry(30, 22), planks, 0, -0.02, 0);
      floor.rotation.x = -Math.PI / 2; floor.castShadow = false; G.add(floor);
      G.add(bx(M("wallWarm", "#f0dfc0"), -11, 0, -4.2, 11, 7.5, -3.8)); // back wall
      G.add(bx(M("wallSide", "#e3d0ae"), -11, 0, -4.2, -10.6, 7.5, 6));
      G.add(bx(M("wallSide2", "#e3d0ae"), 10.6, 0, -4.2, 11, 7.5, 6));
      // big window with lake view (painted sky/lake bands, no text)
      G.add(bx(white, -6.2, 2.2, -3.82, -1.8, 5.6, -3.68));
      G.add(bx(M("winSky", "#9fd0ee"), -5.95, 4.1, -3.68, -2.05, 5.35, -3.62));
      G.add(bx(teal, -5.95, 2.45, -3.68, -2.05, 4.1, -3.62));
      G.add(bx(white, -4.1, 2.45, -3.62, -3.9, 5.35, -3.56));
      for (const cx of [-6.5, -1.5]) G.add(bx(M("curtain", "#c25a7a"), cx - 0.35, 2.0, -3.6, cx + 0.35, 5.9, -3.4));
      // door with dog door right
      G.add(bx(M("doorTeal", "#2f7f8c"), 3.4, 0, -3.85, 5.4, 5.2, -3.65));
      G.add(bx(glassSolid, 3.75, 3.4, -3.65, 5.05, 4.8, -3.58));
      G.add(bx(black, 3.95, 0.08, -3.66, 4.85, 1.15, -3.56)); // dog-door hole
      G.add(sph(yellow, 0.1, 5.15, 2.6, -3.5));
      // sofa, rug, lamp, kitchen counter, photos (blank frames, no text)
      G.add(bx(M("sofa", "#7b5ac9"), -6.8, 0.35, -2.6, -2.2, 1.25, -0.9));
      G.add(bx(M("sofaBack", "#6a4cb0"), -6.8, 1.25, -2.6, -2.2, 2.3, -2.05));
      for (const ax of [-6.9, -2.3]) G.add(bx(M("sofaArm", "#6a4cb0"), ax, 0.35, -2.6, ax + 0.55, 1.7, -0.9));
      G.add(bx(M("cushion", "#e8b93a"), -5.6, 1.3, -2.0, -4.6, 2.15, -1.75));
      const rug = mesh(new THREE.CircleGeometry(3.1, 28), M("rug", "#c25a7a"), -0.6, 0.02, 1.2);
      rug.rotation.x = -Math.PI / 2; rug.castShadow = false; G.add(rug);
      const rugIn = mesh(new THREE.CircleGeometry(2.2, 28), M("rugIn", "#e8a0b4"), -0.6, 0.04, 1.2);
      rugIn.rotation.x = -Math.PI / 2; rugIn.castShadow = false; G.add(rugIn);
      G.add(cyl(steelD, 0.07, 0.09, 2.6, 7.6, 1.3, -2.4, 10));
      G.add(mesh(new THREE.ConeGeometry(0.75, 0.95, 16), M("lampShade", "#ffd98a"), 7.6, 2.95, -2.4));
      G.add(sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.3, 7.6, 2.65, -2.4));
      G.add(bx(cream, 6.2, 0, -3.6, 10.4, 1.7, -2.2)); // kitchen counter
      G.add(bx(M("counterTop", "#8a5a44"), 6.1, 1.7, -3.7, 10.5, 1.9, -2.1));
      G.add(cyl(red, 0.32, 0.38, 0.7, 7.2, 2.25, -2.9, 14)); // kettle
      for (let i = 0; i < 3; i++) {
        G.add(bx(wood, -0.6 + i * 1.7, 4.6, -3.78, 0.7 + i * 1.7, 5.9, -3.66));
        G.add(bx(M("photo" + i, ["#9fd0ee", "#a8d8a8", "#f2c9a0"][i]), -0.45 + i * 1.7, 4.75, -3.66, 0.55 + i * 1.7, 5.75, -3.6));
      }
      // dog bed + food bowl (Lulu/Bear corner)
      G.add(cyl(M("dogBed", "#2f6fb5"), 1.05, 1.2, 0.4, -8.6, 0.2, 0.8, 20));
      G.add(cyl(red, 0.42, 0.3, 0.28, 2.2, 0.14, 2.6, 16));
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // ---------- road set: close road, fence/trailer behind, trees ----------
    {
      const G = this.road;
      ground(G);
      roadStrip(G, 1.7);
      fenceRun(G, -13, 13, -3.6);
      trailer(G, -6.5, -8.5);
      trees(G, [[10, -7, 9], [13.5, -4, 8], [-13, -5, 8], [7.5, -10, 10], [-11, -11, 9]]);
      const b = new Batch();
      for (let i = 0; i < 8; i++) prop(b, kit, i % 2 ? "plant_bush" : "flower_purpleA", -11 + i * 3.1, 0, -3.0, 1.1);
      b.build(G, false);
      R.add(G);
    }
    // ---------- hospital set (golden) ----------
    {
      const G = this.hospital;
      ground(G);
      roadStrip(G, 4.6);
      G.add(bx(cream, -9, 0, -8.5, 9, 8.5, -5.5));
      G.add(bx(M("hospRoof", "#8f97a8"), -9.4, 8.5, -8.9, 9.4, 9.3, -5.1));
      G.add(bx(red, -0.35, 6.2, -5.45, 0.35, 8.0, -5.3)); // cross (no text)
      G.add(bx(red, -0.95, 6.85, -5.45, 0.95, 7.35, -5.3));
      for (let r2 = 0; r2 < 2; r2++) for (let i = 0; i < 6; i++) {
        const wx = -7.2 + i * 2.9, wy = 2.2 + r2 * 2.6;
        if (r2 === 0 && i >= 2 && i <= 3) continue;
        G.add(bx(glassSolid, wx - 0.85, wy, -5.52, wx + 0.85, wy + 1.7, -5.4));
      }
      G.add(bx(glassSolid, -1.7, 0, -5.52, 1.7, 3.4, -5.4)); // entrance
      G.add(bx(red, -2.6, 3.5, -5.6, 2.6, 3.95, -4.2)); // canopy
      trees(G, [[-11.3, -4, 8], [11.3, -4, 9], [-13, 0, 7], [13, 0, 8]]);
      R.add(G);
    }
    // ---------- award set: New York stage, curtain, bunting, skyline ----------
    {
      const G = this.award;
      const floor = mesh(new THREE.PlaneGeometry(60, 40), planks, 0, -0.02, 0);
      floor.rotation.x = -Math.PI / 2; floor.castShadow = false; G.add(floor);
      G.add(bx(M("curtainRed", "#8c2f3f"), -12, 0, -6.5, 12, 11, -5.8));
      for (let i = 0; i < 9; i++) G.add(bx(M("curtainFold" + (i % 2), i % 2 ? "#7a2836" : "#9c3647"), -11 + i * 2.7, 0, -5.85, -9.6 + i * 2.7, 11, -5.65));
      G.add(bx(gold, -12, 10.2, -5.9, 12, 11, -5.6)); // valance trim
      G.add(bx(planks, -7.5, 0, -4.6, 7.5, 0.9, 1.8)); // stage platform
      G.add(bx(wood, 4.6, 0.9, -2.2, 6.2, 2.6, -0.9)); // podium
      const disc = cyl(gold, 0.85, 0.85, 0.18, 0, 6.4, -5.5, 28); disc.rotation.x = Math.PI / 2; G.add(disc);
      const discIn = cyl(M("brass2", "#b07a3a"), 0.58, 0.58, 0.2, 0, 6.4, -5.48, 24); discIn.rotation.x = Math.PI / 2; G.add(discIn);
      for (let i = 0; i < 12; i++) { // bunting triangles
        const tri = mesh(new THREE.ConeGeometry(0.42, 0.85, 3), M("bunt" + (i % 4), ["#e86a2c", "#e8b93a", "#c25a7a", "#2f6fb5"][i % 4]),
          -8.25 + i * 1.3, 9.35 - Math.sin((i / 11) * Math.PI) * 0.7, -5.4);
        tri.rotation.z = Math.PI; tri.scale.z = 0.25; G.add(tri);
      }
      for (const sx of [-8.5, 8.5]) { // skyline silhouettes at sides
        for (let i = 0; i < 3; i++) {
          const h = 6 + i * 2.2;
          G.add(bx(M("skyline" + i, ["#5a6a86", "#6b7a96", "#4a5a76"][i]), sx + (i - 1) * 2.4 - 1.0, 0, -9 - i, sx + (i - 1) * 2.4 + 1.0, h, -7.5 - i));
        }
      }
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }
  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id !== 3 && id !== 4 && id !== 5 && id !== 6 && id !== 12 && id !== 14;
    }

    // ---- sets per shot ----
    this.camp.visible = id === 2 || id === 7 || id === 11 || id === 15;
    this.interior.visible = id === 3 || id === 4 || id === 5 || id === 6 || id === 12;
    this.road.visible = id === 1 || id === 8 || id === 9 || id === 10;
    this.hospital.visible = id === 13;
    this.award.visible = id === 14;
    this.pig.visible = true;
    this.dog.visible = id === 2 || id === 3 || id === 4 || id === 5 || id === 6 || id === 12 || id === 15;
    this.car1.visible = id === 1 || id === 8 || id === 9 || id === 10 || id === 11;
    this.car2.visible = id === 8 || id === 9 || id === 10;
    this.ambulance.visible = id === 13;
    this.cone.visible = id === 10;
    this.clock.visible = id === 5;
    this.medal.visible = id === 14 || id === 15;
    this.gate.rotation.y = id === 7 ? -1.15 * smooth((tau - 32.9) / 0.8) : id === 11 ? -0.9 : 0;
    this.dogDoorFlap.rotation.x = id === 7 ? -1.25 * smooth((tau - 30.54) / 0.9) * (1 - smooth((tau - 32.4) / 0.7)) : 0;

    // ---- hero posing per shot (anchors from words.json) ----
    const pigAt = (x: number, y: number, z: number, yaw: number, sc2 = 1.2, hop = 0, lie = 0) => {
      this.pig.position.set(x, y - lie * 0.35 + Math.abs(Math.sin(t * 7)) * hop, z);
      this.pig.rotation.order = "YXZ";
      this.pig.rotation.set(lie * 1.25, yaw, 0);
      this.pig.scale.set(sc2, sc2 * (1 - lie * 0.18), sc2);
      this.pigTail.rotation.z = Math.sin(t * 5.2) * 0.3 * (1 - lie);
      this.pigHead.rotation.y = Math.sin(t * 1.6) * 0.18 * (1 - lie);
      this.pigHead.rotation.z = lie * 0.35 + Math.sin(t * 2.3) * 0.04;
    };
    const dogAt = (x: number, y: number, z: number, yaw: number, sc2 = 1.25, hop = 0) => {
      this.dog.position.set(x, y + Math.abs(Math.sin(t * 8)) * hop, z);
      this.dog.rotation.set(0, yaw, 0);
      this.dog.scale.setScalar(sc2);
      this.dogHead.rotation.z = Math.sin(t * 3.1) * 0.07 - hop * 0.5;
      this.dogHead.rotation.y = Math.sin(t * 1.9) * 0.2;
    };
    const carAt = (G: THREE.Group, x: number, y: number, z: number, yaw: number, sc2 = 1.15) => {
      G.position.set(x, y, z); G.rotation.set(0, yaw, 0); G.scale.setScalar(sc2);
    };
    if (id === 1) { // hook: Lulu plays dead in road, red car stopped, driver amazed
      const lie = smooth((tau - 0.9) / 0.7);
      pigAt(-0.8, 0.12 + lie * 0.55, 1.9, 0.25, 1.32, 0, lie);
      const stop = smooth((tau - 1.7) / 0.9);
      carAt(this.car1, 4.9 - stop * 2.5, 0, 0.6, Math.PI + 0.06, 1.2);
    } else if (id === 2) { // setting: trailer by lake, Jack fishing, Bear + Lulu with Jo Ann
      pigAt(0.9, 0, 0.6, -0.5, 1.2, 0.04);
      dogAt(-3.1, 0, 1.2, 0.7, 1.2, 0.05);
      carAt(this.car1, 0, -50, 0, 0);
    } else if (id === 3) { // temporary guest becomes family (interior, hearts)
      const settle = smooth((tau - 15.2) / 1.2);
      pigAt(0.9 - settle * 0.5, 0, 1.7, -0.7, 1.24, 0.05 * (1 - settle));
      dogAt(-5.2, 0, 1.24, 0.9, 1.15, 0.04);
    } else if (id === 4) { // heart attack: Jo Ann slumped (cast), Lulu + Bear alarmed
      const alarm = smooth((tau - 18.34) / 0.8);
      pigAt(1.9, 0, 1.8, -1.15, 1.28, 0.03 + alarm * 0.06);
      dogAt(-3.4, 0, 2.0, 1.1, 1.25, alarm * 0.14);
    } else if (id === 5) { // alarm clock out window, Bear barks, nobody came
      const throwU = clamp01((tau - 20.9) / 1.5);
      this.clock.position.set(-3.6 + throwU * 3.4, 3.6 + Math.sin(throwU * Math.PI) * 1.6 - throwU * 2.9, -2.6 + throwU * 3.2);
      this.clock.rotation.set(throwU * 5, throwU * 3, throwU * 4);
      this.clock.scale.setScalar(1.15);
      pigAt(2.1, 0, 1.9, -1.0, 1.28, 0.04);
      dogAt(-4.6, 0, 2.1, 0.8, 1.3, tau > 22.6 ? 0.16 : 0.04);
    } else if (id === 6) { // luckily/unluckily: Lulu decides, size vs dog door gag
      const decide = smooth((tau - 25.33) / 1.0);
      pigAt(0.4 + decide * 2.2, 0, 1.6 - decide * 1.24, -0.9 + decide * 0.5, 1.38, 0.07);
      dogAt(-5.4, 0, 1.8, 1.0, 1.2, 0.1);
    } else if (id === 7) { // squeeze through dog door, push gate, head to road
      const sq = smooth((tau - 30.54) / 1.7);
      const gateU = smooth((tau - 32.7) / 1.0);
      const x = -0.3 + sq * 0.9 + gateU * 1.4;
      const z = -3.4 + sq * 2.6 + gateU * 3.4;
      const squeeze = Math.sin(clamp01((tau - 30.54) / 1.7) * Math.PI);
      pigAt(x, 0.25 * (1 - sq), z, Math.PI / 2 - 0.25 + gateU * 0.3, 1.28, 0.05);
      this.pig.scale.set(1.28 * (1 - squeeze * 0.22), 1.28 * (1 + squeeze * 0.12), 1.28);
    } else if (id === 8) { // walks into road, lies before traffic, plays dead
      const walk = smooth((tau - 34.1) / 1.6);
      const lie = smooth((tau - 36.0) / 0.8);
      pigAt(-3.2 + walk * 2.7, 0.1 + lie * 0.55, 1.9, 0.15, 1.32, 0.07 * (1 - lie), lie);
      carAt(this.car1, 8.0 - smooth((tau - 35.2) / 1.8) * 3.4, 0, 0.5, Math.PI, 1.2);
      carAt(this.car2, -8.5 + smooth((tau - 34.6) / 2.2) * 5.0, 0, 3.1, 0, 1.15);
    } else if (id === 9) { // cars swerve; Lulu checks Jo Ann, returns to road
      const cyc = clamp01((tau - 38.49) / 2.6);
      const go = Math.sin(cyc * Math.PI);
      pigAt(-0.5 - go * 3.4, 0.1 + (1 - go) * 0.5, 1.9 + go * 1.6, go > 0.5 ? 2.6 : 0.2, 1.3, 0.09 * go, (1 - go) * 0.9);
      const swerve = Math.sin(clamp01((tau - 37.39) / 1.4) * Math.PI);
      carAt(this.car1, 6.5 - clamp01((tau - 37.1) / 2.8) * 13, 0, 0.5 - swerve * 1.2, Math.PI + swerve * 0.35, 1.2);
      carAt(this.car2, -7 + clamp01((tau - 38.2) / 2.8) * 14, 0, 3.2 + swerve * 0.9, -swerve * 0.3, 1.15);
    } else if (id === 10) { // furry traffic cone analogy: cone beside Lulu, cars edge round
      const lie = 0.92;
      pigAt(-1.1, 0.62, 1.9, 0.2, 1.32, 0, lie);
      this.cone.position.set(1.3, 0, 1.5);
      this.cone.rotation.set(0, Math.sin(t * 2) * 0.1, Math.sin(t * 3.4) * 0.05);
      this.cone.scale.setScalar(1.2);
      carAt(this.car1, 5.4 - Math.sin(clamp01((tau - 42.56) / 2.4) * Math.PI) * 1.1, 0, 0.5, Math.PI + 0.18, 1.2);
      carAt(this.car2, -6.2 + Math.sin(clamp01((tau - 43.2) / 2.2) * Math.PI) * 1.24, 0, 2.2, -0.15, 1.15);
    } else if (id === 11) { // driver stops, gets out, follows Lulu home through gate
      const stop = smooth((tau - 46.6) / 1.0);
      carAt(this.car1, 8.2 - stop * 3.4, 0, 5.2, Math.PI, 1.2);
      const lead = smooth((tau - 48.34) / 1.4);
      pigAt(1.6 - lead * 2.0, 0, 4.6 - lead * 3.4, 2.75, 1.28, 0.08);
    } else if (id === 12) { // inside: distress, driver calls ambulance, Lulu watches
      pigAt(0.7, 0, 2.2, -0.8, 1.28, 0.03);
      dogAt(-4.8, 0, 1.7, 1.0, 1.2, 0.05);
    } else if (id === 13) { // fifteen minutes, survived surgery: ambulance golden
      pigAt(-3.4, 0, 2.9, 0.55, 1.24, 0.05);
      carAt(this.ambulance, 4.6 - smooth((tau - 53.85) / 2.2) * 1.38, 0, 3.4, Math.PI + 0.08, 1.2);
    } else if (id === 14) { // ASPCA hero award New York, television celebrity
      const proud = smooth((tau - 58.57) / 1.2);
      pigAt(0, 0.9, -0.6, -0.35, 1.28, 0.04 + proud * 0.05);
      this.pigHead.rotation.z = -0.14 * proud;
    } else if (id === 15) { // callback: temporary guest, family, playing dead brought her back
      const lie = Math.sin(clamp01((tau - 64.35) / 1.8) * Math.PI) * 0.85;
      pigAt(0.1, 0.08 + lie * 0.5, 2.5, -0.45, 1.32, 0.05 * (1 - lie), lie);
      dogAt(-4.5, 0, 2.2, 0.8, 1.25, 0.06);
    }

    // ---- hearts / confetti ----
    this.hearts.forEach((h, i) => {
      h.visible = id === 3 || id === 15;
      if (!h.visible) return;
      const cyc = ((t * 0.18 + i / 10) % 1);
      h.position.set(-2.5 + ((i * 53) % 55) / 10, 2.2 + cyc * 3.2, 1.2 + ((i * 37) % 30) / 14);
      h.scale.setScalar(0.7 + cyc * 0.7);
      (h.material as THREE.MeshBasicMaterial).opacity = 0.85 * Math.sin(cyc * Math.PI);
    });
    this.confetti.forEach((cf, i) => {
      cf.visible = id === 14;
      if (!cf.visible) return;
      const cyc = ((t * 0.16 + i / 30) % 1);
      cf.position.set(-8 + ((i * 61) % 160) / 10, 8.2 - cyc * 7.4, -3 + ((i * 37) % 70) / 10);
      cf.rotation.set(t * (2 + (i % 5)), t * 3 + i, i);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
