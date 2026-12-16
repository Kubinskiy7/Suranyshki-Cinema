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
const dnum = s => s.split("-").reverse().join(".");
const vars = f => `style="--c1:${f.c1};--c2:${f.c2}"`;
const sid = s => typeof s === "string" ? s : s.id;
const past = (d, t) => new Date(d + "T" + t) < new Date();
const toast = t => { const e = $("#toast"); e.textContent = t; e.classList.add("show"); setTimeout(() => e.classList.remove("show"), 2600); };
const qr = t => { const q = qrcode(0, "M"); q.addData(["SURANYSHKI", t.code, t.filmId, t.hallId, t.date + " " + t.time, t.seats.map(sid).join(",")].join("|")); q.make(); return q.createSvgTag({cellSize: 3, margin: 0, scalable: true}); };
const img = src => `<img src="${src}" alt="" loading="lazy" onerror="this.remove()">`;   // нет файла: картинка пропадает, виден градиент

// Занятые места: «случайные» для каждого сеанса + реально купленные
function takenSeats(key, H) {
  let s = Math.abs(+hashStr(key)) || 1; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const set = new Set();
  for (let i = 0; i < H.rows; i++) for (let j = 1; j <= rowCols(H, i); j++) if (rnd() < .3) set.add(ROWS[i] + j);
  db.get("sc_tickets", []).filter(t => t.key === key).forEach(t => t.seats.forEach(x => set.add(sid(x))));
  return set;
}

// ---------- Окна (попапы) ----------
function openModal(html, full) {
  closeModal();
  const m = document.createElement("div"); m.className = "modal"; m.id = "modal";
  m.innerHTML = `<div class="sheet glass ${full ? "full" : ""}"><button class="x" aria-label="Закрыть">×</button>${html}</div>`;
  m.onclick = e => { if (e.target === m || e.target.closest(".x")) closeModal(); };
  document.body.append(m); requestAnimationFrame(() => m.classList.add("on"));
  return m;
}
function closeModal() { const m = $("#modal"); if (m) m.remove(); }
addEventListener("keydown", e => e.key === "Escape" && closeModal());

function openHall(id) {
  const H = hall(id), m = openModal(`<div class="gallery" id="gal" style="--hc:${H.col}">${H.photos.map(img).join("")}<button class="g prev" aria-label="Назад">‹</button><button class="g next" aria-label="Вперёд">›</button></div>
    <div class="sbody"><h2 style="margin:0">${H.name}</h2><p class="muted">${H.tag}</p><p>${H.desc}</p>
    <div class="stats"><div><b>${seatCount(H)}</b><span>мест</span></div><div><b>${H.rows}</b><span>рядов</span></div><div><b>${money(H.price)}</b><span>от</span></div>${H.vip ? `<div><b>${H.vip}</b><span>VIP-ряда</span></div>` : ""}</div>
    <h3>Особенности</h3><ul class="feat">${H.info.map(i => `<li>${i}</li>`).join("")}${H.vip ? "<li>VIP-ряды: широкие кресла и больше места между рядами</li>" : ""}</ul></div>`);
  const g = m.querySelector("#gal");
  g.onclick = e => { const b = e.target.closest(".g"); if (b) g.scrollBy({left: (b.classList.contains("next") ? 1 : -1) * g.clientWidth, behavior: "smooth"}); };
}

function openTicket(id) {
  const t = db.get("sc_tickets", []).find(x => x.id == id), f = film(t.filmId), H = hall(t.hallId), act = !past(t.date, t.time);
  openModal(`<div class="tk-img big" ${vars(f)}>${img(f.poster)}${f.age ? `<span class="age">${f.age}</span>` : ""}</div><div class="sbody">
    <h2 style="margin:0">${f.title}</h2><p class="muted">${H.name}</p>
    <div class="two"><div><small class="muted">Дата и время</small><p><b>${dnum(t.date)} • ${t.time}</b></p></div><div><small class="muted">Оплачено</small><p><b>${money(t.total)}</b></p></div></div>
    <small class="muted">Места</small><p>${t.seats.map(s => typeof s === "string" ? s : s.id + " · " + TYPES[s.type].name).join("<br>")}</p>
    ${act ? `<div class="qrbig">${qr(t)}</div><p class="center muted">Покажите QR-код на входе · ${t.code}</p>` : `<p class="muted">Сеанс прошёл. Код билета: ${t.code}</p>`}</div>`, true);
}

// ---------- Страницы ----------
let hall3d = null, selDay = null, ptab = "active";
const card = f => `<a class="card" href="#/film/${f.id}"><div class="poster" ${vars(f)}>${img(f.poster)}<b>${f.title}</b></div><small>${f.genre}</small></a>`;
const hallCard = H => `<button class="hall" data-hall="${H.id}" style="--hc:${H.col}"><div class="hphoto">${img(H.photos[0])}</div><div class="hinfo"><h3>${H.name}</h3><p class="muted">${H.tag}</p>
  <p>${seatCount(H)} мест · от ${money(H.price)}</p></div></button>`;
const field = (label, inner) => `<label>${label}${inner}</label>`;

const pages = {
  home() {
    const f = FILMS[0];
    return `<section class="hero" ${vars(f)}>${img(f.poster)}<div class="hero-in"><span class="tag">Премьера ${f.date}</span><h1>${f.title}</h1>
      <p>${f.desc}</p><a class="btn" href="#/film/${f.id}">Выбрать сеанс</a></div></section>
      <h2>Сейчас в кино</h2><div class="grid rise">${FILMS.filter(f => !f.cartoon).map(card).join("")}</div>
      <h2>Мультфильмы</h2><div class="grid">${FILMS.filter(f => f.cartoon).map(card).join("")}</div>`;
  },
  film(id) {
    const f = film(id); if (!f) return pages.home();
    selDay = selDay || days()[0];
    const sess = f.halls.map(hid => { const H = hall(hid); return `<div class="sess glass"><h3><span>${H.name}</span><span class="muted">от ${money(H.price)}</span></h3>
      <div class="times">${TIMES.map(t => `<button class="time" data-go="#/seats/${f.id}/${hid}/${selDay}/${t}" ${past(selDay, t) ? "disabled" : ""}>${t}</button>`).join("")}</div></div>`; }).join("");
    return `<div class="film"><div class="poster" ${vars(f)}>${img(f.poster)}<b>${f.title}</b></div><div>
      <h1>${f.title}</h1><p class="muted">${f.orig}</p>
      <div class="meta"><span class="tag">${f.genre}</span><span class="tag">${dur(f)}</span>${f.age ? `<span class="tag">${f.age}</span>` : ""}</div>
      <p>${f.desc}</p><dl><dt>Режиссёр</dt><dd>${f.dir}</dd><dt>В ролях</dt><dd>${f.cast}</dd><dt>Дата выхода</dt><dd>${f.date}</dd></dl>
      <h2 style="margin-top:28px">Сеансы</h2><div class="tabs">${days().map(d => `<button class="tab ${d === selDay ? "on" : ""}" data-day="${d}">${dlabel(d)}</button>`).join("")}</div>${sess}</div></div>`;
  },
  halls() {
    return `<h2>Залы Suranyshki Cinema</h2><p class="muted" style="margin-bottom:20px">Семь форматов под одной крышей. Нажмите на зал, чтобы посмотреть фото и подробности.</p>
      <div class="halls">${HALLS.map(hallCard).join("")}</div>`;
  },
  login() {
    return `<form class="auth glass" id="f-login" novalidate><h2 style="margin-top:0">Вход</h2><p class="muted">Войдите в аккаунт, чтобы покупать билеты.</p>
      ${field("Почта", `<input id="l-mail" type="email" autocomplete="email" inputmode="email" placeholder="name@gmail.com">`)}
      ${field("Пароль", `<input id="l-pass" type="password" autocomplete="current-password">`)}
      <div class="err" id="err"></div><button class="btn wide">Войти</button>
      <p class="center" style="margin-top:18px"><a class="link" href="#/register">Впервые у нас? Создайте аккаунт</a></p></form>`;
  },
  register() {
    return `<form class="auth glass" id="f-reg" novalidate><h2 style="margin-top:0">Создать аккаунт</h2>
      <div class="two">${field("Имя", `<input id="r-first" autocomplete="given-name">`)}${field("Фамилия", `<input id="r-last" autocomplete="family-name">`)}</div>
      ${field("Номер телефона", `<div class="phone"><span>+7</span><input id="r-phone" inputmode="numeric" autocomplete="tel-national" placeholder="707 123 1234"></div>`)}
      ${field("Почта", `<input id="r-mail" type="email" autocomplete="email" inputmode="email" placeholder="name@gmail.com">`)}
      ${field("Пароль", `<input id="r-pass" type="password" autocomplete="new-password">`)}
      <ul class="rules" id="rules"><li data-r="len">минимум 6 символов</li><li data-r="num">хотя бы одна цифра</li><li data-r="up">хотя бы одна заглавная буква</li></ul>
      <div class="err" id="err"></div><button class="btn wide">Создать аккаунт</button>
      <p class="center" style="margin-top:18px"><a class="link" href="#/login">Уже есть аккаунт? Войти</a></p></form>`;
  },
  profile() {
    const u = me(); if (!u) return go("#/login");
    const all = db.get("sc_tickets", []).filter(t => t.email === u.email).reverse();
    const list = all.filter(t => (ptab === "active") === !past(t.date, t.time));
    const body = list.length ? `<div class="tickets">${list.map(t => { const f = film(t.filmId), H = hall(t.hallId); return `<button class="tk" data-ticket="${t.id}">
      <div class="tk-img" ${vars(f)}>${img(f.poster)}${f.age ? `<span class="age">${f.age}</span>` : ""}</div>
      <div class="tk-body"><h3>${f.title}</h3><p class="muted">${H.name}</p><small class="muted">Дата и время</small><p><b>${dnum(t.date)} • ${t.time}</b></p><span class="muted">Детали билета ›</span></div></button>`; }).join("")}</div>`
      : ptab === "active" ? `<div class="empty"><h2>Здесь появятся ваши билеты</h2><p class="muted">Пока нет активных билетов. Выберите фильм и займите лучшие места в 3D-зале.</p><a class="btn" href="#/">Выбрать фильм</a></div>`
      : `<div class="empty"><p class="muted">История пока пуста.</p></div>`;
    return `<h2 style="margin:24px 0 4px">${u.name}</h2><p class="muted">${u.email}</p>
      <p style="margin-top:14px"><button class="btn ghost" id="b-out">Выйти</button></p>
      <div class="seg"><button data-tab="active" class="${ptab === "active" ? "on" : ""}">Активные билеты</button><button data-tab="hist" class="${ptab === "hist" ? "on" : ""}">История</button></div>${body}`;
  },
  seats(fid, hid, date, time) {
    const u = me(); if (!u) { sessionStorage.next = location.hash; return go("#/login"); }
    const f = film(fid), H = hall(hid);
    return `<h2 style="margin:24px 0 0">${f.title}</h2><p class="muted">${H.name} · ${dlabel(date)} · ${time}</p>
      <div class="book"><div id="stage"><div id="tip"></div><span class="hint">Вращайте зал, колесо или щипок приближают</span></div>
      <aside class="side glass"><h3>Ваш выбор</h3><p class="muted">Не больше 6 мест. ${f.age === "18+" ? "Фильм 18+: детские билеты недоступны. " : ""}${time >= "21:00" ? "После 21:00 детские билеты недоступны." : ""}</p>
      <div class="legend"><span><i style="background:${H.kids ? "#ffd23f" : H.col}"></i>свободно</span><span><i style="background:#00e054"></i>выбрано</span><span><i style="background:#3a424b"></i>занято</span>${H.vip ? `<span><i style="background:#b07cff"></i>VIP, +40%</span>` : ""}</div>
      <div id="list"></div><div class="note" id="note"></div><div class="total" id="total">0 ₸</div>
      <button class="btn wide" id="b-buy" disabled>Купить билеты</button></aside></div>`;
  }
};

// ---------- Роутер ----------
function go(h) { location.hash = h; return ""; }
function route() {
  if (hall3d) { hall3d.destroy(); hall3d = null; }
  closeModal();
  const [, page = "", ...a] = location.hash.split("/");
  app.innerHTML = (pages[page || "home"] || pages.home)(...a);
  window.scrollTo(0, 0);
  const tab = {halls: "halls", profile: "profile", login: "profile", register: "profile"}[page] || "home";
  document.querySelectorAll(".tabbar a").forEach(x => x.classList.toggle("on", x.dataset.p === tab));
  if (page === "login") bindLogin();
  if (page === "register") bindRegister();
  if (page === "profile" && $("#b-out")) $("#b-out").onclick = () => { localStorage.removeItem("sc_me"); toast("Вы вышли"); go("#/"); };
  if (page === "seats" && $("#stage")) bindSeats(...a);
}
addEventListener("hashchange", route);
document.addEventListener("click", e => {
  const g = e.target.closest("[data-go]"); if (g) go(g.dataset.go);
  const d = e.target.closest("[data-day]"); if (d) { selDay = d.dataset.day; route(); }
  const h = e.target.closest("[data-hall]"); if (h) openHall(h.dataset.hall);
  const t = e.target.closest("[data-ticket]"); if (t) openTicket(t.dataset.ticket);
  const p = e.target.closest("[data-tab]"); if (p) { ptab = p.dataset.tab; route(); }
});

// ---------- Вход и регистрация ----------
const BAD_MAIL = ["mail.ru", "bk.ru", "inbox.ru", "list.ru", "yandex.ru", "ya.ru", "rambler.ru"];   // российские почты не принимаем
const MAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const clean = (el, re) => el.addEventListener("input", () => el.value = el.value.replace(re, ""));   // запрещённые символы просто не вводятся
function finish(u) {
  db.set("sc_me", {name: u.name, email: u.email}); toast("Добро пожаловать, " + u.name);
  const n = sessionStorage.next; sessionStorage.removeItem("next"); go(n || "#/profile");
}
function bindLogin() {
  clean($("#l-mail"), /[^A-Za-z0-9._%+@-]/g);
  $("#f-login").onsubmit = e => {
    e.preventDefault();
    const u = db.get("sc_users", []).find(x => x.email === $("#l-mail").value.trim().toLowerCase() && x.pass === hashStr($("#l-pass").value));
    u ? finish(u) : $("#err").textContent = "Неверная почта или пароль.";
  };
}
function bindRegister() {
  const NAME = /[^A-Za-zА-Яа-яЁёӘәІіҢңҒғҮүҰұҚқӨөҺһ\- ]/g, ph = $("#r-phone"), pw = $("#r-pass");
  clean($("#r-first"), NAME); clean($("#r-last"), NAME); clean($("#r-mail"), /[^A-Za-z0-9._%+@-]/g);
  ph.addEventListener("input", () => { const d = ph.value.replace(/\D/g, "").slice(0, 10); ph.value = [d.slice(0, 3), d.slice(3, 6), d.slice(6)].filter(Boolean).join(" "); });
  const rules = v => ({len: v.length >= 6, num: /\d/.test(v), up: /[A-ZА-ЯЁ]/.test(v)});
  pw.addEventListener("input", () => { pw.value = pw.value.replace(/\s/g, ""); const r = rules(pw.value); document.querySelectorAll("#rules li").forEach(li => li.classList.toggle("ok", r[li.dataset.r])); });
  $("#f-reg").onsubmit = e => {
    e.preventDefault();
    const first = $("#r-first").value.trim(), last = $("#r-last").value.trim(), phone = ph.value.replace(/\D/g, ""), mail = $("#r-mail").value.trim().toLowerCase();
    const fail = t => $("#err").textContent = t, users = db.get("sc_users", []);
    if (!first || !last) return fail("Введите имя и фамилию.");
    if (phone.length !== 10) return fail("Номер должен содержать ровно 10 цифр после +7.");
    if (!MAIL_RE.test(mail)) return fail("Введите настоящую почту, например name@gmail.com.");
    if (BAD_MAIL.includes(mail.split("@")[1])) return fail("Российские почты (mail.ru, yandex.ru и другие) не поддерживаются. Используйте gmail.com, icloud.com и т. п.");
    if (!Object.values(rules(pw.value)).every(Boolean)) return fail("Пароль: минимум 6 символов, одна цифра и одна заглавная буква.");
    if (users.some(u => u.email === mail)) return fail("Эта почта уже зарегистрирована. Нажмите «Войти».");
    const u = {name: first + " " + last, first, last, phone: "+7" + phone, email: mail, pass: hashStr(pw.value)};
    users.push(u); db.set("sc_users", users); finish(u);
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
    db.set("sc_tickets", ts); ptab = "active"; toast("Билеты куплены!"); go("#/profile");
  };
}
route();
