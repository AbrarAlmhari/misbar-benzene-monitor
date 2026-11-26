/* مِسبار — الجولة التعريفية (Guided tour)
 *
 * Self-contained, like chat.js: it lives outside #app, reads the user from /api/me and walks through the pages
 * the user's role can open. Each step highlights one part of the screen and says what it is for.
 *
 *  - Starts by itself the first time an account logs in on this browser (localStorage), and again from the
 *    «جولة» button in the top bar.
 *  - Buttons: التالي / السابق / تخطي الجولة. Keys: ← next, → previous, Esc skip.
 *  - A step whose target is missing on this screen (no pending requests, no open cases…) is skipped quietly.
 */
(() => {
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const OPS = ["admin", "etma", "auditor"];
const ROLE = {admin: "مدير النظام", etma: "منسق ETMA", manager: "مدير منشأة", engineer: "مهندس بيئة", auditor: "مدقق"};
const KEY = id => "misbar_tour_v1_" + id;

/* ------------------------------------------------------------ steps per role
 * page   : hash to open first (omit = stay where we are)
 * target : CSS selector; "has" = only an element whose first heading contains it; "text" = whose text contains it
 * all    : highlight every match together (default: the first one)
 * chat   : true = open the assistant panel for this step
 * optional: skip quietly when the target is not on the screen
 */
const ROLE_LINE = {
  admin: "تشوف كل الأقسام، ومنها <b>المستخدمين</b> و<b>سجل التدقيق</b>، وتقدر تشغّل المحاكاة.",
  etma: "تراجع طلبات المنشآت، وتتابع البلاغات وتغلقها، وتجهّز مسودات الإشعارات.",
  auditor: "صلاحيتك <b>قراءة فقط</b>: تشوف المنشآت والبلاغات والتقارير وسجل التدقيق بدون ما تعدّل شي.",
  manager: "تشوف منشأتك بس: تتابع الجهاز، وترد على البلاغات، وتضيف المستخدمين وجهات الاتصال.",
  engineer: "تتابع جهاز منشأتك، وترد على البلاغات، وتسجّل تبديل الكربون.",
};

function common(role, name) {
  return [
    {title: `هلا ${esc(name)} 👋`, body: `هذي جولة سريعة (أقل من دقيقتين) تعرّفك وين كل شي في <b>مِسبار</b> حسب صلاحياتك.<br>بصفتك <b>${ROLE[role]}</b>: ${ROLE_LINE[role]}`},
    {page: "home", target: ".top .who", title: "حسابك", body: "اسمك ودورك" + (OPS.includes(role) ? "." : " ومنشأتك.") + " كل اللي تشوفه في المنصة محدود بصلاحيات هذا الدور. شارة «بيانات محاكاة» تذكير إن قراءات الجهاز في النموذج الأولي تجريبية."},
    {target: ".side a", all: true, title: "القائمة", body: "من هنا تتنقل بين الأقسام. تشوف بس الأقسام اللي يسمح فيها دورك، وبنمر عليها الحين واحد واحد."},
  ];
}

function tail(role) {
  const out = [
    {target: "#bell", title: "التنبيهات 🔔", body: "أي إنذار أو بلاغ أو تغيير في حالة المنشأة يوصلك هنا، والرقم الأحمر = تنبيهات ما قريتها."},
    {target: ".mc-fab", optional: true, title: "مساعد مِسبار (الذكاء الاصطناعي)", body: "مساعد يفهم عربي ويجاوب من بيانات مِسبار نفسها بنفس صلاحياتك: يشرح ليش الحالة كذا، ويجهّز تقارير <b>PDF</b> قابلة للتحميل، ويوضح لك إذا الرقم من قراءات محاكاة أو من بيانات EPA الحقيقية."},
    {chat: true, target: "#mc-panel", optional: true, cardTop: true, title: "كيف تستخدم المساعد", body: "اكتب سؤالك بالعربي أو الإنجليزي، أو اضغط وحدة من <b>الاختصارات</b> تحت (تتغير حسب الصفحة)." +
      (OPS.includes(role) ? " إذا الطلب يخص منشأة ولا حددتها، يعطيك أزرار تختار منها، أو «كل المنشآت في ملف واحد»." : "") +
      (["etma", "admin"].includes(role) ? " يقدر يكتب لك <b>مسودة إشعار تحذيري</b> (مسودة تحتاج اعتمادك، ما تنرسل)." : "") +
      " المساعد يقرأ بس: ما يغيّر أي بيانات."},
    {target: "#tour-btn", title: "تعيد الجولة متى ما بغيت", body: "زر «جولة» يرجّع لك هذي الجولة في أي وقت."},
    {title: "جاهز ✅", body: role === "auditor" ? "هذا كل شي. ابدأ من «نظرة عامة» وافتح أي منشأة أو بلاغ للتفاصيل."
      : OPS.includes(role) ? "اقتراح للتجربة: من «نظرة عامة» اضغط <b>تقديم يوم</b> في المحاكاة، وشوف الإنذار يتحول لبلاغ ويوصل التنبيه، ثم اسأل المساعد «ليش الحالة حمراء؟»."
      : "اقتراح للتجربة: افتح المساعد واضغط «ليش الحالة كذا؟»، أو حمّل تقرير تحليلي أسبوعي PDF."},
  ];
  return out;
}

function stepsFor(me) {
  const role = me.user.role, f = me.facility, name = me.user.name || "";
  if (OPS.includes(role)) {
    return [...common(role, name),
      {page: "home", target: ".main .grid.g4", title: "نظرة عامة", body: "أرقام سريعة لكل المنشآت: المفعّلة، البلاغات المفتوحة، الإنذارات المبكرة، وطلبات الانضمام."},
      ...(role !== "auditor" ? [{page: "home", target: ".main .card", has: "المحاكاة التجريبية", optional: true, title: "تشغيل المحاكاة (للتجربة)",
        body: "الجهاز التجريبي MSB-001 يشتغل بقراءات محاكاة تمر بنفس مسار الجهاز الحقيقي. <b>تشغيل</b> أو <b>تقديم 6 ساعات / يوم</b> يخليك تشوف الإنذارات والبلاغات تنفتح قدامك."}] : []),
      ...(role !== "auditor" ? [{page: "home", target: ".main .card", has: "طلبات الانضمام", optional: true, title: "طلبات الانضمام",
        body: "المنشآت الجديدة تسجّل من صفحة الدخول، وتوصل هنا. تقبلها (تاخذ رقم وتبدأ إجراءات التركيب) أو ترفضها مع السبب."}] : []),
      {page: "home", target: ".main .card", has: "أولويات التفتيش", optional: true, title: "أولويات التفتيش (AI)", body: "الذكاء الاصطناعي يرتّب المنشآت بدرجة خطر من 100 مع السبب، عشان تعرف مين تزور أول."},
      {page: "facilities", target: ".main .card", title: "المنشآت", body: "كل المنشآت وحالة أجهزتها الحين. اضغط أي صف تفتح صفحة المنشأة: لوحة الجهاز، أجهزة المعالجة، وجهات الاتصال."},
      {page: "cases", target: ".main .card", title: "البلاغات", body: "البلاغ ينفتح تلقائيًا لما الحالة تصير حمراء. مساره: <b>فتح ← تأكيد الاستلام (ساعة) ← تسجيل الإجراء (24 ساعة) ← تحقق 24 ساعة ← إغلاق</b>." +
        (role === "auditor" ? " أنت تشوفها وتراجعها بس." : " إغلاق البلاغ يكون من ETMA.")},
      {page: "station", target: ".tbar", title: "محطة الرصد (بيانات حقيقية)", body: "بيانات EPA حقيقية لمحطة هواء. حرّك شريط الوقت لأي ساعة في 2025 وشوف وش توقع الذكاء الاصطناعي."},
      {page: "station", target: ".main .card", has: "توقع الذكاء الاصطناعي", title: "توقع الذكاء الاصطناعي", body: "احتمال ارتفاع البنزين خلال 3 و6 و12 ساعة، وتحتها اللي صار فعلًا للمقارنة. وفي آخر الصفحة كيف اختبرنا دقته."},
      {page: "reports", target: ".main #rf", title: "التقارير", body: "اختر المنشأة والشهر وطلّع التقرير الشهري، وتقدر تطبعه أو تحفظه PDF. تقرير الحادثة تلقاه داخل كل بلاغ."},
      ...(role !== "auditor" ? [{target: '.side a[href="#outbox"]', optional: true, title: "الرسائل المرسلة", body: "كل رسالة نصية أو بريد أو اتصال طوارئ طلع من المنصة. في النسخة التجريبية القنوات محاكاة وتنسجل هنا."}] : []),
      ...(role !== "etma" ? [{target: '.side a[href="#audit"], .side a[href="#users"]', all: true, optional: true, title: role === "admin" ? "سجل التدقيق والمستخدمين" : "سجل التدقيق",
        body: "كل عملية في المنصة (دخول، قبول منشأة، إغلاق بلاغ، تحميل تقرير…) تنسجل مع اسم اللي سواها." + (role === "admin" ? " و«المستخدمين» فيها كل الحسابات وأدوارها." : "")}] : []),
      ...tail(role)];
  }
  if (!f || f.status !== "active") {
    return [...common(role, name).slice(0, 2),
      {page: "home", target: ".main .card", title: "حالة طلبك", body: "منشأتك قيد المراجعة عند ETMA. هنا تشوف حالة الطلب والخطوات الجاية: المراجعة، مسح الموقع، التركيب والمعايرة، ثم أسبوع الأساس."},
      {target: ".side a", all: true, title: "بعد القبول", body: "لما ينقبل الطلب يصير لمنشأتك رقم، وتفتح لك لوحة المنشأة والبلاغات والتقارير ومساعد مِسبار."},
      {target: "#tour-btn", title: "تعيد الجولة متى ما بغيت", body: "بعد قبول المنشأة اضغط «جولة» تشوف الأقسام الجديدة."},
      {title: "جاهز ✅", body: "هذا كل شي حاليًا. بيوصلك تنبيه أول ما تتغير حالة الطلب."}];
  }
  const maint = "زر <b>بدء تبديل الكربون</b> يوقف التنبيهات وقت الصيانة، و«إنهاء» يبدأ مراقبة 24 ساعة يتأكد إن كل شي رجع طبيعي.";
  return [...common(role, name),
    {page: "home", target: ".main > .card", text: "ما فيه أجهزة مِسبار مركبة", optional: true, title: "جهاز مِسبار ما تركّب بعد",
      body: "منشأتك مقبولة، بس جهاز مِسبار ما تركّب فيها بعد. بعد التركيب تطلع هنا حالة الجهاز بالألوان، ورسم البنزين قبل الجهاز وبعده، وتحليل الذكاء الاصطناعي."},
    {page: "home", target: ".main .verdict", optional: true, title: "حالة الجهاز الحين", body: "الحكم بالألوان: <b>أخضر</b> سليم، <b>أصفر</b> إنذار مبكر، <b>أحمر</b> بلاغ، <b>بنفسجي</b> طوارئ، مع السبب بكلام واضح. " + maint},
    {page: "home", target: ".main .fig", optional: true, title: "البنزين قبل الجهاز وبعده", body: "الخط الأخضر = قبل جهاز المعالجة، والبرتقالي = بعده. إذا البرتقالي قرّب من الأخضر أو تعدّاه، الجهاز ما عاد يشيل البنزين."},
    {page: "home", target: ".main .card", has: "الذكاء الاصطناعي", optional: true, title: "الذكاء الاصطناعي على جهازك", body: "نسبة اختراق الكربون، وتقدير Yoon–Nelson لكم ساعة باقية قبل التبديل، والحالات غير الطبيعية. زر <b>السبب والتوصيات</b> يشرح وش تسوي، و<b>ماذا لو؟</b> يحسب سيناريو."},
    {page: "home", target: ".main .card", has: "خطوات التحليل", optional: true, title: "كيف طلع الحكم", body: "نفس الخطوات اللي يمشي عليها المحرك كل ساعة: جودة القراءة، هل الجهاز أضاف بنزين، نسبة الإزالة، حد التصريح، والتكرار."},
    {page: "cases", target: ".main .card", title: "البلاغات", body: "لما تصير الحالة حمراء ينفتح بلاغ تلقائيًا. المطلوب منكم: <b>تأكيد الاستلام خلال ساعة</b> و<b>تسجيل الإجراء خلال 24 ساعة</b>، وبعدها مِسبار يتحقق 24 ساعة وETMA تغلق."},
    {page: "facility", target: ".main .card", has: "بيانات المنشأة", title: "بيانات المنشأة", body: role === "manager"
      ? "بيانات المنشأة، وتحتها أجهزة المعالجة وجهات الاتصال والمستخدمين. تقدر تعدّل البيانات وتضيف <b>مستخدمين</b> و<b>جهات اتصال</b> للتنبيهات، والمناوب يوصله اتصال الطوارئ."
      : "بيانات المنشأة، وتحتها أجهزة المعالجة وجهات الاتصال اللي توصلها التنبيهات. الإضافة والتعديل من صلاحية مدير المنشأة."},
    {page: "station", target: ".main .card", has: "توقع الذكاء الاصطناعي", title: "محطة الرصد (بيانات حقيقية)", body: "بيانات EPA حقيقية لمحطة هواء، وتوقع الذكاء الاصطناعي لارتفاع البنزين خلال 3 و6 و12 ساعة. شريط الوقت فوق يوديك لأي ساعة في 2025."},
    {page: "reports", target: ".main #rf", title: "التقارير", body: "التقرير الشهري لمنشأتك، تطبعه أو تحفظه PDF. تقرير الحادثة تلقاه داخل كل بلاغ."},
    ...tail(role)];
}

/* ------------------------------------------------------------ overlay */
const ui = document.createElement("div");
ui.id = "mtour"; ui.className = "noprint"; ui.hidden = true;
ui.innerHTML = `<div class="mt-block"></div><div class="mt-hole"></div>
<div class="mt-card" role="dialog" aria-modal="true" aria-labelledby="mt-title" aria-describedby="mt-body">
  <div class="mt-top"><span class="mt-count" id="mt-count"></span><button type="button" class="mt-skip" id="mt-skip">تخطي الجولة</button></div>
  <h3 id="mt-title"></h3><div id="mt-body" class="mt-body"></div>
  <div class="mt-dots" id="mt-dots" aria-hidden="true"></div>
  <div class="mt-nav"><button type="button" class="mt-btn sec" id="mt-prev">السابق</button><button type="button" class="mt-btn" id="mt-next">التالي</button></div>
</div>`;
document.body.appendChild(ui);
const hole = ui.querySelector(".mt-hole"), card = ui.querySelector(".mt-card");

let ME = null, STEPS = [], I = 0, EL = null, CUR = null, RAF = 0, START_HASH = null, OPENED_CHAT = false, BUSY = false, DIR = 1;

function find(st) {
  if (!st.target) return null;
  let els = [...document.querySelectorAll(st.target)].filter(e => e.getClientRects().length);
  if (st.has) els = els.filter(e => { const h = e.querySelector("h1,h2,h3"); return h && h.textContent.includes(st.has); });
  if (st.text) els = els.filter(e => e.textContent.includes(st.text));
  if (!st.all) els = els.slice(0, 1);
  return els.length ? els : null;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const onPage = p => { const a = $(".side a.on"); return !!a && a.getAttribute("href") === "#" + p && !$("#app .boot"); };
async function waitPage(p, ms = 8000) { const t0 = Date.now(); while (!onPage(p) && Date.now() - t0 < ms) await sleep(100); }
async function waitFor(st, ms = 2500) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const e = find(st); if (e) return e; await sleep(120); }
  return null;
}
function chatOpen() { const p = $("#mc-panel"); return p && !p.hidden; }
function setChat(open) { const fab = $("#mc-fab"); if (fab && chatOpen() !== open && !$("#mchat").hidden) fab.click(); }

function rectOf(els) {
  const rs = els.map(e => e.getBoundingClientRect());
  const l = Math.min(...rs.map(r => r.left)), t = Math.min(...rs.map(r => r.top));
  return {left: l, top: t, width: Math.max(...rs.map(r => r.right)) - l, height: Math.max(...rs.map(r => r.bottom)) - t};
}

function place() {
  const vw = innerWidth, vh = innerHeight, pad = 8, gap = 14;
  if (EL && EL.some(e => !e.isConnected)) EL = CUR ? find(CUR) : null;   // the app re-rendered (demo refresh)
  const cw = card.offsetWidth, ch = card.offsetHeight;
  if (!EL) {
    hole.style.cssText = `left:${vw / 2}px;top:${vh / 2}px;width:0;height:0`;
    card.style.cssText = `left:${(vw - cw) / 2}px;top:${Math.max(12, (vh - ch) / 2)}px`;
    card.classList.add("center");
    return;
  }
  card.classList.remove("center");
  const r = rectOf(EL);
  const h = {left: Math.max(4, r.left - pad), top: Math.max(4, r.top - pad)};
  h.width = Math.min(vw - 8, r.left + r.width + pad) - h.left; h.height = Math.min(vh - 8, r.top + r.height + pad) - h.top;
  hole.style.cssText = `left:${h.left}px;top:${h.top}px;width:${h.width}px;height:${h.height}px`;
  if (vw < 560) { card.style.cssText = `left:8px;right:8px;width:auto;${CUR && CUR.cardTop || h.top + h.height / 2 > vh / 2 ? "top:12px" : "bottom:12px"}`; return; }
  const clampX = x => Math.max(12, Math.min(vw - cw - 12, x)), clampY = y => Math.max(12, Math.min(vh - ch - 12, y));
  const cx = clampX(h.left + h.width / 2 - cw / 2);
  let pos;
  if (h.top + h.height + gap + ch < vh - 8) pos = [cx, h.top + h.height + gap];                 // below
  else if (h.top - gap - ch > 8) pos = [cx, h.top - gap - ch];                                  // above
  else if (h.left - gap - cw > 8) pos = [h.left - gap - cw, clampY(h.top + h.height / 2 - ch / 2)];  // left of it
  else if (h.left + h.width + gap + cw < vw - 8) pos = [h.left + h.width + gap, clampY(h.top + h.height / 2 - ch / 2)];
  else pos = [cx, vh - ch - 12];                                                                  // over it, at the bottom
  card.style.cssText = `left:${pos[0]}px;top:${pos[1]}px`;
}
function loop() { place(); RAF = requestAnimationFrame(loop); }

async function show(i) {
  if (BUSY) return;
  BUSY = true;
  try {
    while (i >= 0 && i < STEPS.length) {
      const st = STEPS[i];
      if (st.page && (location.hash || "#home") !== "#" + st.page) {          // open the page first
        I = i; CUR = null; EL = null; render(st, true);
        location.hash = st.page;
      }
      if (st.chat) { if (!chatOpen()) { setChat(true); OPENED_CHAT = true; } } else if (OPENED_CHAT && chatOpen()) { setChat(false); OPENED_CHAT = false; }
      let el = null;
      if (st.target) {
        if (st.page) await waitPage(st.page);
        el = await waitFor(st, st.optional ? 600 : 1500);
      }
      if (ui.hidden) return;
      if (st.target && !el && st.optional) {                                // not on this screen: drop it, keep numbering tidy
        STEPS.splice(i, 1);
        if (DIR < 0) i -= 1;
        continue;
      }
      I = i; CUR = st; EL = el;
      if (EL) {
        const r = rectOf(EL);
        if (r.top < 70 || r.top + Math.min(r.height, innerHeight * 0.6) > innerHeight - 20) {
          EL[0].scrollIntoView({block: r.height > innerHeight * 0.7 ? "start" : "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
          await sleep(350);
        }
      }
      render(st, false);
      return;
    }
    if (i >= STEPS.length) finish();
  } finally { BUSY = false; }
}

function render(st, loading) {
  const n = STEPS.length;
  $("#mt-count").textContent = `${I + 1} من ${n}`;
  $("#mt-title").innerHTML = st.title;
  $("#mt-body").innerHTML = loading ? `<span class="mt-load">جاري فتح الصفحة…</span>` : st.body;
  $("#mt-dots").innerHTML = STEPS.map((_, k) => `<i class="${k === I ? "on" : k < I ? "done" : ""}"></i>`).join("");
  $("#mt-prev").disabled = I === 0;
  $("#mt-next").textContent = I === n - 1 ? "إنهاء" : "التالي";
  card.classList.toggle("loading", loading);
  if (!loading) $("#mt-next").focus({preventScroll: true});
}

function start(steps) {
  if (!steps.length) return;
  STEPS = steps; I = 0; DIR = 1; OPENED_CHAT = false;
  START_HASH = location.hash || "#home";
  ui.hidden = false; document.documentElement.classList.add("mt-on");
  cancelAnimationFrame(RAF); loop();
  show(0);
}
function finish() {
  if (ui.hidden) return;
  ui.hidden = true; document.documentElement.classList.remove("mt-on");
  cancelAnimationFrame(RAF); EL = null; CUR = null;
  if (OPENED_CHAT && chatOpen()) setChat(false);
  if (ME) localStorage.setItem(KEY(ME.user.id), new Date().toISOString());
  if ((location.hash || "#home") !== START_HASH) location.hash = START_HASH.slice(1) || "home";
  const b = $("#tour-btn"); if (b) b.focus({preventScroll: true});
}
const next = () => { if (BUSY) return; DIR = 1; I >= STEPS.length - 1 ? finish() : show(I + 1); };
const prev = () => { if (BUSY || I === 0) return; DIR = -1; show(I - 1); };

$("#mt-next").onclick = next;
$("#mt-prev").onclick = prev;
$("#mt-skip").onclick = finish;
ui.querySelector(".mt-block").addEventListener("click", e => e.stopPropagation());
addEventListener("keydown", e => {
  if (ui.hidden) return;
  if (e.key === "Escape") { e.preventDefault(); finish(); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); next(); }        // RTL: left = forward
  else if (e.key === "ArrowRight") { e.preventDefault(); prev(); }
  else if (e.key === "Tab") {                                             // keep focus inside the tour card
    const f = [...card.querySelectorAll("button:not([disabled])")]; const k = f.indexOf(document.activeElement);
    e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }
}, true);
addEventListener("resize", place);

/* ------------------------------------------------------------ top-bar button + first-login start */
async function me() { try { const r = await fetch("/api/me", {credentials: "same-origin"}); return r.ok ? await r.json() : null; } catch { return null; } }
async function begin() { ME = await me(); if (ME) start(stepsFor(ME)); }

let hadTop = false;
new MutationObserver(async () => {
  const top = $("#app .top");
  if (!top) { hadTop = false; return; }
  if (!$("#tour-btn")) {
    const b = document.createElement("button");
    b.className = "iconbtn"; b.id = "tour-btn"; b.type = "button"; b.title = "جولة تعريفية بأقسام المنصة";
    b.innerHTML = `<span aria-hidden="true">؟</span> جولة`;
    b.onclick = begin;
    top.insertBefore(b, $("#pw") || null);
  }
  if (hadTop) return;
  hadTop = true;                                  // a fresh login (or first load): auto-start once per account
  ME = await me();
  if (ME && ui.hidden && !localStorage.getItem(KEY(ME.user.id))) setTimeout(() => { if (ui.hidden && $("#app .top")) start(stepsFor(ME)); }, 700);
}).observe($("#app"), {childList: true, subtree: true});
})();
