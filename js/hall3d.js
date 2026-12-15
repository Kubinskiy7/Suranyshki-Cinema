// 3D-зал на Three.js. Главная функция mountHall создаёт сцену, расставляет места и ловит клики.
function mountHall(el, H, taken, film, cb) {
  const w = el.clientWidth, h = el.clientHeight;
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1115);
  scene.fog = new THREE.Fog(0x0d1115, 30, 80);
  const cam = new THREE.PerspectiveCamera(50, w / h, .1, 200);

  const width = H.cols * .9, depth = H.rows + 4;
  const goal = new THREE.Vector3(0, H.rows * .35 + 7, H.rows + 10);   // куда камера приедет
  cam.position.set(width + 14, H.rows + 16, H.rows + 24);               // откуда стартует
  const controls = new THREE.OrbitControls(cam, renderer.domElement);
  controls.target.set(0, 2.5, H.rows * .45 + 1);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2.05;
  controls.minDistance = 4; controls.maxDistance = 60;

  scene.add(new THREE.AmbientLight(0xffffff, .65));
  const lamp = new THREE.PointLight(new THREE.Color(film.c1), 1.2, 60);
  lamp.position.set(0, 6, 3); scene.add(lamp);

  // экран с названием фильма
  const sw = width * H.scr, sh = sw * H.sh, sy = sh / 2 + 1.2;
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = Math.round(512 * H.sh);
  const cx = cv.getContext("2d"), g = cx.createLinearGradient(0, 0, 512, cv.height);
  g.addColorStop(0, film.c1); g.addColorStop(1, film.c2);
  cx.fillStyle = g; cx.fillRect(0, 0, 512, cv.height);
  cx.fillStyle = "#fff"; cx.font = "bold 40px Georgia"; cx.textAlign = "center";
  cx.fillText(film.title, 256, cv.height / 2 + 12, 480);
  const screenMat = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv)});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screenMat);
  screen.position.set(0, sy, 0); scene.add(screen);
  if (H.id === "screenx") {            // боковые экраны
    [-1, 1].forEach(s => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(depth * .8, sh), screenMat);
      p.position.set(s * (width / 2 + 1.5), sy, depth * .4);
      p.rotation.y = -s * Math.PI / 2; scene.add(p);
    });
  }
  if (H.id === "onyx" || H.id === "imax") {   // светящаяся рамка
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(sw + .5, sh + .5), new THREE.MeshBasicMaterial({color: H.col}));
    fr.position.set(0, sy, -.05); scene.add(fr);
  }

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({color: 0x161c22}));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);

  // места
  const seats = [], meshes = [];
  const free = new THREE.Color(H.col).multiplyScalar(.75);
  for (let i = 0; i < H.rows; i++) {
    const y = i * .32, z = i + 4, vip = i === H.rows - 1 && !H.kids;
    const step = new THREE.Mesh(new THREE.BoxGeometry(width + 3, y + .2, 1), new THREE.MeshStandardMaterial({color: 0x1d252d}));
    step.position.set(0, (y + .2) / 2, z); scene.add(step);
    for (let j = 1; j <= H.cols; j++) {
      const id = ROWS[i] + j, isTaken = taken.has(id);
      const mat = new THREE.MeshStandardMaterial({color: isTaken ? 0x3a424b : vip ? 0xb07cff : free, roughness: .7});
      const seat = new THREE.Group();
      const body = H.kids ? new THREE.Mesh(new THREE.CylinderGeometry(.38, .42, .5, 16), mat)
                          : new THREE.Mesh(new THREE.BoxGeometry(.7, .45, .7), mat);
      body.position.y = .25; seat.add(body);
      if (!H.kids) { const back = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .15), mat); back.position.set(0, .65, .3); seat.add(back); }
      seat.position.set((j - (H.cols + 1) / 2) * .9, y + .2, z);
      seat.userData = {id, row: i, taken: isTaken, vip, sel: false, y0: y + .2, ty: y + .2, mat, base: mat.color.clone()};
      seat.children.forEach(m => { m.userData.seat = seat; meshes.push(m); });
      scene.add(seat); seats.push(seat);
    }
  }
  if (H.kids) {   // горка
    const slide = new THREE.Mesh(new THREE.BoxGeometry(2, .2, 5), new THREE.MeshStandardMaterial({color: 0xffd23f}));
    slide.position.set(width / 2 + 3, 1.2, 4); slide.rotation.x = .5; scene.add(slide);
  }

  // клики и подсказка
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  let down = null, hover = null;
  const pick = e => {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, cam);
    const hit = ray.intersectObjects(meshes)[0];
    return hit ? hit.object.userData.seat : null;
  };
  const dom = renderer.domElement;
  dom.addEventListener("pointerdown", e => down = {x: e.clientX, y: e.clientY});
  dom.addEventListener("pointerup", e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;   // это было вращение, не клик
    const s = pick(e);
    if (s && !s.userData.taken) {
      const picked = seats.filter(x => x.userData.sel).length;
      if (!s.userData.sel && picked >= 6) return cb.limit();
      s.userData.sel = !s.userData.sel;
      s.userData.ty = s.userData.y0 + (s.userData.sel ? .35 : 0);
      s.userData.mat.color.set(s.userData.sel ? 0x00e054 : s.userData.vip ? 0xb07cff : free);
      cb.change(seats.filter(x => x.userData.sel).map(x => ({id: x.userData.id, vip: x.userData.vip})));
    }
  });
  dom.addEventListener("pointermove", e => {
    const s = pick(e);
    if (s !== hover) { hover = s; dom.style.cursor = s && !s.userData.taken ? "pointer" : ""; }
    cb.hover(s, e.offsetX, e.offsetY);
  });

  let t = 0, stop = false;
  (function loop() {
    if (stop) return;
    requestAnimationFrame(loop);
    if (t < 1) { t += .012; cam.position.lerp(goal, .05); }       // плавный заезд камеры
    seats.forEach(s => s.position.y += (s.userData.ty - s.position.y) * .2);   // сиденья плавно поднимаются
    controls.update();
    renderer.render(scene, cam);
  })();

  const onResize = () => {
    cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix();
    renderer.setSize(el.clientWidth, el.clientHeight);
  };
  addEventListener("resize", onResize);
  return {destroy() { stop = true; removeEventListener("resize", onResize); renderer.dispose(); dom.remove(); }};
}
