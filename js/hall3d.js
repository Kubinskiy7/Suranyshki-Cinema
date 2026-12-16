// 3D-зал на Three.js. Размеры в метрах. Места рисуются одним InstancedMesh, поэтому даже 650 кресел работают плавно.
function mountHall(el, H, taken, film, cb) {
  const w = el.clientWidth, h = el.clientHeight, pitch = H.pitch || .6, W = H.cols * pitch;
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setSize(w, h); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090c10); scene.fog = new THREE.Fog(0x090c10, 70, 170);
  const cam = new THREE.PerspectiveCamera(50, w / h, .1, 400);
  const col = new THREE.Color(H.col);

  // 1. Раскладка рядов: у VIP-рядов больше расстояние и выше ступень
  const rows = []; let z = 5, y = 0;
  for (let i = 0; i < H.rows; i++) {
    const vip = i >= H.rows - H.vip, step = vip ? 1.7 : (H.rp || 1.1);
    if (i) { z += step; y += H.rise || .38; }
    rows.push({i, vip, n: rowCols(H, i), z, y, step});
  }
  const last = rows[rows.length - 1], zB = last.z + 3;
  const sw = W * H.scr, sh = sw / H.asp, hMax = Math.max(last.y + 6, sh + 3);
  const extra = H.kids ? 7 : 0, xl = -(W / 2 + 1.6), xr = W / 2 + 1.6 + extra;

  // 2. Камера: заезжает снаружи зала (стены прозрачны с обратной стороны) и дальше крутится мышью или пальцем
  const goal = new THREE.Vector3(extra / 2, last.y + 9 + W * .2, zB + 8 + W * .55);
  cam.position.set(goal.x + W + 14, goal.y + 14, goal.z + 16);
  const controls = new THREE.OrbitControls(cam, renderer.domElement);
  controls.target.set(extra / 2, 1 + sh / 2, zB * .35);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.02; controls.minDistance = 3; controls.maxDistance = 120;

  scene.add(new THREE.HemisphereLight(0x9fb0c4, 0x0a0c10, .85));
  const lamp = new THREE.PointLight(new THREE.Color(film.c1), 1.6, 70); lamp.position.set(0, sh / 2, 4); scene.add(lamp);
  const top = new THREE.PointLight(0xffffff, .7, 90); top.position.set(0, hMax - 1, zB * .5); scene.add(top);

  // 3. Комната: стены видны только изнутри
  const wallMat = new THREE.MeshStandardMaterial({color: H.kids ? 0x2d2547 : 0x12171d, roughness: 1});
  const plane = (pw, ph, mat, x, yy, zz, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat); m.position.set(x, yy, zz); m.rotation.set(rx, ry, 0); scene.add(m); return m; };
  const RW = xr - xl, cx = (xl + xr) / 2;
  plane(zB + 2, hMax, wallMat, xl, hMax / 2, zB / 2, 0, Math.PI / 2);
  plane(zB + 2, hMax, wallMat, xr, hMax / 2, zB / 2, 0, -Math.PI / 2);
  plane(RW, hMax, wallMat, cx, hMax / 2, zB, 0, Math.PI);
  plane(RW, zB + 2, new THREE.MeshStandardMaterial({color: 0x0c1015}), cx, hMax, zB / 2, Math.PI / 2, 0);
  plane(RW, zB + 2, new THREE.MeshStandardMaterial({color: col.clone().multiplyScalar(.1), roughness: 1}), cx, 0, zB / 2, -Math.PI / 2, 0);
  const led = new THREE.MeshBasicMaterial({color: col});
  for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(RW - 1, .08, .25), led); b.position.set(cx, hMax - .05, 2 + k * zB / 6); scene.add(b); }

  // 4. Ступени с подсветкой
  const stepMat = new THREE.MeshStandardMaterial({color: col.clone().multiplyScalar(.13), roughness: 1});
  rows.forEach(r => {
    const hh = r.y + .3, b = new THREE.Mesh(new THREE.BoxGeometry(W + 2.8, hh, r.step), stepMat);
    b.position.set(0, r.y - hh / 2, r.z); scene.add(b);
    const s = new THREE.Mesh(new THREE.BoxGeometry(W + 2.8, .04, .03), led); s.position.set(0, r.y - .06, r.z - r.step / 2); scene.add(s);
  });

  // 5. Экраны (с лёгким изгибом)
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = Math.round(1024 / H.asp);
  const c2 = cv.getContext("2d"), gr = c2.createLinearGradient(0, 0, 1024, cv.height);
  gr.addColorStop(0, film.c1); gr.addColorStop(1, film.c2); c2.fillStyle = gr; c2.fillRect(0, 0, 1024, cv.height);
  c2.fillStyle = "#fff"; c2.textAlign = "center"; c2.font = "bold 90px Georgia"; c2.fillText(film.title, 512, cv.height / 2 + 30, 940);
  const smat = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide});
  const strip = (pts, hh, mat) => {
    const pos = [], uv = [], idx = [];
    pts.forEach((p, k) => { const u = k / (pts.length - 1); pos.push(p[0], 1, p[1], p[0], 1 + hh, p[1]); uv.push(u, 0, u, 1); if (k) { const a = (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    scene.add(new THREE.Mesh(g, mat));
  };
  const bend = (H.curve || .02) * sw, N = 28, front = [];
  for (let k = 0; k <= N; k++) { const x = (k / N - .5) * sw; front.push([x, bend * Math.pow(2 * x / sw, 2)]); }
  strip(front, sh, smat);
  if (H.id === "screenx") {   // боковые экраны: растут из краёв главного и плавно уходят вдоль стен
    const dim = new THREE.MeshBasicMaterial({map: smat.map, color: 0xbbbbbb, side: THREE.DoubleSide});
    [[-sw / 2, xl + .05], [sw / 2, xr - .05]].forEach(([x0, x2]) => {
      const e = bend, L = zB * .6, pts = [];
      for (let k = 0; k <= 20; k++) { const t = k / 20; pts.push([(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * x2 + t * t * x2, (1 - t) * (1 - t) * e + 2 * (1 - t) * t * e + t * t * L]); }
      strip(pts, sh, dim);
    });
  }
  if (H.id === "imax" || H.id === "onyx") { const g = new THREE.Mesh(new THREE.PlaneGeometry(sw + .6, sh + .6), led); g.position.set(0, 1 + sh / 2, -.06); scene.add(g); }

  // 6. Места (один InstancedMesh)
  const part = (x, yy, zz, a, b, c) => { const g = new THREE.BoxGeometry(a, b, c); g.translate(x, yy, zz); return g; };
  let sg;
  if (H.kids) { sg = new THREE.SphereGeometry(.38, 18, 12); sg.scale(1, .75, 1); sg.translate(0, .28, 0); }
  else sg = THREE.BufferGeometryUtils.mergeBufferGeometries([part(0, .3, 0, .5, .16, .5), part(0, .64, .26, .5, .72, .1), part(-.28, .42, 0, .06, .2, .5), part(.28, .42, 0, .06, .2, .5), part(0, .12, 0, .12, .24, .3)]);
  const seats = [];
  rows.forEach(r => { const rp = W / r.n; for (let j = 1; j <= r.n; j++) { const id = ROWS[r.i] + j;
    seats.push({id, row: r.i, vip: r.vip, taken: taken.has(id), sel: false, x: (j - (r.n + 1) / 2) * rp, z: r.z, y: r.y, y0: r.y, ty: r.y, sc: r.vip ? 1.3 : 1}); } });
  const inst = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({roughness: .6}), seats.length);
  const KC = [0xffd23f, 0xff6b6b, 0x40bcf4, 0x00e054, 0xff8a1f], dm = new THREE.Object3D(), tc = new THREE.Color();
  let hover = null;
  const paint = (s, i) => {
    tc.set(s.taken ? 0x3a424b : s.sel ? 0x00e054 : H.kids ? KC[(s.row + +s.id.slice(1)) % 5] : s.vip ? 0xb07cff : H.col);
    if (!s.taken && !s.sel && !H.kids && !s.vip) tc.multiplyScalar(.8);
    if (s === hover && !s.taken) tc.lerp(new THREE.Color(0xffffff), .45);
    inst.setColorAt(i, tc); inst.instanceColor.needsUpdate = true;
  };
  const place = (s, i) => { dm.position.set(s.x, s.y, s.z); dm.scale.set(s.sc, s.vip ? 1.1 : 1, s.vip ? 1.1 : 1); dm.updateMatrix(); inst.setMatrixAt(i, dm.matrix); inst.instanceMatrix.needsUpdate = true; };
  seats.forEach((s, i) => { place(s, i); paint(s, i); });
  scene.add(inst);

  if (H.kids) {   // горка-тоннель с площадкой и лесенкой
    const sx = xr - 3.2, red = new THREE.MeshStandardMaterial({color: 0xff4d4d}), yel = new THREE.MeshStandardMaterial({color: 0xffd23f});
    const pf = new THREE.Mesh(new THREE.BoxGeometry(3, .25, 3), red); pf.position.set(sx, 3, 3.5); scene.add(pf);
    [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].forEach(([a, b]) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 3, 8), yel); p.position.set(sx + a, 1.5, 3.5 + b); scene.add(p); });
    for (let k = 0; k < 6; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.4, .12, .5), yel); st.position.set(sx + 2.4, .5 + k * .5, 2.2 + k * .45); scene.add(st); }
    const path = new THREE.CatmullRomCurve3([[sx, 3.4, 5], [sx - 1.6, 2.9, 7], [sx + 1.2, 2.2, 9.5], [sx - 1.8, 1.4, 12], [sx + .6, .7, 14.5], [sx - .5, .45, 17]].map(p => new THREE.Vector3(...p)));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(path, 80, .55, 14), new THREE.MeshStandardMaterial({color: 0xffd23f, roughness: .4})); scene.add(tube);
  }

  // 7. Клики (вращение мышью не считается кликом) и подсказки
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), dom = renderer.domElement;
  let down = null;
  const pick = e => {
    const r = dom.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, cam); const hit = ray.intersectObject(inst)[0]; return hit ? seats[hit.instanceId] : null;
  };
  dom.addEventListener("pointerdown", e => down = {x: e.clientX, y: e.clientY});
  dom.addEventListener("pointerup", e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const s = pick(e); if (!s || s.taken) return;
    if (!s.sel && seats.filter(x => x.sel).length >= 6) return cb.limit();
    s.sel = !s.sel; s.ty = s.y0 + (s.sel ? .3 : 0); paint(s, seats.indexOf(s));
    cb.change(seats.filter(x => x.sel).map(x => ({id: x.id, vip: x.vip})));
  });
  dom.addEventListener("pointermove", e => {
    if (e.buttons) return;
    const s = pick(e);
    if (s !== hover) { const old = hover; hover = s; if (old) paint(old, seats.indexOf(old)); if (s) paint(s, seats.indexOf(s)); dom.style.cursor = s && !s.taken ? "pointer" : ""; }
    cb.hover(s, e.offsetX, e.offsetY);
  });

  let t = 0, stop = false;
  (function loop() {
    if (stop) return; requestAnimationFrame(loop);
    if (t < 1) { t += .012; cam.position.lerp(goal, .05); }
    seats.forEach((s, i) => { if (Math.abs(s.ty - s.y) > .002) { s.y += (s.ty - s.y) * .2; place(s, i); } });
    controls.update(); renderer.render(scene, cam);
  })();
  const onResize = () => { cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix(); renderer.setSize(el.clientWidth, el.clientHeight); };
  addEventListener("resize", onResize);
  return {destroy() { stop = true; removeEventListener("resize", onResize); renderer.dispose(); dom.remove(); }};
}
