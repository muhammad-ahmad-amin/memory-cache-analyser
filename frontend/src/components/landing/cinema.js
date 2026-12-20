import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { stackPose } from "./stackMotion";

const ease = (a, b, t) => T.MathUtils.smootherstep(t, a, b);
const mix = T.MathUtils.lerp;
export function mount(canvas, labels) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1, 0.05, 80);
  const room = new RoomEnvironment(),
    pm = new T.PMREMGenerator(renderer),
    env = pm.fromScene(room);
  room.dispose();
  pm.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.77;
  const sun = new T.DirectionalLight(0xfff6e7, 1.42);
  sun.position.set(4, 10, -4);
  scene.add(sun, new T.HemisphereLight(0xd5f7ff, 0x97ccea, 0.54));
  scene.fog = new T.FogExp2(0xfaf9f3, 0.007);
  let seed = 827;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const maps = [];
  function paint(n, draw) {
    const c = document.createElement("canvas");
    c.width = c.height = n;
    draw(c.getContext("2d"), n);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    maps.push(map);
    return map;
  }
  function metal(color, metalness = 0.55, roughness = 0.31) {
    return new T.MeshStandardMaterial({ color, metalness, roughness });
  }
  function group(parent = scene) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  function mesh(parent, geo, m, x, y, z) {
    const o = new T.Mesh(geo, m);
    parent.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function plate(g, m, w, h, d, y, r = 0.03, x = 0, z = 0) {
    return mesh(g, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z);
  }
  function surface(g, map, size, y, opacity = 1) {
    const o = mesh(
      g,
      new T.PlaneGeometry(size, size),
      new T.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        opacity,
      }),
      0,
      y,
      0,
    );
    o.rotation.x = -Math.PI / 2;
    return o;
  }
  function batch(g, m, list) {
    const o = new T.InstancedMesh(new T.BoxGeometry(), m, list.length);
    const t = new T.Object3D();
    list.forEach(([x, y, z, w, h, d], i) => {
      t.position.set(x, y, z);
      t.scale.set(w, h, d);
      t.updateMatrix();
      o.setMatrixAt(i, t.matrix);
    });
    g.add(o);
    return o;
  }
  const gold = metal(0xffb34a, 0.74, 0.25),
    steel = metal(0xd6e4ee, 0.84, 0.26),
    pcb = metal(0x03756c, 0.32),
    blue = metal(0x115073, 0.45),
    ceramic = metal(0x335773, 0.24);
  const shadow = paint(256, (c) => {
    const grad = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "#0d384a");
    grad.addColorStop(0.53, "#164961ac");
    grad.addColorStop(1, "#16496100");
    c.fillStyle = grad;
    c.fillRect(0, 0, 256, 256);
  });
  const board = paint(2048, (c, n) => {
    c.fillStyle = "#f7f8f3";
    c.fillRect(0, 0, n, n);
    c.translate(n / 2, n / 2);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      for (let k = -35; k <= 35; k++) {
        const x = k * 6,
          dx = k * 5,
          y = 243 + Math.floor(Math.abs(k) / 7) * 37 + random() * 20,
          end = y + Math.abs(dx) + random() * 440 + 40;
        c.strokeStyle = k % 7 ? "#b5d0ce" : "#85aaa9";
        c.lineWidth = k % 9 ? 1.3 : 3;
        c.beginPath();
        c.moveTo(x, 182);
        c.lineTo(x, y);
        c.lineTo(x + dx, y + Math.abs(dx));
        c.lineTo(x + dx, end);
        c.stroke();
        c.beginPath();
        c.arc(x + dx, end, 3, 0, 7);
        c.stroke();
      }
    }
  });
  surface(scene, board, 22, -0.02);
  surface(scene, shadow, 9, -0.01, 0.83).position.set(-0.25, -0.01, 0.45);
  const packages = [],
    leads = [];
  for (let i = 0; i < 4; i++) {
    const side = group();
    side.rotation.y = (i * Math.PI) / 2;
    const smd = [],
      ends = [];
    for (let k = -11; k <= 11; k++) {
      const x = k * 0.21,
        z = 2.67 + Math.floor(random() * 3) * 0.19;
      if (random() < 0.35) continue;
      smd.push([x, 0.05, z, 0.105, 0.1, 0.23]);
      for (const s of [-1, 1])
        ends.push([x, 0.05, z + s * 0.117, 0.11, 0.112, 0.056]);
    }
    batch(side, ceramic, smd);
    batch(side, steel, ends);
    for (let j = 0; j < 3; j++) {
      const pulse = mesh(
        side,
        new T.BoxGeometry(0.023, 0.015, 0.38),
        new T.MeshBasicMaterial({ color: j === 1 ? 0xf47b23 : 0x129d9b }),
        0,
        0,
        0,
      );
      leads.push({ pulse, k: [-26, 4, 19][j], phase: random() });
    }
  }
  const lidMap = paint(1024, (c, n) => {
    c.fillStyle = "#d3dce0";
    c.fillRect(0, 0, n, n);
    for (let i = 0; i < 13000; i++) {
      c.fillStyle = random() < 0.5 ? "#ffffff1c" : "#48678013";
      c.fillRect(random() * n - 120, random() * n, random() * 370, 0.7);
    }
    c.fillStyle = "#164260";
    c.font = "bold 155px Arial";
    c.fillText("memprof", 249, 545);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = i ? "#047c88" : "#ea6628";
      c.beginPath();
      c.moveTo(120, 470 + i * 40);
      c.lineTo(197 + i * 14, 445 + i * 40);
      c.lineWidth = 24;
      c.strokeStyle = c.fillStyle;
      c.stroke();
    }
    c.font = "bold 27px monospace";
    c.fillStyle = "#42637a";
    c.fillText("M P   /   6 4     •     C A C H E   L A B", 128, 637);
    for (let i = 0; i < 17; i++)
      for (let j = 0; j < 17; j++)
        if (random() < 0.54) c.fillRect(798 + i * 7, 797 + j * 7, 7, 7);
    c.fillText("C++    01    /    0032", 101, 904);
    c.beginPath();
    c.moveTo(75, 75);
    c.lineTo(139, 75);
    c.lineTo(75, 139);
    c.fill();
  });
  const banks = paint(512, (c, n) => {
    c.fillStyle = "#0a526f";
    c.fillRect(0, 0, n, n);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 64,
          y = j * 128;
        c.fillStyle = ["#098e9d", "#287aa6", "#16568c", "#22968d"][
          Math.floor(random() * 4)
        ];
        c.fillRect(x + 3, y + 5, 58, 116);
        for (let k = 0; k < 23; k++) {
          c.fillStyle = "#afe9f87c";
          c.fillRect(x + 7, y + 9 + k * 4.8, 48, 1);
        }
      }
  });
  const die = metal(0xffffff, 0.48, 0.39);
  die.map = banks;
  const rings = [];
  for (let i = 0; i < 4; i++) {
    const g = group();
    packages.push(g);
    const w = 4.8 - i * 0.17;
    plate(g, i % 2 ? blue : pcb, w, 0.145, w, 0.08, 0.055);
    plate(g, gold, w - 0.09, 0.026, w - 0.09, 0.155);
    plate(g, pcb, w - 0.14, 0.038, w - 0.14, 0.18);
    const pins = [],
      caps = [];
    for (let j = 0; j < 64; j++) {
      const x = ((j - 31.5) * (w - 0.54)) / 64;
      for (const s of [-1, 1]) {
        const z = s * (w / 2 - 0.04);
        pins.push(
          [x, 0.08, z, 0.032, 0.086, 0.09],
          [z, 0.08, x, 0.09, 0.086, 0.032],
        );
        if (j % 4 !== 0) {
          const a = z - s * 0.144;
          caps.push(
            [x, 0.218, a, 0.042, 0.046, 0.12],
            [a, 0.218, x, 0.12, 0.046, 0.042],
          );
        }
      }
    }
    batch(g, gold, pins);
    batch(g, steel, caps);
    plate(g, steel, w - 0.62, 0.052, w - 0.62, 0.22);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const b = (w - 0.68) / 2;
        plate(
          g,
          die,
          b - 0.05,
          0.066,
          b - 0.05,
          0.27,
          0.02,
          (x * b) / 2,
          (z * b) / 2,
        );
      }
    const rim = new T.MeshBasicMaterial({ color: 0xff992d, transparent: true });
    plate(g, rim, w + 0.01, 0.039, w + 0.01, 0.14);
    rings.push(rim);
    surface(g, shadow, w * 0.98, 0.312, 0.4);
  }
  const lid = group(packages[3]);
  plate(lid, steel, 4.06, 0.13, 4.06, 0.34, 0.058);
  plate(lid, steel, 3.83, 0.25, 3.83, 0.49, 0.12);
  const brushed = metal(0xd5e1e9, 0.48, 0.43);
  brushed.map = lidMap;
  plate(lid, brushed, 3.62, 0.015, 3.62, 0.612, 0.007);
  const tiles = [];
  for (let i = 0; i < 9; i++) {
    const g = group(packages[0]);
    tiles.push(g);
    g.position.set((i - 3.5) * 0.417, 0, 0);
    const tile = metal(0x148da2, 0.21, 0.55);
    plate(g, tile, 0.393, 0.18, 0.64, 0, 0.035);
    const map = paint(128, (c) => {
      c.fillStyle = "white";
      c.textAlign = "center";
      c.font = "bold 72px monospace";
      c.fillText(i, 64, 88);
    });
    surface(g, map, 0.38, 0.093);
  }
  const trail = mesh(
    scene,
    new T.CylinderGeometry(0.023, 0.023, 1, 12),
    new T.MeshBasicMaterial({ color: 0xff9a26 }),
    0,
    0,
    0,
  );
  const bead = mesh(
    scene,
    new T.SphereGeometry(0.085),
    new T.MeshBasicMaterial({ color: 0xffad20 }),
    0,
    0,
    0,
  );
  const glow = paint(128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "white");
    grad.addColorStop(0.25, "#ffb735eb");
    grad.addColorStop(1, "#ff680000");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
  bead.add(
    new T.Sprite(new T.SpriteMaterial({ map: glow, depthWrite: false })),
  );
  let w, h;
  const pos = new T.Vector3();
  function draw(p, time, index) {
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      renderer.setPixelRatio(
        Math.min(devicePixelRatio, 1.4, Math.sqrt(1700000 / (w * h))),
      );
      renderer.setSize(w, h, false);
    }
    const mobile = w < 760,
      aspect = w / h;
    const { gaps, open } = stackPose((p - 0.11) / 0.43);
    const dive = ease(0.61, 0.82, p),
      again = ease(0.84, 0.96, p);
    let y = 0.01;
    packages.forEach((g, i) => {
      if (i) y += 0.321 + 1.28 * gaps[3 - i] + ease(0.58, 0.708, p) * 9;
      g.position.y = y;
      g.visible = y < 9;
      rings[i].opacity =
        i === 3
          ? 0
          : ease(0.17 + (2 - i) * 0.14, 0.25 + (2 - i) * 0.14, p) * (1 - dive);
    });
    lid.position.y = ease(0.565, 0.69, p) * 5;
    tiles.forEach((g, i) => {
      g.visible = i === 8 ? p > 0.86 : p > 0.665;
      g.position.x = (i - 3.5) * 0.417 - 0.21 * again + (i === 8 ? 0.105 : 0);
      g.position.y =
        0.19 +
        0.48 *
          (i === 8 ? again : ease(0.67 + i * 0.006, 0.773 + i * 0.006, p)) +
        0.22 * again * (index === i);
      g.children[0].material.color.set(
        i === index && again > 0.3 ? 0xe85d14 : i === 8 ? 0x236285 : 0x038e82,
      );
    });
    const top = Math.min(y, 5) + 0.16;
    const signal = open;
    bead.visible = trail.visible = p > 0.1 && p < 0.66;
    bead.position.set(-0.16, mix(top, 0.27, signal), 2.48);
    trail.scale.y = Math.max(0.001, top - bead.position.y);
    trail.position.set(-0.16, top - trail.scale.y / 2, 2.48);
    leads.forEach(({ pulse, k, phase }) => {
      const v = ((time * 0.38 + phase) % 1) * 5;
      const dx = Math.min(Math.abs(k) * 5, v * 67);
      pulse.position.set(
        ((k * 6 + Math.sign(k) * dx) * 22) / 2048,
        0,
        2.47 + v,
      );
      pulse.rotation.y =
        dx === Math.abs(k) * 5 ? 0 : (Math.sign(k) * Math.PI) / 4;
    });
    const angle = mix(
      -0.58 + 0.055 * Math.sin(time * 0.58) + open * 0.99,
      0,
      dive,
    );
    const elevation = mix(
      0.71 + 0.022 * Math.sin(time * 0.8) - open * 0.46,
      1.21,
      dive,
    );
    const distance = mix(
      Math.max(
        13.1 + open * 4.6,
        (mobile ? 14.7 + open * 2 : 22 + open * 0.5) / aspect,
      ),
      Math.max(6.2, (mobile ? 9.5 : 14.6) / aspect),
      dive,
    );
    const target = mix(0.7 + open * 1.91, 0.43, dive);
    camera.position.setFromSphericalCoords(
      distance,
      Math.PI / 2 - elevation,
      angle,
    );
    camera.position.y += target;
    camera.lookAt(0, target, 0);
    camera.setViewOffset(w, h, mobile ? 0 : -w * 0.186, h * 0.045, w, h);
    sun.position.x = mix(4 + Math.sin(time * 0.74) * 3, 8, dive);
    renderer.render(scene, camera);
    labels.forEach((label, i) => {
      const g = packages[3 - i];
      pos.set(2.24, g.position.y + 0.19, -1).project(camera);
      const x = Math.min(
        w - (mobile ? 48 : 116),
        Math.max(w * (mobile ? 0.75 : 0.844), ((pos.x + 1) * w) / 2),
      );
      label.style.transform =
        "translate(" +
        x +
        "px," +
        ((1 - pos.y) * h) / 2 +
        "px) translateY(-50%)";
      label.style.opacity =
        ease(0.115 + i * 0.11, 0.17 + i * 0.11, p) * (1 - ease(0.59, 0.65, p));
    });
  }
  return {
    draw,
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      maps.forEach((m) => m.dispose());
      env.dispose();
      renderer.dispose();
    },
  };
}
