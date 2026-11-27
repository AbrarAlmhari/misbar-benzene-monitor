/* مِسبار — واجهة المستخدم (بدون مكتبات) */
(() => {
const $ = s => document.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = (x, d = 0) => x == null || isNaN(x) ? "—" : Number(x).toLocaleString("en-US", {maximumFractionDigits: d, minimumFractionDigits: d});
const pct = (x, d = 0) => x == null || isNaN(x) ? "—" : num(x * 100, d) + "%";
const dt = s => s ? String(s).replace("T", " ").slice(0, 16) : "—";
/* bidi: a number (already formatted) + unit in one LTR-isolated run, so "0.12 ppb" never flips to "ppb 0.12" */
const vu = (v, unit = "") => `<bdi class="vu" dir="ltr">${v}${unit ? `<span class="u"> ${unit}</span>` : ""}</bdi>`;
const dv = s => vu(dt(s));
const LV = {green:"أخضر", yellow:"أصفر · إنذار مبكر", red:"أحمر · بلاغ", purple:"طوارئ", inconclusive:"غير حاسم", maintenance:"صيانة", none:"لا توجد قراءات", info:"معلومة"};
const FST = {pending:"قيد المراجعة", active:"مفعّلة", rejected:"مرفوضة", suspended:"موقوفة"};
const CST = {open:"مفتوح", acknowledged:"تم التأكيد", action:"تم الإجراء", verifying:"قيد التحقق", closed:"مغلق"};
const ROLE = {admin:"مدير النظام", etma:"منسق ETMA", manager:"مدير منشأة", engineer:"مهندس بيئة", auditor:"مدقق"};
const SEV = {high: "مرتفعة", medium: "متوسطة", low: "منخفضة"};
const OPS = ["admin", "etma", "auditor"];
const tag = (k, map = LV, extra = "") => `<span class="tag t-${esc(k)} ${extra}">${esc(map[k] || k)}</span>`;
const badge = tag;
const sevTag = (sev, label) => `<span class="tag sev-${esc(sev)}">${esc(label)}</span>`;
const PROV = {sim: "قراءات محاكاة", real: "قياس حقيقي · EPA", model: "◇ تقدير النموذج", valid: "○ تحقق لاحق", derived: "مشتق", rule: "قواعد المحرك"};
const prov = (k, t) => `<span class="prov ${k}">${esc(t || PROV[k])}</span>`;
const STC = {green: "#2E7D4F", yellow: "#D9A400", red: "#B23A2F", purple: "#6B2F7A", inconclusive: "#8C969D", maintenance: "#1D5FA8", none: "#DCDFDA"};
const ROLE_IS = r => ME && ME.user.role === r, role = () => ME ? ME.user.role : "", isOps = () => OPS.includes(role());
const can = {   // mirrors need() in server.py; the server still enforces every rule
  approve: () => ["etma", "admin"].includes(role()), maint: () => ["manager", "engineer", "admin"].includes(role()),
  ack: () => ["manager", "engineer", "admin"].includes(role()), close: () => ["etma", "admin"].includes(role()),
  editFac: () => ["manager", "admin"].includes(role()), sensors: () => ["admin", "etma"].includes(role()),
  demo: () => ["admin", "etma"].includes(role()), bypass: () => role() === "admin", notice: () => ["admin", "etma"].includes(role()),
  outbox: () => ["admin", "etma"].includes(role()), audit: () => ["admin", "auditor"].includes(role()), users: () => role() === "admin",
};
let ME = null, META = null, TIMER = null, ANIM = null, CACHE = new Map(), CLOCK = null;

async function api(path, opt = {}) {
  const o = {method: opt.method || "GET", headers: {}, credentials: "same-origin"};
  if (opt.body) { o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(opt.body); o.method = opt.method || "POST"; }
  const r = await fetch("/api/" + path, o);
  const j = await r.json().catch(() => ({error: "خطأ في الاتصال"}));
  if (!r.ok) { if (r.status === 401 && ME && !path.startsWith("login")) { ME = null; go("login"); } throw new Error(j.error || "خطأ"); }
  return j;
}
/* GET once per render: the shell and the page share the same calls */
function get(path) { if (!CACHE.has(path)) CACHE.set(path, api(path).catch(e => { CACHE.delete(path); throw e; })); return CACHE.get(path); }
function toast(t) { const e = $("#toast"); e.textContent = t; e.hidden = false; e.setAttribute("role", "status"); clearTimeout(e._t); e._t = setTimeout(() => e.hidden = true, 3200); }

/* ---- side panel: modal(html) / closeModal() keep their signatures; rendered as a panel sliding from the left edge ---- */
let PANEL_RET = null;
function modal(html) {
  const m = $("#modal"), body = $("#modal-body");
  if (m.hidden) PANEL_RET = document.activeElement;
  let h = html.trim(), title = "";
  const t = h.match(/^<h2[^>]*>([\s\S]*?)<\/h2>/);
  if (t) { title = t[1]; h = h.slice(t[0].length); }
  body.innerHTML = `<div class="sp-head"><h2 id="sp-title">${title}</h2><button type="button" class="sp-close" data-close aria-label="إغلاق اللوحة">✕</button></div>${h}`;
  const box = m.querySelector(".modal-box");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "sp-title"); box.tabIndex = -1;
  m.hidden = false;
  body.querySelectorAll("[data-close]").forEach(b => b.onclick = closeModal);
  const f = body.querySelector("input:not([type=hidden]),select,textarea") || body.querySelector(".sp-close");
  setTimeout(() => f && f.focus(), 30);
}
function closeModal() {
  const m = $("#modal"); if (m.hidden) return;
  m.hidden = true; $("#modal-body").innerHTML = "";
  if (PANEL_RET && document.contains(PANEL_RET)) PANEL_RET.focus(); PANEL_RET = null;
}
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
addEventListener("keydown", e => {
  const m = $("#modal"); if (m.hidden) return;
  if (e.key === "Escape") { e.stopImmediatePropagation(); closeModal(); return; }
  if (e.key === "Tab") {   // keep focus inside the panel
    const f = $$('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', m).filter(x => x.getClientRects().length);
    if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    else if (!m.contains(document.activeElement)) { e.preventDefault(); a.focus(); }
  }
});
function go(h) { if (location.hash !== "#" + h) location.hash = h; else route(); }
function form(el) { const o = {}; new FormData(el).forEach((v, k) => o[k] = typeof v === "string" ? v.trim() : v); el.querySelectorAll("input[type=checkbox]").forEach(c => o[c.name] = c.checked); return o; }
const safe = (fn) => async (...a) => { try { return await fn(...a); } catch (x) { toast(x.message); } };

/* ------------------------- shared components ------------------------- */
/* verdict strip: status tag + sentence + reason + since-when, coloured inline-start border */
function verdictStrip(st, sentence, why, since, tagHtml, actions = "") {
  return `<div class="verdict vc-${esc(st)}">${tagHtml || tag(st)}<div class="vt"><span class="big">${sentence}</span>${why ? `<span class="why">${why}</span>` : ""}${since ? `<span class="since">${since}</span>` : ""}</div>${actions}</div>`;
}
/* threshold meter: bar + black threshold ticks + scale label. v = ratio, max = scale end */
function tmeter(v, max, ticks = [], label = "", cls = "") {
  const w = v == null || isNaN(v) ? 0 : Math.max(0, Math.min(100, v / max * 100));
  return `<div class="tm" role="img" aria-label="${esc(label)}"><div class="bar"><i class="${cls}" style="width:${w}%"></i>${ticks.map(t => `<b style="inset-inline-start:${t / max * 100}%" title="${pct(t)}"></b>`).join("")}</div>
  <div class="sc"><span>${ticks.map(t => pct(t)).join(" · ")}</span><span>${esc(label)}</span></div></div>`;
}
function panel(title, body, opt = {}) {
  return `<section class="panel ${opt.cls || ""}" ${opt.id ? `id="${opt.id}"` : ""}><div class="ph"><h2>${title}</h2>${opt.meta ? `<span class="meta">${opt.meta}</span>` : ""}${opt.act ? `<div class="act">${opt.act}</div>` : ""}</div>
  <div class="pb" ${opt.pad === false ? 'style="padding:0"' : ""}>${body}</div>${opt.foot ? `<div class="pf">${opt.foot}</div>` : ""}</section>`;
}
const empty = (t, plain) => `<div class="empty ${plain ? "plain" : ""}">${t}</div>`;
const src = t => `<div class="src">المصدر: ${t}</div>`;
const segm = (id, opts, cur, aria) => `<div class="seg" role="group" aria-label="${esc(aria || "")}" id="${id}">${opts.map(([v, t]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join("")}</div>`;
function onSeg(id, fn) { const g = document.getElementById(id); if (g) g.querySelectorAll("button").forEach(b => b.onclick = () => fn(b.dataset.v)); }
const addH = (iso, h) => { const d = new Date(String(iso).slice(0, 19) + "Z"); d.setUTCHours(d.getUTCHours() + h); return d.toISOString().slice(0, 16); };
const hDiff = (a, b) => (new Date(String(a).slice(0, 19) + "Z") - new Date(String(b).slice(0, 19) + "Z")) / 3600000;
const dur = h => { if (h == null || isNaN(h)) return "—"; const s = h < 0 ? "−" : ""; h = Math.abs(h); const H = Math.floor(h), M = Math.round((h - H) * 60); return `${s}${H} س${M ? ` ${M} د` : ""}`; };
/* status sentences from v5 (unchanged) */
const MSG = {green: "الجهاز يشيل البنزين بشكل سليم.", yellow: "إنذار مبكر: الكربون قريب يتشبع أو البنزين بعد الجهاز بدأ يرتفع.", red: "الجهاز أضاف بنزين أو المدخنة فوق حد التصريح. تم فتح بلاغ عند المنشأة وETMA.",
  purple: "طوارئ: الجهاز ما يعالج الهواء. طبقوا خطة الطوارئ وبلّغوا المركز الوطني فورًا.", inconclusive: "القراءة غير صالحة (خط العينة أو الحساس). ما نطلق حكم.", maintenance: "الجهاز في وضع الصيانة. التنبيهات موقوفة.", none: "ما وصلت قراءات بعد."};

const LOGO = `<svg width="30" height="30" viewBox="0 0 240 240" aria-hidden="true"><polygon points="120,36 192.7,78 192.7,162 120,204 47.3,162 47.3,78" fill="none" stroke="#F3EFE6" stroke-width="14"/><circle cx="120" cy="120" r="40" fill="none" stroke="#6FC1B3" stroke-width="12"/><line x1="234" y1="120" x2="166" y2="120" stroke="#E9A65C" stroke-width="12"/><circle cx="120" cy="120" r="13" fill="#E9A65C"/><path d="M74 120 H58 L50 94 L42 146 L34 120 H6" fill="none" stroke="#E9A65C" stroke-width="10"/></svg>`;

/* ------------------------- auth pages ------------------------- */
function authShell(inner) {
  $("#app").innerHTML = `<div class="auth"><div class="hero">${LOGO.replace('width="30" height="30"', 'width="72" height="72"')}
  <h1>مِسبار</h1><p>نظام يتحقق باستمرار إن أجهزة معالجة الهواء في المنشآت ما تطلّع بنزين أكثر من اللي يدخلها، بحساس كاوست الليزري، وينبّه قبل ما تصير المشكلة.</p>
  <p style="font-size:14px">الكل يقيس كم انشال من الملوث… واحنا نقيس وش طلع بداله.</p></div>
  <div class="formside"><div class="formbox">${inner}</div></div></div>`;
}
function pageLogin() {
  authShell(`<h1>تسجيل الدخول</h1><p class="sub">للمنشآت المشاركة ومنسقي جمعية ETMA</p>
  <form id="f"><label>البريد الإلكتروني<input name="email" type="email" required autocomplete="username"></label>
  <label>كلمة المرور<input name="password" type="password" required autocomplete="current-password"></label>
  <div id="e" class="err"></div><button class="btn" style="width:100%">دخول</button></form>
  <p style="margin-top:14px">منشأة جديدة؟ <a href="#register">سجّل منشأتك في البرنامج</a></p>
  <div class="demo-acc"><b>حسابات تجريبية</b> (اضغط لتعبئتها):<br>
  ${[["admin@misbar.sa","Misbar@2026","مدير النظام"],["etma@misbar.sa","Etma@2026","منسق ETMA"],["manager@f1.sa","Manager@2026","مدير المنشأة (أ)"],["engineer@f1.sa","Engineer@2026","مهندسة البيئة (أ)"],["manager@f4.sa","Manager@2026","منشأة طلبها قيد المراجعة"],["auditor@misbar.sa","Audit@2026","مدقق"]]
    .map(a => `<button type="button" data-e="${a[0]}" data-p="${a[1]}">${a[2]} — <span class="mono">${a[0]}</span></button>`).join("<br>")}</div>`);
  document.querySelectorAll(".demo-acc button").forEach(b => b.onclick = () => { $("[name=email]").value = b.dataset.e; $("[name=password]").value = b.dataset.p; });
  $("#f").onsubmit = async e => { e.preventDefault(); $("#e").textContent = "";
    try { await api("login", {body: form(e.target)}); await loadMe(); go("home"); } catch (x) { $("#e").textContent = x.message; } };
}
function pageRegister() {
  const opt = a => a.map(v => `<option>${esc(v)}</option>`).join("");
  authShell(`<h1>تسجيل منشأة</h1><p class="sub">بعد التسجيل تراجع جمعية ETMA الطلب، وإذا انقبل يصير للمنشأة رقم ويتجدول تركيب مِسبار.</p>
  <form id="f"><h3>بيانات المنشأة</h3>
  <label>اسم المنشأة<input name="name" required maxlength="120"></label>
  <div class="grid g2"><label>رقم السجل التجاري (10 أرقام)<input name="cr_number" required pattern="\\d{10}" inputmode="numeric"></label>
  <label>رقم الترخيص البيئي<input name="env_license" maxlength="40"></label></div>
  <div class="grid g2"><label>المدينة<select name="city">${opt(META.cities)}</select></label>
  <label>نوع النشاط<select name="ftype">${opt(META.ftypes)}</select></label></div>
  <label>الجهة الرقابية<select name="regulator">${opt(META.regulators)}</select></label>
  <label>العنوان<input name="address" maxlength="200"></label>
  <div class="grid g2"><label>خط العرض (اختياري)<input name="lat" inputmode="decimal"></label><label>خط الطول (اختياري)<input name="lon" inputmode="decimal"></label></div>
  <h3>حساب مدير المنشأة</h3>
  <div class="grid g2"><label>الاسم<input name="mgr_name" required></label><label>الجوال<input name="mgr_phone" required inputmode="tel"></label></div>
  <label>البريد الإلكتروني<input name="mgr_email" type="email" required></label>
  <label>كلمة المرور (8 خانات على الأقل)<input name="password" type="password" minlength="8" required></label>
  <label style="display:flex;gap:8px;align-items:flex-start;font-weight:400"><input type="checkbox" name="agree" style="width:auto;min-height:auto;margin-top:6px">
  <span>أوافق على اتفاق برنامج التحقق: بيانات القياس ملك المنشأة، وETMA تشوف نتائج الدورات والبلاغات فقط، والبلاغ اللي ما ينقفل خلال 72 ساعة يُرفع للجهة الرقابية، وفي الطوارئ تبلّغ المنشأة المركز الوطني فورًا.</span></label>
  <div id="e" class="err"></div><button class="btn" style="width:100%">إرسال الطلب</button></form>
  <p><a href="#login">عندي حساب</a></p>`);
  $("#f").onsubmit = async e => { e.preventDefault(); $("#e").textContent = "";
    try { const r = await api("register", {body: form(e.target)});
      authShell(`<h1>تم إرسال الطلب</h1><p>رقم الطلب: <b>#${r.facility_id}</b>. الطلب الحين عند جمعية ETMA للمراجعة، وتقدر تسجّل دخول وتتابع حالته.</p><a class="btn" href="#login">تسجيل الدخول</a>`);
    } catch (x) { $("#e").textContent = x.message; } };
}

/* ------------------------- shell ------------------------- */
async function loadMe() { try { ME = await api("me"); } catch { ME = null; } }
const IC = {
  home: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>`,
  fac: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 21V9l6 4V9l6 4V5h6v16z"/></svg>`,
  station: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12h4l3-7 4 14 3-7h6"/></svg>`,
  reports: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 2h9l5 5v15H6z"/><path d="M9 12h7M9 16h7M14 2v5h5"/></svg>`,
  gov: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/></svg>`,
  chat: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4h16v12H8l-4 4z"/></svg>`,
  bell: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg>`,
  menu: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`,
};
const facActive = () => isOps() || (ME.facility && ME.facility.status === "active");
function navItems() {
  const r = role();
  if (OPS.includes(r)) return [["home", "نظرة عامة", IC.home], ["facilities", "المنشآت", IC.fac], ["station", "محطة الرصد", IC.station], ["reports", "التقارير والتحليلات", IC.reports], ["grp", "الإدارة"], ["governance", "إدارة النظام والحوكمة", IC.gov]];
  if (!facActive()) return [["home", "حالة الطلب", IC.home]];
  return [["home", "نظرة عامة", IC.home], ["facility", "منشأتي", IC.fac], ["station", "محطة الرصد", IC.station], ["reports", "التقارير والتحليلات", IC.reports]];
}
/* demo clock = latest device reading the account can see (the same MAX(last_seen) the AI uses) */
async function demoClock() {
  try { const fs = await get("facilities"); let t = null; fs.forEach(f => (f.sensors || []).forEach(s => { if (s.last_seen && (!t || s.last_seen > t)) t = s.last_seen; })); CLOCK = t; } catch { CLOCK = null; }
  return CLOCK;
}
/* shell(active, title, inner, opt): opt = {controls, tabs, crumbs, sim:false} */
async function shell(active, title, inner, opt = {}) {
  let unread = 0, openN = 0;
  const [n, cs] = await Promise.all([get("notifications").catch(() => []), facActive() ? get("cases").catch(() => []) : []]);
  unread = n.filter(x => !x.read).length; openN = cs.filter(c => c.status !== "closed").length;
  if (facActive()) await demoClock();
  const f = ME.facility, u = ME.user;
  const showSim = opt.sim !== false && facActive();
  $("#app").innerHTML = `<div class="app">
  <aside class="rail" id="rail" aria-label="القائمة الرئيسية"><a class="brand" href="#home">${LOGO}<span><b>مِسبار</b><small>التحقق من أجهزة معالجة الهواء</small></span></a>
  <nav class="side">${navItems().map(([h, t, ic]) => h === "grp" ? `<div class="grp">${t}</div>` : `<a href="#${h}" class="${active === h ? "on" : ""}" ${active === h ? 'aria-current="page"' : ""} title="${t}">${ic}<span class="lb">${t}</span>${h === "home" && openN && facActive() ? `<span class="cnt" aria-label="${openN} بلاغ مفتوح">${openN}</span>` : ""}</a>`).join("")}</nav>
  <div class="sp"></div>
  ${facActive() ? `<button type="button" class="rail-btn" id="rail-chat" title="مساعد مِسبار">${IC.chat}<span class="lb">مساعد مِسبار</span></button>` : ""}
  <div class="acct"><button type="button" id="acct-btn" aria-haspopup="menu" aria-expanded="false" title="${esc(u.name)}"><span class="av" aria-hidden="true">${esc((u.name || "؟").trim().charAt(0))}</span>
  <span class="who"><b>${esc(u.name)}</b><small>${ROLE[u.role]}${f && f.name ? ` · ${esc(f.name.split(" — ")[0])}` : ""}</small></span></button>
  <div class="acct-menu" id="acct-menu" role="menu" hidden><button type="button" role="menuitem" id="acct-pw">تغيير كلمة المرور</button><button type="button" role="menuitem" id="acct-out">تسجيل الخروج</button></div></div></aside>
  <div class="work"><header class="top"><button type="button" class="iconbtn menu-btn" id="menu-btn" aria-label="القائمة" aria-controls="rail" aria-expanded="false">${IC.menu}</button>
  <div class="ttl">${opt.crumbs ? `<nav class="crumbs" aria-label="مسار التنقل">${opt.crumbs}</nav>` : ""}<h1>${title}</h1></div>
  ${opt.controls ? `<div class="ctl">${opt.controls}</div>` : ""}<span class="sp"></span>
  ${showSim ? `<span class="simchip" title="قراءات أجهزة مِسبار في هذا النموذج الأولي محاكاة">قراءات الأجهزة: محاكاة</span>` : ""}
  ${CLOCK ? `<span class="clock">ساعة العرض ${vu(`<b>${dt(CLOCK)}</b>`)}</span>` : ""}
  <button type="button" class="iconbtn" id="bell" aria-label="التنبيهات${unread ? ` (${unread} غير مقروءة)` : ""}" title="التنبيهات">${IC.bell}${unread ? `<span class="dot">${unread}</span>` : ""}</button></header>
  ${opt.tabs ? `<nav class="tabsbar" aria-label="أقسام الصفحة">${opt.tabs}</nav>` : ""}
  <main class="main" id="main">${inner}</main></div></div>`;
  $("#bell").onclick = () => showNotifications();
  const mb = $("#menu-btn"), rail = $("#rail");
  mb.onclick = () => { const o = !rail.classList.contains("open"); rail.classList.toggle("open", o); mb.setAttribute("aria-expanded", o); };
  rail.querySelectorAll(".side a").forEach(a => a.addEventListener("click", () => rail.classList.remove("open")));
  if ($("#rail-chat")) $("#rail-chat").onclick = () => { const fab = document.getElementById("mc-fab"); if (fab) fab.click(); };
  const ab = $("#acct-btn"), am = $("#acct-menu");
  ab.onclick = e => { e.stopPropagation(); am.hidden = !am.hidden; ab.setAttribute("aria-expanded", !am.hidden); if (!am.hidden) $("#acct-pw").focus(); };
  am.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); am.hidden = true; ab.setAttribute("aria-expanded", "false"); ab.focus(); } });
  $("#acct-out").onclick = async () => { await api("logout", {method: "POST", body: {}}); ME = null; go("login"); };
  $("#acct-pw").onclick = () => { am.hidden = true; modal(`<h2>تغيير كلمة المرور</h2><form id="pf"><label>كلمة المرور الحالية<input type="password" name="old" required autocomplete="current-password"></label><label>كلمة المرور الجديدة (8 خانات على الأقل)<input type="password" name="new" minlength="8" required autocomplete="new-password"></label><div class="err" id="pe"></div><div class="row"><button class="btn">حفظ</button><button type="button" class="btn sec" data-close>إلغاء</button></div></form>`);
    $("#pf").onsubmit = async e => { e.preventDefault(); try { await api("password", {body: form(e.target)}); closeModal(); toast("تم تغيير كلمة المرور"); } catch (x) { $("#pe").textContent = x.message; } }; };
}
document.addEventListener("click", e => { const am = $("#acct-menu"); if (am && !am.hidden && !e.target.closest(".acct")) { am.hidden = true; const b = $("#acct-btn"); if (b) b.setAttribute("aria-expanded", "false"); } });
/* bell → notifications side panel (same data and same mark-as-read call as the old page) */
async function showNotifications() {
  const n = await api("notifications").catch(e => { toast(e.message); return null; }); if (!n) return;
  modal(`<h2>التنبيهات</h2><p class="sub">الأحدث أولًا · ${n.filter(x => !x.read).length} غير مقروءة</p>
  ${n.map(x => `<div class="notif ${x.read ? "" : "unread"}">${tag(x.level)}<div class="tx"><div>${esc(x.text)}</div><small class="mut">${dv(x.ts)}${x.case_id ? ` · <a href="#case-${x.case_id}" data-close>فتح البلاغ</a>` : ""}</small></div></div>`).join("") || empty("لا توجد تنبيهات.")}`);
  $$("#modal-body a[data-close]").forEach(a => a.addEventListener("click", () => closeModal()));
  const ids = n.filter(x => !x.read).map(x => x.id);
  if (ids.length) api("notifications/read", {body: {ids}}).then(() => { const d = $("#bell .dot"); if (d) d.remove(); CACHE.delete("notifications"); }).catch(() => {});
}

/* ------------------------- chart ------------------------- */
function chart(el, hourly) {
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight; if (!W || !hourly.length) { el.innerHTML = ""; return; }
    const p = {l: 44, r: 10, t: 10, b: 24}, n = hourly.length;
    const ymax = Math.max(40, ...hourly.map(h => Math.max(h.b0, h.b1))) * 1.1;
    const X = i => p.l + i / Math.max(1, n - 1) * (W - p.l - p.r), Y = v => H - p.b - v / ymax * (H - p.t - p.b);
    const col = {red: "#B23A2F", purple: "#6B2F7A", yellow: "#d9a400"};
    let bands = ""; hourly.forEach((h, i) => { if (col[h.status]) bands += `<rect x="${X(i) - (W - p.l - p.r) / n / 2}" y="${p.t}" width="${(W - p.l - p.r) / n + 1}" height="${H - p.t - p.b}" fill="${col[h.status]}" opacity=".12"/>`; });
    const line = k => hourly.map((h, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(h[k]).toFixed(1)).join("");
    let ticks = ""; [0, .25, .5, .75, 1].forEach(f => { const v = Math.round(ymax * f); ticks += `<line x1="${p.l}" x2="${W - p.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#E2DACB"/><text x="${p.l - 6}" y="${Y(v) + 4}" font-size="11" fill="#5d6b74" text-anchor="end">${v}</text>`; });
    let xt = ""; if (W > 500) for (let i = 0; i < n; i += Math.max(1, Math.round(n / 6))) xt += `<text x="${X(i)}" y="${H - 6}" font-size="11" fill="#5d6b74" text-anchor="middle">${esc(hourly[i].t.slice(5, 13).replace("T", " "))}</text>`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="direction:ltr">${bands}${ticks}${xt}<path d="${line("b0")}" fill="none" stroke="#2A7369" stroke-width="2"/><path d="${line("b1")}" fill="none" stroke="#D9822B" stroke-width="2.4"/></svg>`;
  };
  draw(); new ResizeObserver(draw).observe(el);
}

/* ------------------------- sensor dashboard ------------------------- */
async function sensorBlock(sid, opts = {}) {
  const d = await api(`sensors/${sid}/series?hours=${opts.hours || 72}`);
  const L = d.last || {}, S = d.state || {}, st = S.last_status || "none";
  const msg = {green: "الجهاز يشيل البنزين بشكل سليم.", yellow: "إنذار مبكر: الكربون قريب يتشبع أو البنزين بعد الجهاز بدأ يرتفع.", red: "الجهاز أضاف بنزين أو المدخنة فوق حد التصريح. تم فتح بلاغ عند المنشأة وETMA.",
    purple: "طوارئ: الجهاز ما يعالج الهواء. طبقوا خطة الطوارئ وبلّغوا المركز الوطني فورًا.", inconclusive: "القراءة غير صالحة (خط العينة أو الحساس). ما نطلق حكم.", maintenance: "الجهاز في وضع الصيانة. التنبيهات موقوفة.", none: "ما وصلت قراءات بعد."}[st];
  const canMaint = ["manager", "engineer", "admin"].includes(ME.user.role);
  const yn = S.yn || {}, an = S.anomalies || [], T = d.thresholds, LH = d.last_hours || [];
  const H = LH.find(h => h.hint !== "inconclusive") || {};
  const hints = LH.slice(0, 4).map(h => h.hint);
  const YN = {need_data: "يحتاج بيانات أكثر", healthy: "سليم: ما فيه اختراق", early_breakthrough: "بدأ الاختراق", breakthrough: "وصل حد التبديل (10%)", fitted: "منحنى الاختراق واضح"};
  const qcTxt = L.qc_reason === "ok" ? "القراءة صالحة" : (L.qc_reason || "").split(",").map(f => d.flag_ar[f] || f).join("، ") || "—";
  const nRed = hints.filter(h => h === "added" || h === "over_limit").length;
  return `<div class="card" style="margin-bottom:14px">
  <div class="row"><h2 style="margin:0">الجهاز ${esc(d.sensor.code)}</h2>${d.unit ? `<span class="sub" style="margin:0">يراقب: ${esc(d.unit.name)} (${esc(META.utypes[d.unit.utype] || d.unit.utype)})</span>` : ""}
  <span class="right sub" style="margin:0">آخر قراءة: ${dt(d.sensor.last_seen)} · التخفيف 1:${num(d.sensor.dilution)}</span></div>
  <div class="verdict v-${st}" style="margin-top:10px">${badge(st)}<span class="big">${msg}</span>
  ${canMaint ? `<span class="right noprint">${S.maintenance ? `<button class="btn org" data-mend="${sid}">إنهاء تبديل الكربون</button>` : `<button class="btn sec" data-mstart="${sid}">بدء تبديل الكربون</button>`}</span>` : ""}</div>
  ${S.ai_reason && st !== "green" ? `<p style="margin:-4px 0 12px"><b>السبب:</b> ${esc(S.ai_reason)}</p>` : ""}
  <div class="grid gmain"><div><div class="legend"><span style="--c:#2A7369">بنزين قبل الجهاز (P0)</span><span style="--c:#D9822B">بنزين بعد الجهاز (P1)</span><span style="--c:#B23A2F">ساعات الأحمر</span><span style="--c:#d9a400">ساعات الأصفر</span></div>
  <div class="fig" id="ch${sid}"></div><p class="sub" style="font-size:13px">متوسط كل ساعة، جزء بالمليار عند الحساس. قيمة المدخنة = القيمة × ${num(d.sensor.dilution)}.</p></div>
  <div class="grid" style="align-content:start">
  <div class="card" style="border:2px solid var(--org)"><h3>الذكاء الاصطناعي</h3>
  <div class="kpi"><div class="v">${yn.ratio_now == null ? "—" : pct(yn.ratio_now, 1)}</div><div class="l">البنزين الخارج من الداخل (اختراق الكربون) · <b>${YN[yn.status] || "—"}</b></div></div>
  <div class="meter" title="الشريط الكامل = 10% حد التبديل"><i style="width:${Math.min(100, (yn.ratio_now || 0) / T.yn_target * 100)}%"></i></div>
  <div class="l" style="margin-top:6px">${yn.hours_left != null ? `Yoon–Nelson: باقي تقريبًا <b>${yn.hours_left < 1 ? "أقل من ساعة" : num(yn.hours_left) + " ساعة"}</b> لين 10% ${yn.fit ? `<bdi dir="ltr">(R² = ${num(yn.fit.r2, 2)})</bdi>` : ""}` : "Yoon–Nelson: ما فيه منحنى اختراق كافي بعد (الكربون سليم)"}</div>
  <h3 style="margin:12px 0 6px">حالات غير طبيعية (آخر 24 ساعة)</h3>
  ${an.length ? `<ul class="anl">${an.slice(-3).reverse().map(a => `<li>${badge(a.severity === "high" ? "red" : "yellow", {red: a.type_ar, yellow: a.type_ar})} <small>${esc(a.explain_ar)}</small></li>`).join("")}</ul>` : `<p class="sub" style="margin:0">ما فيه شي غير طبيعي.</p>`}
  <div class="row noprint" style="margin-top:10px"><button class="btn sm sec" data-why="${d.sensor.facility_id}">السبب والتوصيات</button><button class="btn sm sec" data-wif="${d.sensor.facility_id}">ماذا لو؟</button></div></div>
  <div class="card"><h3>خطوات التحليل لآخر ساعة ${H.ts ? `<small class="sub">${dt(H.ts)}</small>` : ""}</h3><div class="steps">
  <div class="step"><div><b>الجودة</b><small>${esc(qcTxt)}</small></div>${badge(L.qc_reason === "ok" ? "green" : "inconclusive", {green: "صالحة", inconclusive: "غير صالحة"})}</div>
  <div class="step"><div><b>هل أضاف الجهاز بنزين؟</b><small>z = <bdi dir="ltr">${num(H.z, 1)}</bdi> (فوق ${num(T.z)} = أكبر من تشويش الحساس${H.z < 0 ? "، والسالب يعني البنزين بعد الجهاز أقل من قبله" : ""})</small></div>${badge(H.z > T.z ? "red" : "green", {red: "أضاف", green: "لا"})}</div>
  <div class="step"><div><b>الإزالة</b><small>البنزين ${pct(H.rem_b, 1)} (الحد ${pct(T.removal_warn)}) · التولوين ${pct(H.rem_t, 1)}</small></div>${badge(H.rem_b < T.removal_warn ? "yellow" : "green", {yellow: "ضعيفة", green: "سليمة"})}</div>
  <div class="step"><div><b>حد التصريح</b><small>المدخنة ≥ ${num(H.voc_mg, 1)} mg/m³ (الحد ${num(T.permit_voc_mg_m3)})</small></div>${badge(H.voc_mg > T.permit_voc_mg_m3 ? "red" : "green", {red: "فوق الحد", green: "تحت الحد"})}</div>
  <div class="step"><div><b>التكرار</b><small>${nRed} من آخر 4 ساعات (الأحمر من ${T.red_hours})</small></div>${badge(st)}</div></div></div></div></div>
  <div class="grid g4" style="margin-top:12px">
  <div class="card kpi"><div class="v">${num(L.b0, 1)}</div><div class="l">بنزين قبل (ppb)</div></div>
  <div class="card kpi"><div class="v">${num(L.b1, 1)}</div><div class="l">بنزين بعد (ppb)</div></div>
  <div class="card kpi"><div class="v">${pct(L.benz_rem24)}</div><div class="l">إزالة البنزين آخر 24 ساعة</div></div>
  <div class="card kpi"><div class="v">${pct(L.tol_removal, 1)}</div><div class="l">إزالة التولوين (اللي يشوفه اختبار المجموع)</div></div></div>
  ${d.maintenance.length ? `<h3 style="margin-top:14px">سجل تبديل الكربون</h3><table><tr><th>البداية</th><th>النهاية</th><th>الكربون (رطل)</th><th>ملاحظة</th></tr>${d.maintenance.map(m => `<tr><td>${dt(m.start_ts)}</td><td>${dt(m.end_ts)}</td><td class="n">${num(m.carbon_lb)}</td><td>${esc(m.note)}</td></tr>`).join("")}</table>` : ""}
  </div>`.replace(`id="ch${sid}"></div>`, `id="ch${sid}" data-h='${esc(JSON.stringify(d.hourly))}'></div>`);
}
const CONF = {high: "ثقة عالية", medium: "ثقة متوسطة", low: "ثقة منخفضة"};
async function showWhy(fid) {
  const r = await api(`ai/root_cause?facility=${fid}`);
  modal(`<h2>السبب المحتمل والتوصيات</h2><p class="sub">من قواعد المحرك وقراءات الجهاز. الذكاء الاصطناعي ما يخترع أرقام.</p>
  ${r.sensors.map(s => s.causes.map((c, i) => `<div class="card" style="margin-bottom:10px${i ? "" : ";border:2px solid var(--org)"}"><h3 style="margin:0 0 6px">${esc(c.title_ar)} <small class="sub">· ${CONF[c.confidence]}</small></h3>
  <ul>${c.evidence.map(e => `<li>${esc(e)}</li>`).join("")}</ul><b>المطلوب:</b><ul>${c.recommendations.map(x => `<li>${esc(x.text_ar)}</li>`).join("")}</ul></div>`).join("")).join("")}`);
}
async function showWhatIf(fid) {
  modal(`<h2>ماذا لو؟</h2><p class="sub">نفس معادلات المحرك على آخر ساعة. تقدير، مو قياس.</p><form id="wf" class="grid g3">
  <label>نزول كفاءة الإزالة (%)<input name="removal_drop_pct" inputmode="decimal" placeholder="20"></label>
  <label>تغير الحمل الداخل (%)<input name="inlet_change_pct" inputmode="decimal" placeholder="50"></label>
  <label>تأخير تبديل الكربون (ساعة)<input name="delay_h" inputmode="decimal" placeholder="24"></label>
  <button class="btn">احسب</button></form><div id="wo" style="margin-top:12px"></div>`);
  $("#wf").onsubmit = async e => { e.preventDefault(); const f = form(e.target); const q = Object.entries(f).filter(([k, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
    const r = await api(`ai/what_if?facility=${fid}&${q}`);
    const row = (l, a, b) => `<tr><td>${l}</td><td class="n">${a}</td><td class="n"><b>${b}</b></td></tr>`;
    $("#wo").innerHTML = r.sensors.map(s => `<h3>${esc(s.sensor)}</h3><ul>${s.assumptions_ar.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
    <table><tr><th></th><th>الحين</th><th>ماذا لو</th></tr>${row("بنزين بعد الجهاز (ppb)", num(s.now.benzene_out_ppb, 1), num(s.what_if.benzene_out_ppb, 1))}
    ${row("إزالة البنزين", pct(s.now.removal_benzene, 1), pct(s.what_if.removal_benzene, 1))}
    ${row("المدخنة mg/m³ (الحد " + num(s.now.permit_voc_mg_m3) + ")", num(s.now.stack_voc_out_mg_m3_min, 1), num(s.what_if.stack_voc_out_mg_m3_min, 1))}
    ${row("الحكم", esc(s.now.status_ar), esc(s.what_if.status_ar))}${row("اختبار المجموع (FID) يقول", s.now.totals_test_says_pass ? "ناجح" : "فاشل", s.what_if.totals_test_says_pass ? "ناجح" : "فاشل")}</table>`).join("") || "<p>ما فيه بيانات كافية.</p>"; };
}
function wireSensor(root = document) {
  root.querySelectorAll("[id^=ch]").forEach(el => { if (el.dataset.h) chart(el, JSON.parse(el.dataset.h)); });
  root.querySelectorAll("[data-why]").forEach(b => b.onclick = () => showWhy(b.dataset.why).catch(e => toast(e.message)));
  root.querySelectorAll("[data-wif]").forEach(b => b.onclick = () => showWhatIf(b.dataset.wif));
  root.querySelectorAll("[data-mstart]").forEach(b => b.onclick = () => {
    modal(`<h2>بدء تبديل الكربون</h2><p>التنبيهات بتتوقف لين تنهي التبديل. حوّلوا على الفلتر الاحتياطي أو أوقفوا التعبئة على الخط حسب إجراءاتكم.</p><form id="mf"><label>ملاحظة<input name="note" placeholder="مثال: تحويل على الفلتر الاحتياطي"></label><button class="btn">بدء</button></form>`);
    $("#mf").onsubmit = async e => { e.preventDefault(); await api(`sensors/${b.dataset.mstart}/maintenance/start`, {body: form(e.target)}); closeModal(); toast("بدأ وضع الصيانة"); route(); }; });
  root.querySelectorAll("[data-mend]").forEach(b => b.onclick = () => {
    modal(`<h2>إنهاء تبديل الكربون</h2><p>مِسبار بيراقب 24 ساعة يتأكد إن البنزين بعد الجهاز رجع طبيعي، وأي بلاغ مفتوح ينتقل لمرحلة التحقق.</p><form id="mf"><label>كمية الكربون الجديد (رطل)<input name="carbon_lb" inputmode="decimal" value="5000"></label><label>ملاحظة<input name="note"></label><button class="btn">إنهاء</button></form>`);
    $("#mf").onsubmit = async e => { e.preventDefault(); const f = form(e.target); f.carbon_lb = parseFloat(f.carbon_lb) || null; await api(`sensors/${b.dataset.mend}/maintenance/end`, {body: f}); closeModal(); toast("تم تسجيل التبديل"); route(); }; });
}

/* ------------------------- pages ------------------------- */
async function pageHome() {
  const r = ME.user.role;
  if (["admin", "etma", "auditor"].includes(r)) return pageOverview();
  const f = ME.facility;
  if (!f || f.status !== "active") {
    return shell("home", "حالة الطلب", `<div class="card"><p>منشأتك: <b>${esc(f && f.name)}</b> ${badge(f ? f.status : "pending", FST)}</p>
    ${f && f.status === "rejected" ? `<p class="err">سبب الرفض: ${esc(f.reject_reason)}</p>` : `<p>جمعية ETMA تراجع الطلب. بعد القبول يصير لمنشأتك رقم، ويتجدول مسح الموقع وتركيب مِسبار.</p>
    <ol><li>مراجعة الطلب والاتفاق</li><li>مسح الموقع وفتحات العينات</li><li>التركيب والمعايرة والمقارنة بالمختبر</li><li>أسبوع الأساس ثم التشغيل</li></ol>`}</div>`);
  }
  const fac = await api(`facilities/${f.id}`);
  const blocks = []; for (const s of fac.sensors) blocks.push(await sensorBlock(s.id));
  const cases = (await api("cases")).filter(c => c.status !== "closed");
  await shell("home", `لوحة المنشأة: ${esc(fac.name)}`, `<p class="sub">رقم المنشأة ${esc(fac.code)} · ${esc(fac.city)} · ${esc(fac.regulator)}</p>
  ${cases.length ? `<div class="card" style="border:2px solid var(--red);margin-bottom:14px"><h2>بلاغات مفتوحة</h2>${casesTable(cases)}</div>` : ""}
  ${blocks.join("") || `<div class="card">ما فيه أجهزة مِسبار مركبة بعد. التركيب يتم عن طريق فريق مِسبار وETMA.</div>`}`);
  wireSensor(); wireCases(); autoRefresh();
}
async function pageOverview() {
  const o = await api("overview"); const demo = await api("demo/status").catch(() => ({}));
  const pri = await api("ai/prioritize").catch(() => null);
  const r = ME.user.role;
  await shell("home", "نظرة عامة على برنامج التحقق", `<p class="sub">جمعية ETMA تشوف نتائج الدورات والبلاغات، والقراءات الخام ملك المنشأة.</p>
  <div class="grid g4"><div class="card kpi"><div class="v">${o.counts.active}</div><div class="l">منشآت مفعّلة</div></div>
  <div class="card kpi"><div class="v">${o.counts.open}</div><div class="l">بلاغات مفتوحة</div></div>
  <div class="card kpi"><div class="v">${o.counts.warn}</div><div class="l">إنذارات مبكرة الحين</div></div>
  <div class="card kpi"><div class="v">${o.counts.pending}</div><div class="l">طلبات انضمام تنتظر</div></div></div>
  ${r !== "auditor" ? `<div class="card noprint" style="margin-top:14px"><h2>المحاكاة التجريبية</h2><p class="sub">تشغّل الجهاز MSB-001 بقراءات محاكاة تمر بنفس مسار الجهاز الحقيقي (المحرك والذكاء الاصطناعي والتنبيهات).</p>
  <div class="row"><span>الحالة: <b>${demo.running ? "تشتغل" : "متوقفة"}</b></span>
  <label style="margin:0;display:flex;gap:6px;align-items:center">السرعة <select id="spd" style="width:auto;margin:0">${[1, 5, 12, 30].map(s => `<option value="${s}" ${demo.speed == s ? "selected" : ""}>${s} دورة/ثانية</option>`).join("")}</select></label>
  ${demo.running ? `<button class="btn sec" id="dstop">إيقاف</button>` : `<button class="btn" id="dstart">تشغيل</button>`}
  <button class="btn sec" id="djump">تقديم 6 ساعات</button><button class="btn sec" id="djump24">تقديم يوم</button>${r === "admin" ? `<button class="btn red" id="dbyp">محاكاة عطل تحويل (طوارئ)</button>` : ""}</div></div>` : ""}
  ${o.pending.length ? `<div class="card" style="margin-top:14px"><h2>طلبات الانضمام</h2><div class="scroll"><table><tr><th>المنشأة</th><th>السجل التجاري</th><th>المدينة</th><th>النشاط</th><th>الجهة الرقابية</th><th>التاريخ</th><th></th></tr>
  ${o.pending.map(f => `<tr><td>${esc(f.name)}</td><td class="mono">${esc(f.cr_number)}</td><td>${esc(f.city)}</td><td>${esc(f.ftype)}</td><td>${esc(f.regulator)}</td><td>${dt(f.created_at)}</td>
  <td>${r !== "auditor" ? `<button class="btn sm" data-appr="${f.id}">قبول</button> <button class="btn sm sec" data-rej="${f.id}">رفض</button>` : ""}</td></tr>`).join("")}</table></div></div>` : ""}
  <div class="card" style="margin-top:14px"><h2>المنشآت المفعّلة</h2>${facTable(o.facilities)}</div>
  ${pri && pri.order.length ? `<div class="card" style="margin-top:14px"><h2>أولويات التفتيش (الذكاء الاصطناعي)</h2><p class="sub">${esc(pri.method_ar)}</p><div class="scroll"><table><tr><th>#</th><th>المنشأة</th><th>الجهاز</th><th>الحالة</th><th>درجة الخطر</th><th>السبب</th></tr>
  ${pri.order.map(x => `<tr class="click" data-fac="${x.facility.id}"><td class="n">${x.rank}</td><td>${esc(x.facility.name)}</td><td class="mono">${esc(x.sensor)}</td><td>${badge(x.status)}</td><td><div class="meter" style="width:120px;display:inline-block;vertical-align:middle"><i style="width:${x.risk_score}%"></i></div> <b>${x.risk_score}</b></td><td><small>${esc(x.reason_ar || "—")}</small></td></tr>`).join("")}</table></div></div>` : ""}
  <div class="card" style="margin-top:14px"><h2>البلاغات المفتوحة</h2>${o.open_cases.length ? casesTable(o.open_cases) : "<p class='sub'>ما فيه بلاغات مفتوحة.</p>"}
  ${o.mean_close_h != null ? `<p class="sub">متوسط زمن إغلاق البلاغ: ${num(o.mean_close_h, 1)} ساعة</p>` : ""}</div>`);
  wireCases(); wireFac();
  const sp = () => parseFloat($("#spd").value);
  if ($("#dstart")) $("#dstart").onclick = async () => { await api("demo/start", {body: {speed: sp()}}); toast("بدأت المحاكاة"); route(); };
  if ($("#dstop")) $("#dstop").onclick = async () => { await api("demo/stop", {body: {}}); route(); };
  if ($("#djump")) $("#djump").onclick = async () => { $("#djump").disabled = true; await api("demo/jump", {body: {hours: 6}}); toast("تقدمنا 6 ساعات"); route(); };
  if ($("#djump24")) $("#djump24").onclick = async () => { $("#djump24").disabled = true; toast("جاري تقديم 24 ساعة…"); await api("demo/jump", {body: {hours: 24}}); toast("تقدمنا يوم"); route(); };
  if ($("#dbyp")) $("#dbyp").onclick = async () => { await api("demo/bypass", {body: {hours: 2}}); toast("بدأ عطل التحويل: الجهاز ما يعالج لمدة ساعتين"); };
  document.querySelectorAll("[data-appr]").forEach(b => b.onclick = async () => { const x = await api(`facilities/${b.dataset.appr}/approve`, {body: {}}); toast("تم القبول: " + x.code); route(); });
  document.querySelectorAll("[data-rej]").forEach(b => b.onclick = () => { modal(`<h2>رفض الطلب</h2><form id="rf"><label>السبب<input name="reason" required></label><button class="btn red">رفض</button></form>`);
    $("#rf").onsubmit = async e => { e.preventDefault(); await api(`facilities/${b.dataset.rej}/reject`, {body: form(e.target)}); closeModal(); route(); }; });
  autoRefresh();
}
/* ------------------------- EPA station (real data) + AI ------------------------- */
function stationChart(el, series, thr) {
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight; if (!W || !series.length) return;
    const p = {l: 40, r: 10, t: 10, b: 24}, n = series.length;
    const ymax = Math.max(thr * 1.4, ...series.map(s => s.benzene || 0)) * 1.1;
    const X = i => p.l + i / Math.max(1, n - 1) * (W - p.l - p.r), Y = v => H - p.b - v / ymax * (H - p.t - p.b);
    let path = "", pen = false; series.forEach((s, i) => { if (s.benzene == null) { pen = false; return; } path += (pen ? "L" : "M") + X(i).toFixed(1) + "," + Y(s.benzene).toFixed(1); pen = true; });
    let tpath = "", tp = false; series.forEach((s, i) => { if (s.toluene == null) { tp = false; return; } tpath += (tp ? "L" : "M") + X(i).toFixed(1) + "," + Y(Math.min(s.toluene, ymax)).toFixed(1); tp = true; });
    let ticks = ""; [0, .5, 1].forEach(f => { const v = ymax * f; ticks += `<line x1="${p.l}" x2="${W - p.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#E2DACB"/><text x="${p.l - 6}" y="${Y(v) + 4}" font-size="11" fill="#5d6b74" text-anchor="end">${v.toFixed(1)}</text>`; });
    let xt = ""; for (let i = 0; i < n; i += Math.max(1, Math.round(n / 6))) xt += `<text x="${X(i)}" y="${H - 6}" font-size="11" fill="#5d6b74" text-anchor="middle">${esc(series[i].t.slice(5, 13).replace("T", " "))}</text>`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="direction:ltr">${ticks}${xt}<line x1="${p.l}" x2="${W - p.r}" y1="${Y(thr)}" y2="${Y(thr)}" stroke="#B23A2F" stroke-dasharray="5 4"/>
    <path d="${tpath}" fill="none" stroke="#9fb3bb" stroke-width="1.4"/><path d="${path}" fill="none" stroke="#2A7369" stroke-width="2.4"/></svg>`;
  };
  draw(); new ResizeObserver(draw).observe(el);
}
let STATION_AT = null;   // hour picked on the slider (null = follow the demo clock)
const H0 = Date.UTC(2025, 0, 1);
const hIdx = iso => Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), +iso.slice(11, 13)) - H0) / 3600000);
const hIso = i => new Date(H0 + i * 3600000).toISOString().slice(0, 13) + ":00:00";
async function pageStation() {
  const q = STATION_AT ? `?at=${STATION_AT}` : "";
  const d = await api("ai/station" + q), mc = await api("ai/model_card").catch(() => ({}));
  const f = d.forecast || {}, R = f.risk || {}, fm = (mc.forecast_metrics || {}), am = (mc.anomaly_metrics || {}), rp = mc.replay_2025;
  const stTxt = {quiet: f.warning ? "إنذار مبكر: الذكاء الاصطناعي يتوقع ارتفاع البنزين" : "هادئ: ما فيه ارتفاع متوقع", spike_now: "البنزين مرتفع الحين", recent_spike: "صار ارتفاع خلال آخر 6 ساعات", no_data: "ما فيه قراءة هالساعة"}[f.state];
  const lvl = f.state === "spike_now" ? "red" : f.warning ? "yellow" : f.state === "no_data" ? "inconclusive" : "green";
  const ne = fm.new_episode_warning || {};
  const secs = ["N-NE", "NE-E", "E-SE", "SE-S", "S-SW", "SW-W", "W-NW", "NW-N"];
  await shell("station", "محطة الرصد: الذكاء الاصطناعي على بيانات حقيقية", `<p class="sub">${esc(d.note_ar)}<br>المحطة: ${esc(d.site.name)} · EPA ${esc(d.site.id)} · ساعة المحطة ${dt(d.station_time)}</p>
  <div class="card tbar noprint"><div class="row" style="justify-content:space-between"><b>الوقت الحالي</b>
  <span class="tval" id="tslv">${dt(d.station_time)}</span></div>
  <input type="range" id="tsl" min="${hIdx(d.range.start)}" max="${hIdx(d.range.end)}" step="1" value="${hIdx(d.station_time)}" aria-label="الوقت الحالي">
  <div class="row" style="justify-content:space-between;direction:ltr"><small class="sub">${dt(d.range.start).slice(0, 10)}</small>
  <span class="row"><button class="btn sm sec" id="tdayb">◀ يوم</button><button class="btn sm sec" id="thb">◀ ساعة</button><button class="btn sm sec" id="thf">ساعة ▶</button><button class="btn sm sec" id="tdayf">يوم ▶</button>
  ${STATION_AT ? `<button class="btn sm" id="tnow">رجوع لساعة العرض</button>` : `<small class="sub">متزامن مع ساعة العرض</small>`}</span>
  <small class="sub">${dt(d.range.end).slice(0, 10)}</small></div></div>
  <div class="verdict v-${lvl}">${badge(lvl, {green: "هادئ", yellow: "إنذار مبكر", red: "ارتفاع", inconclusive: "لا بيانات"})}<span class="big">${stTxt}</span></div>
  <div class="grid gmain"><div class="card"><div class="legend"><span style="--c:#2A7369">بنزين (ppb)</span><span style="--c:#9fb3bb">تولوين</span><span style="--c:#B23A2F">حد الارتفاع ${num(d.spike_threshold_ppb, 2)} ppb (أعلى 5% في 2024)</span></div>
  <div class="fig" id="stch"></div><p class="sub" style="font-size:13px">آخر 72 ساعة. قراءة كل ساعة بجهاز autoGC.</p></div>
  <div class="grid" style="align-content:start"><div class="card" style="border:2px solid var(--org)"><h3>توقع الذكاء الاصطناعي</h3>
  ${f.state === "quiet" ? ["3h", "6h", "12h"].map(k => `<div style="margin-bottom:8px"><div class="row" style="justify-content:space-between"><span>ارتفاع جديد خلال ${k.replace("h", " ساعات")}</span><b>${pct(R[k].probability)}</b></div>
  <div class="meter" style="position:relative"><i style="width:${Math.min(100, R[k].probability * 100)}%;${R[k].alarm ? "background:#B23A2F" : ""}"></i></div><small class="sub">حد الإنذار ${pct(R[k].alarm_threshold, 1)} (مضبوط على 2024 بإنذار كاذب 5%)</small></div>`).join("") : `<p class="sub">التوقع للارتفاع الجديد يشتغل لما البنزين هادئ.</p>`}
  ${f.forecast_6h_ppb ? `<div class="kpi" style="margin-top:8px"><div class="v">${num(f.forecast_6h_ppb.value, 2)} ppb</div><div class="l">البنزين المتوقع بعد 6 ساعات (المدى 80%: ${num(f.forecast_6h_ppb.range_80pct[0], 2)}–${num(f.forecast_6h_ppb.range_80pct[1], 2)})</div></div>` : ""}
  ${d.truth_next_6h_max_ppb != null ? `<p class="sub" style="margin-top:6px">للتحقق: أعلى قراءة فعلية في الـ6 ساعات الجاية كانت <b>${num(d.truth_next_6h_max_ppb, 2)} ppb</b> (النموذج ما شافها).</p>` : ""}
  ${(f.reasons || []).length ? `<h3 style="margin:10px 0 4px">ليش؟</h3><ul class="anl">${f.reasons.map(r => `<li><small>${esc(r.text_ar)}</small></li>`).join("")}</ul>` : ""}</div>
  <div class="card"><h3>ماذا لو تغيرت الرياح؟</h3><form id="swf" class="row"><select name="sector" style="width:auto;margin:0">${secs.map(x => `<option>${x}</option>`).join("")}</select>
  <label style="margin:0;display:flex;gap:6px;align-items:center"><input type="checkbox" name="calm" style="width:auto;min-height:auto"> رياح هادئة</label><button class="btn sm">احسب</button></form><div id="swo" style="margin-top:8px"></div></div></div></div>
  <div class="card" style="margin-top:14px"><h2>حالات غير طبيعية (آخر 7 أيام)</h2>${d.anomalies_7d.length ? `<div class="scroll"><table><tr><th>النوع</th><th>من</th><th>إلى</th><th>ساعات</th><th>الشرح</th></tr>
  ${d.anomalies_7d.slice().reverse().map(a => `<tr><td>${badge(a.severity === "high" ? "red" : a.severity === "medium" ? "yellow" : "info", {red: a.type_ar, yellow: a.type_ar, info: a.type_ar})}</td><td>${dt(a.start)}</td><td>${dt(a.end)}</td><td class="n">${a.hours}</td><td><small>${esc(a.explain_ar)}</small></td></tr>`).join("")}</table></div>` : "<p class='sub'>ما فيه.</p>"}</div>
  <div class="card" style="margin-top:14px"><h2>كيف اختبرنا الذكاء الاصطناعي</h2><p class="sub">تدريب على 2024 كاملة، واختبار على 2025 كاملة اللي ما شافها. نقارن دائمًا بطريقة بسيطة.</p>
  <div class="grid g2"><div class="scroll"><table><tr><th>التوقع (2025)</th><th>الذكاء الاصطناعي</th><th>الطريقة البسيطة</th></tr>
  ${["3h", "6h", "12h"].filter(k => ne[k]).map(k => `<tr><td>ارتفاع جديد خلال ${k.replace("h", " ساعات")} (ROC-AUC)</td><td class="n"><b>${num(ne[k].AI.ROC_AUC, 3)}</b></td><td class="n">${num(ne[k]["baseline: benzene now"].ROC_AUC, 3)}</td></tr>`).join("")}
  ${fm.forecast_6h_MAE_ppb ? `<tr><td>خطأ توقع البنزين بعد 6 ساعات</td><td class="n"><b>${num(fm.forecast_6h_MAE_ppb.AI, 2)} ppb</b></td><td class="n">${num(fm.forecast_6h_MAE_ppb.persistence, 2)} ppb</td></tr>` : ""}</table></div>
  <div class="scroll"><table><tr><th>اكتشاف الحالات غير الطبيعية (مزروعة في 2025)</th><th>مِسبار</th><th>حد ثابت</th></tr>
  ${Object.entries(am.per_type || {}).map(([k, v]) => `<tr><td>${esc({spike: "قفزة", drift: "ارتفاع تدريجي", stuck: "قراءة متجمدة", ratio: "نسبة غير معتادة", missing: "بيانات ناقصة"}[k] || k)}</td><td class="n"><b>${pct(v.caught_MISBAR)}</b></td><td class="n">${pct(v.caught_fixed_limit)}</td></tr>`).join("")}</table></div></div>
  ${rp ? `<h3 style="margin-top:14px">إعادة 2025 كاملة ساعة بساعة (${num(rp.episodes)} نوبة ارتفاع حقيقية)</h3><div class="scroll"><table><tr><th>بنفس وقت الإنذار</th><th>نوبات جاها إنذار قبلها</th><th>المهلة الوسيطة</th><th>إنذار كاذب/أسبوع</th></tr>
  <tr><td><b>الذكاء الاصطناعي</b></td><td class="n"><b>${pct(rp.episodes_warned_before_start)}</b></td><td class="n">${num(rp.median_lead_h)} ساعات</td><td class="n">${num(rp.false_warnings_per_week, 1)}</td></tr>
  <tr><td>الطريقة البسيطة (البنزين الحين)</td><td class="n">${pct(rp.baseline_benzene_now_same_warning_time.episodes_warned_before_start)}</td><td class="n">${num(rp.baseline_benzene_now_same_warning_time.median_lead_h)} ساعات</td><td class="n">${num(rp.baseline_benzene_now_same_warning_time.false_warnings_per_week, 1)}</td></tr>
  <tr><td>إنذار عشوائي</td><td class="n">${pct(rp.baseline_random_same_warning_time.episodes_warned_before_start_mean_of_20)}</td><td class="n">—</td><td class="n">—</td></tr></table></div>
  <p class="sub">بصراحة: الذكاء الاصطناعي أفضل بوضوح من العشوائي وأفضل شوي من الطريقة البسيطة، وبإنذارات كاذبة أقل. هذي محطة هواء خارجي، ودقته داخل المصنع تنثبت بعد التجربة الميدانية.</p>` : ""}</div>`);
  stationChart($("#stch"), d.series, d.spike_threshold_ppb);
  const sl = $("#tsl"), go2 = i => { i = Math.max(+sl.min, Math.min(+sl.max, i)); STATION_AT = hIso(i); const y = scrollY; pageStation().then(() => scrollTo(0, y)); };
  const paint = () => { const p = (sl.value - sl.min) / (sl.max - sl.min) * 100; sl.style.setProperty("--p", p + "%"); };
  paint();
  sl.oninput = () => { $("#tslv").textContent = dt(hIso(+sl.value)); paint(); };
  sl.onchange = () => go2(+sl.value);
  $("#thb").onclick = () => go2(+sl.value - 1); $("#thf").onclick = () => go2(+sl.value + 1);
  $("#tdayb").onclick = () => go2(+sl.value - 24); $("#tdayf").onclick = () => go2(+sl.value + 24);
  if ($("#tnow")) $("#tnow").onclick = () => { STATION_AT = null; const y = scrollY; pageStation().then(() => scrollTo(0, y)); };
  $("#swf").onsubmit = async e => { e.preventDefault(); const x = form(e.target);
    const r = await api(`ai/station_what_if?sector=${x.sector}${x.calm ? "&wind_speed=0.5" : ""}${STATION_AT ? "&at=" + STATION_AT : ""}`);
    const show = o => o.risk ? ["3h", "6h", "12h"].map(k => `${k}: ${pct(o.risk[k].probability)}${o.risk[k].alarm ? " ⚠" : ""}`).join(" · ") : "—";
    $("#swo").innerHTML = `<p style="margin:0">الحين: ${show(r.now)}<br><b>ماذا لو: ${show(r.what_if)}</b></p><small class="sub">${esc(r.note_ar)}</small>`; };
  autoRefresh();
}
function facTable(fs) {
  return `<div class="scroll"><table><tr><th>المنشأة</th><th>الرقم</th><th>المدينة</th><th>النشاط</th><th>الحالة الحين</th><th>اختراق الكربون</th><th>إزالة البنزين 24س</th><th>بلاغات</th></tr>
  ${fs.map(f => { const s = f.sensors[0] || {}; return `<tr class="click" data-fac="${f.id}"><td><b>${esc(f.name)}</b></td><td class="mono">${esc(f.code || "—")}</td><td>${esc(f.city)}</td><td>${esc(f.ftype)}</td>
  <td>${f.status === "active" ? badge(f.worst) : badge(f.status, FST)}</td><td class="n">${pct(s.ai_p, 1)}</td><td class="n">${pct(s.benz_rem24)}</td><td class="n">${f.open_cases}</td></tr>`; }).join("")}</table></div>`;
}
function wireFac() { document.querySelectorAll("[data-fac]").forEach(t => t.onclick = () => go("fac-" + t.dataset.fac)); }
function casesTable(cs) {
  return `<div class="scroll"><table><tr><th>البلاغ</th><th>المنشأة</th><th>الجهاز</th><th>المستوى</th><th>الحالة</th><th>فُتح</th><th>تصعيد</th></tr>
  ${cs.map(c => `<tr class="click" data-case="${c.id}"><td class="mono">${esc(c.code)}</td><td>${esc(c.fname || "")}</td><td class="mono">${esc(c.scode || "")}</td><td>${badge(c.level)}</td><td>${badge(c.status, CST)}</td><td>${dt(c.opened_ts)}</td>
  <td>${c.esc_regulator ? "جاهز للجهة الرقابية" : c.esc_manager ? "للمدير" : "—"}</td></tr>`).join("")}</table></div>`;
}
function wireCases() { document.querySelectorAll("[data-case]").forEach(t => t.onclick = () => go("case-" + t.dataset.case)); }

async function pageFacilities() {
  const fs = await api("facilities");
  await shell("facilities", "المنشآت", `<div class="card">${facTable(fs)}</div>`); wireFac();
}
async function pageFacility(fid) {
  fid = fid || ME.facility.id;
  const f = await api(`facilities/${fid}`); const r = ME.user.role;
  const isMgr = r === "manager" || r === "admin", isOps = r === "admin" || r === "etma";
  const blocks = []; if (["admin", "etma", "auditor"].includes(r) && f.status === "active") for (const s of f.sensors) blocks.push(await sensorBlock(s.id));
  await shell(["admin", "etma", "auditor"].includes(r) ? "facilities" : "facility", esc(f.name), `
  <p class="sub">${badge(f.status, FST)} · رقم المنشأة <b class="mono">${esc(f.code || "لم يُعيّن")}</b> · السجل التجاري <span class="mono">${esc(f.cr_number)}</span> · الترخيص البيئي <span class="mono">${esc(f.env_license || "—")}</span></p>
  ${blocks.join("")}
  <div class="grid g2">
  <div class="card"><h2>بيانات المنشأة</h2><form id="ff">
  <label>الاسم<input name="name" value="${esc(f.name)}" ${isMgr ? "" : "disabled"}></label>
  <div class="grid g2"><label>المدينة<select name="city" ${isMgr ? "" : "disabled"}>${META.cities.map(c => `<option ${c === f.city ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
  <label>النشاط<select name="ftype" ${isMgr ? "" : "disabled"}>${META.ftypes.map(c => `<option ${c === f.ftype ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label></div>
  <label>الجهة الرقابية<select name="regulator" ${isMgr ? "" : "disabled"}>${META.regulators.map(c => `<option ${c === f.regulator ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
  <label>الترخيص البيئي<input name="env_license" value="${esc(f.env_license || "")}" ${isMgr ? "" : "disabled"}></label>
  <label>العنوان<input name="address" value="${esc(f.address || "")}" ${isMgr ? "" : "disabled"}></label>
  <p class="sub">وافقت على اتفاق البرنامج: ${dt(f.agreement_at)}${f.approved_at ? ` · قُبلت: ${dt(f.approved_at)}` : ""}</p>
  ${isMgr ? `<button class="btn">حفظ</button>` : ""}</form></div>
  <div class="card"><h2>أجهزة المعالجة</h2><table><tr><th>الرمز</th><th>الاسم</th><th>النوع</th><th>الكربون</th><th>آخر تبديل</th></tr>
  ${f.units.map(u => `<tr><td class="mono">${esc(u.code)}</td><td>${esc(u.name)}</td><td>${esc(META.utypes[u.utype] || u.utype)}</td><td class="n">${num(u.carbon_lb)} رطل</td><td>${dt(u.last_change)}</td></tr>`).join("") || "<tr><td colspan=5>—</td></tr>"}</table>
  ${isMgr ? `<button class="btn sm sec" id="addunit" style="margin-top:8px">إضافة جهاز معالجة</button>` : ""}
  <h2 style="margin-top:16px">أجهزة مِسبار</h2><table><tr><th>الرمز</th><th>يراقب</th><th>المفتاح</th><th>التخفيف</th><th>آخر قراءة</th><th></th></tr>
  ${f.sensor_rows.map(s => `<tr><td class="mono">${esc(s.code)}</td><td>${esc((f.units.find(u => u.id === s.unit_id) || {}).code || "—")}</td><td class="mono">…${esc(s.key_last4)}</td><td>1:${num(s.dilution)}</td><td>${dt(s.last_seen)}</td>
  <td>${isOps ? `<button class="btn sm sec" data-rot="${s.id}">مفتاح جديد</button>` : ""}</td></tr>`).join("") || "<tr><td colspan=6>—</td></tr>"}</table>
  ${isOps && f.status === "active" ? `<button class="btn sm" id="addsens" style="margin-top:8px">تسجيل جهاز مِسبار</button>` : ""}</div>
  <div class="card"><h2>جهات الاتصال للتنبيهات</h2><table><tr><th>الاسم</th><th>الدور</th><th>الجوال</th><th>البريد</th><th>مناوب</th><th></th></tr>
  ${f.contacts.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.role)}</td><td class="mono">${esc(c.phone)}</td><td class="mono">${esc(c.email)}</td><td>${c.on_call ? "نعم" : "—"}</td><td>${isMgr ? `<button class="btn sm sec" data-delc="${c.id}">حذف</button>` : ""}</td></tr>`).join("")}</table>
  ${isMgr ? `<button class="btn sm sec" id="addc" style="margin-top:8px">إضافة جهة اتصال</button>` : ""}
  <p class="sub" style="margin-top:8px">المناوبين يوصلهم الاتصال الآلي والرسائل في الطوارئ.</p></div>
  <div class="card"><h2>المستخدمين</h2><table><tr><th>الاسم</th><th>البريد</th><th>الدور</th></tr>${f.users.map(x => `<tr><td>${esc(x.name)}</td><td class="mono">${esc(x.email)}</td><td>${ROLE[x.role]}</td></tr>`).join("")}</table>
  ${isMgr ? `<button class="btn sm sec" id="addu" style="margin-top:8px">إضافة مستخدم</button>` : ""}</div></div>`);
  wireSensor();
  const ffEl = $("#ff"); if (ffEl && isMgr) ffEl.onsubmit = async e => { e.preventDefault(); await api(`facilities/${fid}`, {method: "PUT", body: form(e.target)}); toast("تم الحفظ"); };
  if ($("#addunit")) $("#addunit").onclick = () => { modal(`<h2>إضافة جهاز معالجة</h2><form id="uf"><label>الاسم<input name="name" required></label><label>النوع<select name="utype">${Object.entries(META.utypes).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
    <div class="grid g2"><label>كمية الكربون (رطل)<input name="carbon_lb" inputmode="decimal"></label><label>جدول التبديل (يوم)<input name="change_days" inputmode="decimal"></label></div><button class="btn">إضافة</button></form>`);
    $("#uf").onsubmit = async e => { e.preventDefault(); await api(`facilities/${fid}/units`, {body: form(e.target)}); closeModal(); route(); }; };
  if ($("#addsens")) $("#addsens").onclick = () => { modal(`<h2>تسجيل جهاز مِسبار</h2><form id="sf"><label>جهاز المعالجة اللي يراقبه<select name="unit_id">${f.units.map(u => `<option value="${u.id}">${esc(u.code)} — ${esc(u.name)}</option>`).join("")}</select></label><label>نسبة التخفيف<input name="dilution" value="200" inputmode="numeric"></label><button class="btn">تسجيل</button></form>`);
    $("#sf").onsubmit = async e => { e.preventDefault(); const x = await api(`facilities/${fid}/sensors`, {body: form(e.target)});
      modal(`<h2>تم تسجيل ${esc(x.code)}</h2><p>هذا مفتاح الجهاز، يظهر <b>مرة وحدة بس</b>. يُحفظ في البوابة الطرفية للجهاز:</p><div class="key">${esc(x.api_key)}</div><p class="sub">البوابة ترسل القراءات إلى <span class="mono">POST /api/ingest</span> مع الترويسة <span class="mono">X-Device-Key</span>.</p><button class="btn" onclick="location.reload()">تم</button>`); }; };
  document.querySelectorAll("[data-rot]").forEach(b => b.onclick = async () => { if (!confirmBox()) return; const x = await api(`sensors/${b.dataset.rot}/rotate-key`, {body: {}}); modal(`<h2>مفتاح جديد</h2><div class="key">${esc(x.api_key)}</div><p class="sub">المفتاح القديم توقف.</p><button class="btn" onclick="location.reload()">تم</button>`); });
  if ($("#addc")) $("#addc").onclick = () => { modal(`<h2>جهة اتصال</h2><form id="cf"><label>الاسم<input name="name" required></label><label>الدور<input name="role" placeholder="مهندس البيئة / مناوب / السلامة"></label><label>الجوال<input name="phone" required></label><label>البريد<input name="email" type="email"></label><label style="display:flex;gap:8px"><input type="checkbox" name="on_call" style="width:auto;min-height:auto"> مناوب (يوصله اتصال الطوارئ)</label><button class="btn">إضافة</button></form>`);
    $("#cf").onsubmit = async e => { e.preventDefault(); await api(`facilities/${fid}/contacts`, {body: form(e.target)}); closeModal(); route(); }; };
  document.querySelectorAll("[data-delc]").forEach(b => b.onclick = async () => { await api(`contacts/${b.dataset.delc}`, {method: "DELETE"}); route(); });
  if ($("#addu")) $("#addu").onclick = () => { modal(`<h2>إضافة مستخدم</h2><form id="af"><label>الاسم<input name="name" required></label><label>البريد<input name="email" type="email" required></label><label>الجوال<input name="phone"></label><label>الدور<select name="role"><option value="engineer">مهندس بيئة</option><option value="manager">مدير منشأة</option></select></label><label>كلمة مرور مؤقتة<input name="password" minlength="8" required></label><div class="err" id="ae"></div><button class="btn">إضافة</button></form>`);
    $("#af").onsubmit = async e => { e.preventDefault(); try { await api(`facilities/${fid}/users`, {body: form(e.target)}); closeModal(); route(); } catch (x) { $("#ae").textContent = x.message; } }; };
}
function confirmBox() { return window.confirm("إصدار مفتاح جديد يوقف المفتاح الحالي فورًا. متأكدين؟"); }

async function pageCases() {
  const cs = await api("cases");
  await shell("cases", "البلاغات", `<div class="card">${cs.length ? casesTable(cs) : "<p class='sub'>ما فيه بلاغات.</p>"}</div>`); wireCases();
}
async function pageCase(id) {
  const c = await api(`cases/${id}`); const r = ME.user.role;
  const fac = ["manager", "engineer", "admin"].includes(r), etma = ["etma", "admin"].includes(r);
  const sla = c.ack_ts ? "تم التأكيد " + dt(c.ack_ts) : c.esc_manager ? "تجاوز مهلة التأكيد (ساعة) وتصعّد للمدير" : "مطلوب التأكيد خلال ساعة من الفتح";
  await shell("cases", `البلاغ ${esc(c.code)}`, `<p class="sub">${esc(c.fname)} (${esc(c.fcode)}) · الجهاز ${esc(c.scode)} · ${esc(c.regulator)}</p>
  <div class="verdict v-${c.level === "purple" ? "purple" : "red"}">${badge(c.level)} ${badge(c.status, CST)}<span class="big">${esc(c.summary)}</span></div>
  <div class="grid g2"><div class="card"><h2>المهل</h2><table>
  <tr><td>فُتح</td><td>${dt(c.opened_ts)}</td></tr><tr><td>التأكيد</td><td>${sla}</td></tr>
  <tr><td>الإجراء (خلال 24 ساعة)</td><td>${c.action_ts ? dt(c.action_ts) + " · " + esc(c.action_note) : "—"}</td></tr>
  <tr><td>التحقق (24 ساعة سليمة)</td><td>${c.verified_ts ? "اكتمل " + dt(c.verified_ts) : c.status === "verifying" ? `جاري: ${num(c.green_run)} من 288 دورة` : "—"}</td></tr>
  <tr><td>الرفع للجهة الرقابية (72 ساعة)</td><td>${c.esc_regulator ? "<b>جاهز للرفع حسب الاتفاق</b>" : "—"}</td></tr>
  <tr><td>أعلى فرق بنزين</td><td>${num(c.peak_dB, 1)} ppb عند الحساس (≈ ${num(c.peak_dB * c.dilution / 1000, 1)} ppm في المدخنة)</td></tr></table>
  <div class="row noprint" style="margin-top:10px">
  ${fac && c.status === "open" ? `<button class="btn" id="ack">تأكيد الاستلام</button>` : ""}
  ${fac && ["open", "acknowledged"].includes(c.status) ? `<button class="btn org" id="act">تسجيل الإجراء</button>` : ""}
  ${etma && c.status !== "closed" ? `<button class="btn ${c.verified_ts ? "" : "sec"}" id="close">${c.verified_ts ? "إغلاق البلاغ" : "إغلاق استثنائي"}</button>` : ""}
  <button class="btn sec" id="note">إضافة ملاحظة</button><a class="btn sec" href="#incident-${c.id}">تقرير الحادثة</a></div></div>
  <div class="card"><h2>سجل البلاغ</h2><ul class="timeline">${c.events.map(e => `<li><b>${esc(e.event)}</b> — ${esc(e.actor)}<br><small>${dt(e.ts)} ${e.note ? "· " + esc(e.note) : ""}</small></li>`).join("")}</ul></div></div>
  <div class="card" style="margin-top:14px"><h2>أول ساعة بعد فتح البلاغ</h2><div class="scroll"><table><tr><th>الوقت</th><th>بنزين قبل</th><th>بنزين بعد</th><th>الفرق</th><th>تولوين قبل</th><th>تولوين بعد</th><th>الحالة</th></tr>
  ${c.window.map(w => `<tr><td>${dt(w.ts)}</td><td class="n">${num(w.b0, 1)}</td><td class="n">${num(w.b1, 1)}</td><td class="n">${num(w.dB, 1)}</td><td class="n">${num(w.t0, 1)}</td><td class="n">${num(w.t1, 1)}</td><td>${badge(w.status)}</td></tr>`).join("")}</table></div></div>`);
  const post = async (p, b) => { try { await api(`cases/${id}/${p}`, {body: b}); route(); } catch (x) { toast(x.message); } };
  if ($("#ack")) $("#ack").onclick = () => post("ack", {});
  if ($("#act")) $("#act").onclick = () => { modal(`<h2>تسجيل الإجراء</h2><p class="sub">لو الإجراء تبديل كربون، استخدموا زر "بدء/إنهاء تبديل الكربون" في لوحة الجهاز عشان مِسبار يوقف التنبيهات وقت الصيانة.</p><form id="xf"><label>وش سويتوا؟<textarea name="note" required rows="3"></textarea></label><button class="btn">حفظ</button></form>`);
    $("#xf").onsubmit = e => { e.preventDefault(); closeModal(); post("action", form(e.target)); }; };
  if ($("#note")) $("#note").onclick = () => { modal(`<h2>ملاحظة</h2><form id="nf"><label><textarea name="note" required rows="3"></textarea></label><button class="btn">حفظ</button></form>`);
    $("#nf").onsubmit = e => { e.preventDefault(); closeModal(); post("note", form(e.target)); }; };
  if ($("#close")) $("#close").onclick = () => { modal(`<h2>إغلاق البلاغ</h2><form id="cf"><label>ملاحظة الإغلاق${c.verified_ts ? "" : " (سبب الإغلاق الاستثنائي)"}<textarea name="note" ${c.verified_ts ? "" : "required"} rows="3"></textarea></label><button class="btn">إغلاق</button></form>`);
    $("#cf").onsubmit = e => { e.preventDefault(); closeModal(); const f = form(e.target); f.force = !c.verified_ts; post("close", f); }; };
}
async function pageIncident(id) {
  const c = await api(`reports/incident/${id}`);
  await shell("reports", "", `<div class="noprint row" style="margin-bottom:12px"><button class="btn" onclick="window.print()">طباعة / حفظ PDF</button><a class="btn sec" href="#case-${c.id}">رجوع للبلاغ</a></div>
  <div class="card"><div class="row">${LOGO.replace(/#F3EFE6/g, "#0E2A3B")}<h1 style="margin:0">تقرير حادثة انبعاثات</h1><span class="right mono">${esc(c.code)}</span></div>
  <p class="sub">مُعد آليًا من مِسبار لتقديمه للجهة الرقابية. البيانات من حساس قياس مقارن قبل جهاز المعالجة وبعده.</p>
  <table><tr><td>المنشأة</td><td>${esc(c.fname)} (${esc(c.fcode)})</td></tr><tr><td>السجل التجاري</td><td class="mono">${esc(c.cr_number)}</td></tr><tr><td>الترخيص البيئي</td><td class="mono">${esc(c.env_license || "—")}</td></tr>
  <tr><td>الموقع</td><td>${esc(c.city)} · ${esc(c.address || "")}</td></tr><tr><td>الجهة الرقابية</td><td>${esc(c.regulator)}</td></tr>
  <tr><td>الجهاز</td><td>${esc(c.scode)} · نسبة التخفيف 1:${num(c.dilution)}</td></tr><tr><td>المستوى</td><td>${LV[c.level]}</td></tr>
  <tr><td>بداية الحادثة</td><td>${dt(c.opened_ts)}</td></tr><tr><td>الحالة</td><td>${CST[c.status]} ${c.closed_ts ? "· أُغلق " + dt(c.closed_ts) : ""}</td></tr>
  <tr><td>الوصف</td><td>${esc(c.summary)}</td></tr><tr><td>أعلى فرق بنزين</td><td>${num(c.peak_dB, 1)} ppb عند الحساس ≈ ${num(c.peak_dB * c.dilution / 1000, 1)} ppm في المدخنة</td></tr></table>
  <h2 style="margin-top:14px">القراءات (أول 6 ساعات)</h2><table><tr><th>الوقت</th><th>بنزين قبل</th><th>بنزين بعد</th><th>تولوين قبل</th><th>تولوين بعد</th><th>الحالة</th></tr>
  ${c.window.map(w => `<tr><td>${dt(w.ts)}</td><td class="n">${num(w.b0, 1)}</td><td class="n">${num(w.b1, 1)}</td><td class="n">${num(w.t0, 1)}</td><td class="n">${num(w.t1, 1)}</td><td>${LV[w.status]}</td></tr>`).join("")}</table>
  <h2 style="margin-top:14px">الإجراءات</h2><ul>${c.events.map(e => `<li>${dt(e.ts)} — ${esc(e.event)} (${esc(e.actor)}) ${esc(e.note || "")}</li>`).join("")}</ul>
  <p class="sub">القيم بالأجزاء في المليار عند الحساس بعد التخفيف. الأرقام الحالية من بيانات محاكاة.</p></div>`);
}
async function pageReports() {
  const r = ME.user.role; const ops = ["admin", "etma", "auditor"].includes(r);
  const fs = ops ? (await api("facilities")).filter(f => f.status === "active") : [ME.facility];
  await shell("reports", "التقارير", `<div class="card noprint"><form id="rf" class="row">
  ${ops ? `<label style="margin:0">المنشأة<select name="facility">${fs.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join("")}</select></label>` : ""}
  <label style="margin:0">الشهر<input name="month" type="month" value="2026-01" style="width:auto"></label><button class="btn">عرض التقرير الشهري</button></form></div><div id="rep"></div>`);
  $("#rf").onsubmit = async e => { e.preventDefault(); const f = form(e.target); const fid = f.facility || ME.facility.id;
    const d = await api(`reports/monthly?facility=${fid}&month=${f.month}`);
    $("#rep").innerHTML = `<div class="noprint" style="margin:12px 0"><button class="btn" onclick="window.print()">طباعة / حفظ PDF</button></div>
    <div class="card"><div class="row">${LOGO.replace(/#F3EFE6/g, "#0E2A3B")}<h1 style="margin:0">التقرير الشهري — ${esc(d.month)}</h1></div>
    <p class="sub">${esc(d.facility.name)} (${esc(d.facility.code)}) · ${esc(d.facility.regulator)}</p>
    ${d.sensors.map(s => { const a = s.agg || {}; const n = a.n || 0; const share = k => n ? pct((a[k] || 0) / n, 1) : "—";
      return `<h2>الجهاز ${esc(s.code)}</h2><div class="grid g4"><div class="card kpi"><div class="v">${num(n)}</div><div class="l">دورة قياس</div></div>
      <div class="card kpi"><div class="v">${share("g")}</div><div class="l">أخضر</div></div><div class="card kpi"><div class="v">${share("r")}</div><div class="l">أحمر/طوارئ</div></div>
      <div class="card kpi"><div class="v">${a.b0 ? pct(1 - a.b1 / a.b0, 1) : "—"}</div><div class="l">متوسط إزالة البنزين</div></div></div>
      <table style="margin-top:10px"><tr><th>المؤشر</th><th>القيمة</th></tr><tr><td>متوسط البنزين (ppb)</td><td>قبل ${num(a.b0, 1)} · بعد ${num(a.b1, 1)}</td></tr>
      <tr><td>متوسط التولوين (ppb)</td><td>قبل ${num(a.t0, 1)} · بعد ${num(a.t1, 1)}</td></tr><tr><td>دورات الحالات الأخرى</td><td>أصفر ${num(a.y)} · غير حاسم ${num(a.i)} · صيانة ${num(a.m)}</td></tr>
      <tr><td>ساعات roll-up (أحمر)</td><td>${num((a.r || 0) / 12, 1)}</td></tr></table>
      <h3 style="margin-top:10px">البلاغات</h3>${s.cases.length ? `<table><tr><th>البلاغ</th><th>المستوى</th><th>الحالة</th><th>فُتح</th><th>أُغلق</th></tr>${s.cases.map(c => `<tr><td class="mono">${esc(c.code)}</td><td>${LV[c.level]}</td><td>${CST[c.status]}</td><td>${dt(c.opened_ts)}</td><td>${dt(c.closed_ts)}</td></tr>`).join("")}</table>` : "<p class='sub'>ما فيه.</p>"}
      <h3>تبديلات الكربون</h3>${s.maintenance.length ? `<table><tr><th>البداية</th><th>النهاية</th><th>الكمية</th></tr>${s.maintenance.map(m => `<tr><td>${dt(m.start_ts)}</td><td>${dt(m.end_ts)}</td><td>${num(m.carbon_lb)} رطل</td></tr>`).join("")}</table>` : "<p class='sub'>ما فيه.</p>"}`; }).join("")}
    <p class="sub">بيانات محاكاة. التقرير يُرسل للمنشأة وETMA، وETMA تضمّنه في تقريرها الدوري للجهة الرقابية.</p></div>`; };
  $("#rf").requestSubmit();
}
async function pageGov(tab) {
  const tabs = GOV_TABS(); if (!tabs.length) return pageHome();
  if (!tabs.find(t => t[0] === tab)) tab = tabs[0][0];
  return tab === "users" ? pageUsers() : tab === "audit" ? pageAudit() : pageOutbox();
}
async function pageOutbox() {
  const o = await api("outbox"); const CH = {sms: "رسالة نصية", email: "بريد", voice: "اتصال آلي", beacon: "إشارة ضوئية"};
  await shell("governance", "الرسائل المرسلة", `<p class="sub">في النسخة التجريبية القنوات محاكاة: الرسائل تنسجل هنا بدل ما تنرسل فعليًا. في التشغيل الحقيقي تتربط بمزود رسائل وبريد.</p>
  <div class="card scroll"><table><tr><th>الوقت</th><th>القناة</th><th>إلى</th><th>النص</th></tr>${o.map(x => `<tr><td>${dt(x.ts)}</td><td>${CH[x.channel] || esc(x.channel)}</td><td class="mono">${esc(x.recipient)}</td><td>${esc(x.text)}</td></tr>`).join("")}</table></div>`);
}
async function pageAudit() {
  const a = await api("audit");
  await shell("governance", "سجل التدقيق", `<div class="card scroll"><table><tr><th>الوقت</th><th>المستخدم</th><th>العملية</th><th>التفاصيل</th></tr>${a.map(x => `<tr><td>${dt(x.ts)}</td><td class="mono">${esc(x.email || "")}</td><td>${esc(x.action)}</td><td>${esc(x.detail)}</td></tr>`).join("")}</table></div>`);
}
async function pageUsers() {
  const us = await api("users");
  await shell("governance", "المستخدمين", `<div class="card scroll"><table><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>المنشأة</th><th>أُنشئ</th></tr>${us.map(x => `<tr><td>${esc(x.name)}</td><td class="mono">${esc(x.email)}</td><td>${ROLE[x.role]}</td><td>${esc(x.facility_id || "—")}</td><td>${dt(x.created_at)}</td></tr>`).join("")}</table></div>`);
}

/* ------------------------- router ------------------------- */
/* re-render every 6 s while the demo clock runs; skipped while a side panel is open (#modal not hidden) */
function autoRefresh() {
  clearInterval(TIMER);
  TIMER = setInterval(async () => { const d = await api("demo/status").catch(() => ({})); if (d.running && $("#modal").hidden && document.visibilityState === "visible" && !$("#mtour:not([hidden])")) { const y = scrollY; await route(true); scrollTo(0, y); } }, 6000);
}
const GOV_TABS = () => [["users", "المستخدمون والصلاحيات", can.users()], ["audit", "سجل التدقيق", can.audit()], ["comms", "سجل التواصل", can.outbox()]].filter(t => t[2]);
let ROUTING = false;
async function route(refresh) {
  clearInterval(TIMER); clearInterval(ANIM); if (!refresh) closeModal(); CACHE = new Map();
  if (!META) META = await api("meta");
  const h = decodeURIComponent((location.hash || "#home").slice(1));
  if (h === "register") return pageRegister();
  if (!ME) await loadMe();
  if (!ME) return pageLogin();
  try {
    if (h === "login" || h === "home" || !facActive()) return await pageHome();
    if (h === "notifications") { await pageHome(); return showNotifications(); }        // old page → bell panel over the overview
    if (h === "facilities") return await pageFacilities();
    if (h === "facility" || h.startsWith("facility/")) return await pageFacility(null, h.split("/")[1]);
    if (h.startsWith("fac-")) return await pageFacility(parseInt(h.slice(4)), h.split("/")[1]);
    if (h === "cases") return await pageCases();
    if (h.startsWith("case-")) return await pageCase(+h.slice(5));
    if (h.startsWith("incident-")) return await pageIncident(+h.slice(9));
    if (h === "station" || h.startsWith("station/")) return await pageStation(h.split("/")[1] || "monitor");
    if (h === "reports") return await pageReports();
    const gov = {users: "users", audit: "audit", outbox: "comms"}[h] || (h.startsWith("governance") ? (h.split("/")[1] || "") : null);
    if (gov != null) return await pageGov(gov);
    return await pageHome();
  } catch (e) { console.error(e); toast(e.message); }
}
addEventListener("hashchange", () => route());
route();
})();
