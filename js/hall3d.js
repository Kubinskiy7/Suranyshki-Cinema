// 3D-зал на Three.js. Размеры в метрах. Места рисуются через InstancedMesh (один объект на тип мест), поэтому 650 кресел идут плавно.
function tetris(w, h, n, rx, ry) {   // текстура с цветными блоками (детский зал)
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
  x.fillStyle = "#2b2b30"; x.fillRect(0, 0, w, h);
  const C = ["#e63946", "#ffd23f", "#2f7de1", "#2fa84f", "#ff8a1f"], u = w / 32;
  const S = [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]]];
  for (let i = 0; i < n; i++) { x.fillStyle = C[Math.floor(Math.random() * 5)]; const ox = Math.floor(Math.random() * 30), oy = Math.floor(Math.random() * 30);
    S[Math.floor(Math.random() * 5)].forEach(([a, b]) => x.fillRect((ox + a) * u, (oy + b) * u, u - 1, u - 1)); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t;
}

function mountHall(el, H, taken, film, cb) {
  const w = el.clientWidth, h = el.clientHeight, pitch = H.pitch || .6;
  const grpN = H.grp ? Math.ceil(H.cols / H.grp) : 1, W0 = H.cols * pitch, W = W0 + (grpN - 1) * (H.gap || 0);
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setSize(w, h); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); el.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090c10); scene.fog = new THREE.Fog(0x090c10, 70, 170);
  const cam = new THREE.PerspectiveCamera(50, w / h, .1, 400), col = new THREE.Color(H.col);

  // 1. Ряды (у VIP больше расстояние, в детском зале свои типы рядов)
  const rows = []; let z = 5, y = 0;
  for (let i = 0; i < H.rows; i++) {
    const rd = H.rd && H.rd[i], vip = i >= H.rows - H.vip, step = rd ? rd.s : vip ? 1.7 : (H.rp || 1.1);
    if (i) { z += step; y += rd ? rd.r : (H.rise || .38); }
    rows.push({i, vip, n: rowCols(H, i), z, y, step, k: rd ? rd.t : "seat"});
  }
  const last = rows[rows.length - 1], zB = last.z + 3;
  const sw = W * H.scr, sh = sw / H.asp, sy = Math.max(1.2, last.y * .5 + .8), hMax = Math.max(last.y + 6, sy + sh + 2);
  const extra = H.kids ? 7 : 0, xl = -(W / 2 + 1.6), xr = W / 2 + 1.6 + extra, RW = xr - xl, cx = (xl + xr) / 2;

  // 2. Камера заезжает снаружи (стены прозрачны с обратной стороны)
  const goal = new THREE.Vector3(extra / 2, last.y + 9 + W * .2, zB + 8 + W * .55);
  cam.position.set(goal.x + W + 14, goal.y + 14, goal.z + 16);
  const controls = new THREE.OrbitControls(cam, renderer.domElement);
  controls.target.set(extra / 2, sy + sh / 2, zB * .35);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.02; controls.minDistance = 3; controls.maxDistance = 120;
  scene.add(new THREE.HemisphereLight(0x9fb0c4, 0x0a0c10, .9));
  const lamp = new THREE.PointLight(new THREE.Color(film.c1), 1.6, 70); lamp.position.set(0, sy + sh / 2, 4); scene.add(lamp);
  const top = new THREE.PointLight(0xffffff, .8, 90); top.position.set(cx, hMax - 1, zB * .5); scene.add(top);

  // 3. Комната
  const wallMat = H.kids ? new THREE.MeshStandardMaterial({map: tetris(512, 512, 1100, 3, 1.5), roughness: 1}) : new THREE.MeshStandardMaterial({color: 0x12171d, roughness: 1});
  const floorMat = H.kids ? new THREE.MeshStandardMaterial({map: tetris(512, 512, 260, 4, 4), roughness: 1}) : new THREE.MeshStandardMaterial({color: col.clone().multiplyScalar(.1), roughness: 1});
  const plane = (pw, ph, mat, x, yy, zz, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat); m.position.set(x, yy, zz); m.rotation.set(rx, ry, 0); scene.add(m); };
  plane(zB + 2, hMax, wallMat, xl, hMax / 2, zB / 2, 0, Math.PI / 2);
  plane(zB + 2, hMax, wallMat, xr, hMax / 2, zB / 2, 0, -Math.PI / 2);
  plane(RW, hMax, wallMat, cx, hMax / 2, zB, 0, Math.PI);
  plane(RW, zB + 2, new THREE.MeshStandardMaterial({color: 0x0c1015}), cx, hMax, zB / 2, Math.PI / 2, 0);
  plane(RW, zB + 2, floorMat, cx, 0, zB / 2, -Math.PI / 2, 0);
  const led = new THREE.MeshBasicMaterial({color: col});
  const stepMat = new THREE.MeshStandardMaterial({color: H.kids ? 0x26262c : col.clone().multiplyScalar(.13), roughness: 1});
  rows.forEach(r => {
    const hh = r.y + .3, b = new THREE.Mesh(new THREE.BoxGeometry(W + 2.8, hh, r.step), stepMat); b.position.set(0, r.y - hh / 2, r.z); scene.add(b);
    if (!H.kids) { const s = new THREE.Mesh(new THREE.BoxGeometry(W + 2.8, .04, .03), led); s.position.set(0, r.y - .06, r.z - r.step / 2); scene.add(s); }
  });

  // 4. Экраны (лёгкий изгиб)
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = Math.round(1024 / H.asp);
  const c2 = cv.getContext("2d"), gr = c2.createLinearGradient(0, 0, 1024, cv.height);
  gr.addColorStop(0, film.c1); gr.addColorStop(1, film.c2); c2.fillStyle = gr; c2.fillRect(0, 0, 1024, cv.height);
  c2.fillStyle = "#fff"; c2.textAlign = "center"; c2.font = "bold 90px Georgia"; c2.fillText(film.title, 512, cv.height / 2 + 30, 940);
  const smat = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide});
  const strip = (pts, hh, mat) => {
    const pos = [], uv = [], idx = [];
    pts.forEach((p, k) => { const u = k / (pts.length - 1); pos.push(p[0], sy, p[1], p[0], sy + hh, p[1]); uv.push(u, 0, u, 1); if (k) { const a = (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    scene.add(new THREE.Mesh(g, mat));
  };
  const bend = (H.curve || .02) * sw, front = [];
  for (let k = 0; k <= 28; k++) { const x = (k / 28 - .5) * sw; front.push([x, bend * Math.pow(2 * x / sw, 2)]); }
  strip(front, sh, smat);
  if (H.id === "screenx") {   // боковые экраны растут из краёв главного и уходят вдоль стен
    const dim = new THREE.MeshBasicMaterial({map: smat.map, color: 0xbbbbbb, side: THREE.DoubleSide});
    [[-sw / 2, xl + .05], [sw / 2, xr - .05]].forEach(([x0, x2]) => {
      const L = zB * .6, pts = [];
      for (let k = 0; k <= 20; k++) { const t = k / 20; pts.push([(1 - t) * (1 - t) * x0 + (1 - (1 - t) * (1 - t)) * x2, (1 - t) * (1 - t) * bend + 2 * (1 - t) * t * bend + t * t * L]); }
      strip(pts, sh, dim);
    });
  }
  if (H.id === "imax" || H.id === "onyx") { const g = new THREE.Mesh(new THREE.PlaneGeometry(sw + .6, sh + .6), led); g.position.set(0, sy + sh / 2, -.06); scene.add(g); }

  // 5. Места: seat — кресло, sofa — диван, bag — пуф
  const box = (x, yy, zz, a, b, c) => { const g = new THREE.BoxGeometry(a, b, c); g.translate(x, yy, zz); return g; };
  const merge = gs => THREE.BufferGeometryUtils.mergeBufferGeometries(gs);
  const GEO = {
    seat: () => merge([box(0, .3, 0, .5, .16, .5), box(0, .64, .26, .5, .72, .1), box(-.28, .42, 0, .06, .2, .5), box(.28, .42, 0, .06, .2, .5), box(0, .12, 0, .12, .24, .3)]),
    sofa: () => merge([box(0, .25, 0, 1, .5, 1.8), box(0, .75, .8, 1, .7, .25), box(-.48, .55, 0, .08, .5, 1.8), box(.48, .55, 0, .08, .5, 1.8)]),
    bag: () => { const g = new THREE.SphereGeometry(.5, 16, 10); g.scale(1, .65, 1); g.translate(0, .3, 0); return g; }
  };
  const seats = [], gapX = H.gap || 0;
  rows.forEach(r => { const rp = W0 / r.n;
    for (let j = 1; j <= r.n; j++) { const id = ROWS[r.i] + j, g = H.grp ? Math.floor((j - 1) / H.grp) : 0;
      const sc = r.k === "sofa" ? [rp * .97, 1, 1] : r.k === "bag" ? [rp * .95, 1, rp * .95] : H.kids ? [rp / .6 * .85, 1, 1] : [H.grp ? 1.22 : r.vip ? 1.3 : 1, r.vip ? 1.1 : 1, r.vip ? 1.1 : 1];
      seats.push({id, row: r.i, k: r.k, vip: r.vip, taken: taken.has(id), sel: false, x: (j - (r.n + 1) / 2) * rp + (g - (grpN - 1) / 2) * gapX, z: r.z, y: r.y, y0: r.y, ty: r.y, sc}); } });
  const groups = {}; seats.forEach(s => (groups[s.k] = groups[s.k] || []).push(s));
  const insts = Object.entries(groups).map(([k, list]) => {
    const m = new THREE.InstancedMesh(GEO[k](), new THREE.MeshStandardMaterial({roughness: .6}), list.length);
    m.userData.list = list; list.forEach((s, i) => { s.m = m; s.ii = i; }); scene.add(m); return m; });
  const KC = [0xffd23f, 0xff6b6b, 0x40bcf4, 0x00e054, 0xff8a1f], dm = new THREE.Object3D(), tc = new THREE.Color();
  let hover = null;
  const paint = s => {
    tc.set(s.taken ? 0x3a424b : s.sel ? 0x00e054 : s.k === "sofa" ? 0x8a2433 : H.kids ? KC[(s.row + +s.id.slice(1)) % 5] : s.vip ? 0xb07cff : H.col);
    if (!s.taken && !s.sel && !H.kids && !s.vip) tc.multiplyScalar(.8);
    if (s === hover && !s.taken) tc.lerp(new THREE.Color(0xffffff), .45);
    s.m.setColorAt(s.ii, tc); s.m.instanceColor.needsUpdate = true;
  };
  const place = s => { dm.position.set(s.x, s.y, s.z); dm.scale.set(...s.sc); dm.updateMatrix(); s.m.setMatrixAt(s.ii, dm.matrix); s.m.instanceMatrix.needsUpdate = true; };
  seats.forEach(s => { place(s); paint(s); });

  if (H.kids) {   // боковая горка-тоннель и лестница вдоль стены
    const steel = new THREE.MeshStandardMaterial({color: 0xaab2bb, metalness: .35, roughness: .3}), dark = new THREE.MeshStandardMaterial({color: 0x15151a});
    const yTop = last.y + 2.2, xt = xr - 2.4, n = 14;
    for (let k = 0; k < n; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.3, .14, .55), dark); st.position.set(xr - .9, .35 + k * (yTop - .3) / n, 3.2 + k * (last.z - 2.2) / n); scene.add(st); }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, last.z - 1), dark); rail.position.set(xr - 1.6, yTop * .5 + .9, (last.z + 3) / 2); rail.rotation.x = -Math.atan2(yTop, last.z - 2); scene.add(rail);
    const path = new THREE.CatmullRomCurve3([[xt, yTop + .5, last.z + 1.5], [xt, yTop * .6, last.z * .6 + 2], [xt - .1, 1.1, 5.5], [xt - 1.2, .6, 3.4], [xt - 3, .5, 2.2]].map(p => new THREE.Vector3(...p)));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(path, 80, .5, 16), steel));
  }

  // 6. Клики (вращение мышью не считается кликом) и подсказки
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), dom = renderer.domElement;
  let down = null;
  const pick = e => {
    const r = dom.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, cam); const hit = ray.intersectObjects(insts)[0]; return hit ? hit.object.userData.list[hit.instanceId] : null;
  };
  dom.addEventListener("pointerdown", e => down = {x: e.clientX, y: e.clientY});
  dom.addEventListener("pointerup", e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const s = pick(e); if (!s || s.taken) return;
    if (!s.sel && seats.filter(x => x.sel).length >= 6) return cb.limit();
    s.sel = !s.sel; s.ty = s.y0 + (s.sel ? .3 : 0); paint(s);
    cb.change(seats.filter(x => x.sel).map(x => ({id: x.id, vip: x.vip})));
  });
  dom.addEventListener("pointermove", e => {
    if (e.buttons) return;
    const s = pick(e);
    if (s !== hover) { const old = hover; hover = s; if (old) paint(old); if (s) paint(s); dom.style.cursor = s && !s.taken ? "pointer" : ""; }
    cb.hover(s, e.offsetX, e.offsetY);
  });
  let t = 0, stop = false;
  (function loop() {
    if (stop) return; requestAnimationFrame(loop);
    if (t < 1) { t += .012; cam.position.lerp(goal, .05); }
    seats.forEach(s => { if (Math.abs(s.ty - s.y) > .002) { s.y += (s.ty - s.y) * .2; place(s); } });
    controls.update(); renderer.render(scene, cam);
  })();
  const onResize = () => { cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix(); renderer.setSize(el.clientWidth, el.clientHeight); };
  addEventListener("resize", onResize);
  return {destroy() { stop = true; removeEventListener("resize", onResize); renderer.dispose(); dom.remove(); }};
}
