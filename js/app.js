// ---------- Хранилище (localStorage браузера = наша «база данных») ----------
const $ = s => document.querySelector(s), app = $("#app");
const db = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v))
};
const hashStr = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return String(h); };
const me = () => db.get("sc_me", null);
const money = n => n.toLocaleString("ru-RU") + " ₸";
const film = id => FILMS.find(f => f.id == id), hall = id => HALLS.find(h => h.id == id);
const dur = f => f.min ? Math.floor(f.min / 60) + " ч " + f.min % 60 + " мин" : "уточняется";
const p2 = n => String(n).padStart(2, "0");
const days = () => [...Array(5)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); });
const dlabel = s => new Date(s + "T12:00").toLocaleDateString("ru-RU", {weekday: "short", day: "numeric", month: "short"});
const vars = f => `style="--c1:${f.c1};--c2:${f.c2}"`;
const sid = s => typeof s === "string" ? s : s.id;
const past = (d, t) => new Date(d + "T" + t) < new Date();
const qr = t => { const q = qrcode(0, "M"); q.addData(["SURANYSHKI", t.code, t.filmId, t.hallId, t.date + " " + t.time, t.seats.map(sid).join(",")].join("|")); q.make(); return q.createSvgTag({cellSize: 3, margin: 0, scalable: true}); };
const toast = t => { const e = $("#toast"); e.textContent = t; e.classList.add("show"); setTimeout(() => e.classList.remove("show"), 2600); };

// Занятые места: «случайные» для каждого сеанса (одинаковые при каждом открытии) + реально купленные
function takenSeats(key, H) {
  let s = Math.abs(+hashStr(key)) || 1; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const set = new Set();
  for (let i = 0; i < H.rows; i++) for (let j = 1; j <= rowCols(H, i); j++) if (rnd() < .3) set.add(ROWS[i] + j);
  db.get("sc_tickets", []).filter(t => t.key === key).forEach(t => t.seats.forEach(x => set.add(sid(x))));
  return set;
}

// ---------- Страницы ----------
let hall3d = null, selDay = null;
const pages = {
  home() {
    const f = FILMS[0];
    return `<section class="hero" ${vars(f)}><span class="tag">Премьера ${f.date}</span><h1>${f.title}</h1>
      <p>${f.desc}</p><a class="btn" href="#/film/${f.id}">Выбрать сеанс</a></section>
      <h2>Сейчас в кино</h2><div class="grid rise">${FILMS.filter(f => !f.cartoon).map(card).join("")}</div>
      <h2>Мультфильмы</h2><div class="grid">${FILMS.filter(f => f.cartoon).map(card).join("")}</div>
      <h2>Наши залы</h2><div class="halls">${HALLS.slice(0, 3).map(hallCard).join("")}</div>
      <p style="margin-top:18px"><a class="btn ghost" href="#/halls">Все залы</a></p>`;
  },
  film(id) {
    const f = film(id); if (!f) return pages.home();
    selDay = selDay || days()[0];
    const sess = f.halls.map(hid => { const H = hall(hid); return `<div class="sess"><h3><span>${H.name}</span><span class="muted">от ${money(H.price)}</span></h3>
      <div class="times">${TIMES.map(t => `<button class="time" data-go="#/seats/${f.id}/${hid}/${selDay}/${t}" ${past(selDay, t) ? "disabled" : ""}>${t}</button>`).join("")}</div></div>`; }).join("");
    return `<div class="film"><div class="poster" ${vars(f)}><b>${f.title}</b></div><div>
      <h1>${f.title}</h1><p class="muted">${f.orig}</p>
      <div class="meta"><span class="tag">${f.genre}</span><span class="tag">${dur(f)}</span>${f.age ? `<span class="tag">${f.age}</span>` : ""}</div>
      <p>${f.desc}</p><dl><dt>Режиссёр</dt><dd>${f.dir}</dd><dt>В ролях</dt><dd>${f.cast}</dd><dt>Дата выхода</dt><dd>${f.date}</dd></dl>
      <h2 style="margin-top:28px">Сеансы</h2><div class="tabs">${days().map(d => `<button class="tab ${d === selDay ? "on" : ""}" data-day="${d}">${dlabel(d)}</button>`).join("")}</div>${sess}</div></div>`;
  },
  halls() {
    return `<h2>Залы Suranyshki Cinema</h2><p class="muted" style="margin-bottom:20px">Семь форматов под одной крышей: от огромного IMAX до детского зала с горкой.</p>
      <div class="halls">${HALLS.map(hallCard).join("")}</div>`;
  },
  login() {
    return `<div class="auth"><h2 style="margin-top:0">Вход и регистрация</h2>
      <label>Имя (только для регистрации)<input id="u-name" autocomplete="name"></label>
      <label>Почта<input id="u-mail" type="email" autocomplete="email"></label>
      <label>Пароль (от 4 символов)<input id="u-pass" type="password" autocomplete="current-password"></label>
      <div class="err" id="err"></div>
      <button class="btn" id="b-login">Войти</button> <button class="btn ghost" id="b-reg">Создать аккаунт</button></div>`;
  },
  profile() {
    const u = me(); if (!u) return go("#/login");
    const ts = db.get("sc_tickets", []).filter(t => t.email === u.email).reverse();
    const body = ts.length ? `<div class="tickets">${ts.map(t => { const f = film(t.filmId), H = hall(t.hallId); return `<div class="ticket"><div>
      <h3>${f.title}</h3><p class="muted">${H.name} · ${dlabel(t.date)} · ${t.time}</p><p>Места: ${t.seats.map(s => typeof s === "string" ? s : s.id + " (" + TYPES[s.type].name + ")").join(", ")}</p><p class="muted">Оплачено: ${money(t.total)}</p></div>
      <div class="stub">${past(t.date, t.time) ? `<span class="muted">Сеанс прошёл</span><b>${t.code}</b>` : `<div class="qr">${qr(t)}</div><b>${t.code}</b>`}</div></div>`; }).join("")}</div>`
      : `<div class="empty"><h2>Здесь появятся ваши билеты</h2><p class="muted">Пока вы ничего не забронировали. Выберите фильм и займите лучшие места в 3D-зале.</p><a class="btn" href="#/">Выбрать фильм</a></div>`;
    return `<h2 style="margin-bottom:4px">${u.name}</h2><p class="muted">${u.email}</p>
      <p style="margin-top:14px"><button class="btn ghost" id="b-out">Выйти</button></p><h2>Мои билеты</h2>${body}`;
  },
  seats(fid, hid, date, time) {
    const u = me(); if (!u) { sessionStorage.next = location.hash; return go("#/login"); }
    const f = film(fid), H = hall(hid);
    return `<h2 style="margin:24px 0 0">${f.title}</h2><p class="muted">${H.name} · ${dlabel(date)} · ${time}</p>
      <div class="book"><div id="stage"><div id="tip"></div><span class="hint">Вращайте зал мышью, колесо мыши приближает</span></div>
      <aside class="side"><h3>Ваш выбор</h3><p class="muted">Не больше 6 мест. ${f.age === "18+" ? "Фильм 18+: детские билеты недоступны. " : ""}${time >= "21:00" ? "После 21:00 детские билеты недоступны." : ""}</p>
      <div class="legend"><span><i style="background:${H.col}"></i>свободно</span><span><i style="background:#00e054"></i>выбрано</span><span><i style="background:#3a424b"></i>занято</span>${H.vip ? `<span><i style="background:#b07cff"></i>VIP, +40%</span>` : ""}</div>
      <div id="list"></div><div class="note" id="note"></div><div class="total" id="total">0 ₸</div>
      <button class="btn" id="b-buy" disabled>Купить билеты</button></aside></div>`;
  }
};
const card = f => `<a class="card" href="#/film/${f.id}"><div class="poster" ${vars(f)}><b>${f.title}</b></div><small>${f.genre}</small></a>`;
const hallCard = H => `<div class="hall" style="--hc:${H.col}"><h3>${H.name}</h3><p class="muted">${H.tag}</p><div class="scr"></div>
  <p>${seatCount(H)} мест · от ${money(H.price)}</p><ul>${H.info.map(i => `<li>${i}</li>`).join("")}${H.vip ? `<li>VIP-ряды: ${H.vip}, широкие кресла с большим расстоянием</li>` : ""}</ul></div>`;

// ---------- Роутер ----------
function go(h) { location.hash = h; return ""; }
function route() {
  if (hall3d) { hall3d.destroy(); hall3d = null; }
  const [, page = "", ...a] = location.hash.split("/");
  app.innerHTML = (pages[page || "home"] || pages.home)(...a);
  window.scrollTo(0, 0);
  const u = me(); $("#nav-user").textContent = u ? u.name : "Войти";
  if (page === "login") bindLogin();
  if (page === "profile") $("#b-out") && ($("#b-out").onclick = () => { localStorage.removeItem("sc_me"); toast("Вы вышли"); go("#/"); });
  if (page === "seats" && $("#stage")) bindSeats(...a);
}
addEventListener("hashchange", route);

app.addEventListener("click", e => {
  const b = e.target.closest("[data-go]"); if (b) go(b.dataset.go);
  const d = e.target.closest("[data-day]"); if (d) { selDay = d.dataset.day; route(); }
});

// ---------- Регистрация и вход ----------
function bindLogin() {
  const val = () => ({name: $("#u-name").value.trim(), email: $("#u-mail").value.trim().toLowerCase(), pass: $("#u-pass").value});
  const fail = t => $("#err").textContent = t;
  const done = u => { db.set("sc_me", {name: u.name, email: u.email}); toast("Добро пожаловать, " + u.name); const n = sessionStorage.next; sessionStorage.removeItem("next"); go(n || "#/profile"); };
  $("#b-reg").onclick = () => {
    const v = val(), users = db.get("sc_users", []);
    if (!v.name || !/^\S+@\S+\.\S+$/.test(v.email) || v.pass.length < 4) return fail("Заполните имя, почту и пароль (от 4 символов).");
    if (users.some(u => u.email === v.email)) return fail("Эта почта уже зарегистрирована. Нажмите «Войти».");
    const u = {name: v.name, email: v.email, pass: hashStr(v.pass)}; users.push(u); db.set("sc_users", users); done(u);
  };
  $("#b-login").onclick = () => {
    const v = val(), u = db.get("sc_users", []).find(x => x.email === v.email && x.pass === hashStr(v.pass));
    u ? done(u) : fail("Неверная почта или пароль. Нет аккаунта? Нажмите «Создать аккаунт».");
  };
}

// ---------- Выбор мест и типы билетов ----------
function bindSeats(fid, hid, date, time) {
  const f = film(fid), H = hall(hid), key = [fid, hid, date, time].join("|");
  const noKids = f.age === "18+" || time >= "21:00";   // детские билеты: не после 21:00 и не на 18+
  let chosen = [];
  const price = s => Math.round(H.price * (s.vip ? 1.4 : 1) * TYPES[s.type || "adult"].k);
  const draw = () => {
    $("#list").innerHTML = chosen.map((s, i) => `<div class="row"><b>${s.id}</b><select data-i="${i}" aria-label="Тип билета, место ${s.id}">${Object.entries(TYPES).map(([k, t]) =>
      `<option value="${k}" ${k === s.type ? "selected" : ""} ${k === "child" && noKids ? "disabled" : ""}>${t.name}${k === "child" && noKids ? " (недоступно)" : ""}</option>`).join("")}</select><span>${money(price(s))}</span></div>`).join("");
    const kinds = new Set(chosen.map(s => s.type));
    $("#note").innerHTML = ["child", "student"].filter(k => kinds.has(k)).map(k => `<p>${TYPES[k].warn}</p>`).join("");
    $("#total").textContent = money(chosen.reduce((a, s) => a + price(s), 0));
    $("#b-buy").disabled = !chosen.length;
  };
  hall3d = mountHall($("#stage"), H, takenSeats(key, H), f, {
    change(list) { chosen = list.map(s => ({...s, type: (chosen.find(c => c.id === s.id) || {}).type || "adult"})); draw(); },
    limit: () => toast("Можно выбрать не больше 6 мест"),
    hover(s, x, y) {
      const t = $("#tip"); if (!s) return t.style.opacity = 0;
      t.textContent = `Ряд ${ROWS[s.row]}, место ${s.id.slice(1)}${s.vip ? " (VIP)" : ""} · ` + (s.taken ? "занято" : money(price({vip: s.vip})));
      t.style.left = x + 14 + "px"; t.style.top = y + 14 + "px"; t.style.opacity = 1;
    }
  });
  $("#list").onchange = e => { chosen[e.target.dataset.i].type = e.target.value; draw(); };
  $("#b-buy").onclick = () => {
    const ts = db.get("sc_tickets", []);
    ts.push({id: Date.now(), email: me().email, key, filmId: +fid, hallId: hid, date, time,
      seats: chosen.map(s => ({id: s.id, type: s.type, price: price(s)})), total: chosen.reduce((a, s) => a + price(s), 0),
      code: "SC-" + Math.random().toString(36).slice(2, 7).toUpperCase()});
    db.set("sc_tickets", ts); toast("Билеты куплены!"); go("#/profile");
  };
}
route();
