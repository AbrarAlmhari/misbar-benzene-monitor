"""Builds src/data/steps_a.json and steps_b.json from the original steps.json.

    python scripts/make_scenarios.py

Shared steps (carbon, roll-up, P0, P1, dashboard) keep the original wording; the new and changed steps
are written here so both scenarios stay easy to edit in one place.
"""
import copy
import json
import os

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data")
orig = json.load(open(os.path.join(HERE, "steps.json"), encoding="utf-8"))
by = {s["id"]: s for s in orig["steps"]}


def st(id, chapter, ten, tar, cen, car, focus="", readings=None, base=None):
    s = copy.deepcopy(by[base]) if base else {"visuals": [], "focus": focus}
    s.update(id=id, chapter=chapter, title_en=ten, title_ar=tar, caption_en=cen, caption_ar=car)
    if focus:
        s["focus"] = focus
    if readings is not None:
        if readings:
            s["show_readings"] = readings
        else:
            s.pop("show_readings", None)
    if id == "sensor_overview":
        s.pop("hotspots", None)
    return s


def keep(id, **kw):
    s = copy.deepcopy(by[id])
    s.update(kw)
    return s


SITE_AR = "المدينة الصناعية الثانية بالدمام (مدن) — المنطقة الشرقية"
SITE_EN = "Second Industrial City, Dammam (MODON) — Eastern Province"

factory = st(
    "factory", "Factory", "Paint plant", "مصنع الدهانات",
    "Toluene is the main solvent blended into paint. Extraction hoods pull its vapour from the mixing vessels into the exhaust duct.",
    "التولوين مذيب أساسي يُمزج في الدهانات، وتسحب أغطية الشفط أبخرته من الخلاطات إلى أنبوب العادم.",
    "plant interior: mixing vessels, hoods, ducts merging to the main exhaust", base="factory")

sensor = st(
    "sensor_overview", "Sensor", "The KAUST laser BTEX sensor", "حساس BTEX الليزري من كاوست",
    "The laser sensor, based on KAUST and Saudi Aramco research (Mhanna et al., 2024), reports benzene and toluene separately for every sample. Illustrative model.",
    "حساس الليزر المبني على بحث كاوست وأرامكو السعودية (Mhanna وزملاؤه، 2024) يقيس البنزين والتولوين كلًّا على حدة في كل عينة. نموذج توضيحي.",
    base="sensor_overview")
gateway = st(
    "gateway", "Data", "From the sensor to the laptop", "من الحساس إلى الحاسوب",
    "Each reading is stamped with its time and sampling point and passes through the gateway to the MISBAR laptop in the same room — and on, encrypted, to the MISBAR server.",
    "كل قراءة تُختم بالوقت ونقطة السحب، وتمر عبر البوابة إلى حاسوب مِسبار في الغرفة نفسها، ثم تُرسل مشفّرة إلى خادم مِسبار.",
    base="gateway")
laptop = st(
    "laptop", "MISBAR", "MISBAR on the laptop", "مِسبار على الحاسوب",
    "The MISBAR prototype receives every cycle and checks it in four steps: quality, comparison, interpretation and persistence.",
    "النموذج الأولي لمِسبار يستلم كل دورة ويفحصها بأربع خطوات: الجودة، والمقارنة، والتفسير، والتكرار.",
    base="laptop")

# ------------------------------------------------------------------ scenario A: the people
A = [
    st("intro", "Start", "MISBAR — what leaves the stack reaches people", "مِسبار — ما يخرج من المدخنة يصل إلى الناس",
       "A guided simulation. No physical device is connected; the plant, the people and every machine are illustrative models.",
       "جولة محاكاة موجَّهة. لا يوجد جهاز فعلي متصل، والمصنع والأشخاص وكل الأجهزة نماذج توضيحية.", base="intro"),
    st("overview", "Site", "The site", "الموقع",
       f"{SITE_EN}: a fenced paint plant, its air-treatment line and stack, and homes downwind of the prevailing north-westerly wind.",
       f"{SITE_AR}: مصنع دهانات داخل سور، وخط معالجة الهواء والمدخنة، وبيوت في اتجاه الرياح الشمالية الغربية السائدة.", base="overview"),
    factory,
    keep("carbon"), keep("rollup"), keep("p0"), keep("p1"),
    st("stack_release", "Stack", "Into the stack — and out into the air", "إلى المدخنة… ثم إلى الهواء",
       "After the filter, the fan pushes the air up the 25 m stack and out. On paper it is “treated air”, but now it carries more benzene than went into the filter.",
       "بعد الفلتر تدفع المروحة الهواء إلى المدخنة بارتفاع 25 مترًا فيخرج إلى الجو. على الورق هو «هواء معالج»، لكنه الآن يحمل بنزينًا أكثر مما دخل الفلتر.",
       "stack top, plume leaving with red benzene particles", readings=["carbon_P0", "carbon_P1"]),
    st("yard_workers", "People", "The yard crew breathes it", "عمّال الساحة يتنفسونه",
       "The wind brings the plume down onto the loading yard. The crew smell nothing — benzene gives no warning at these levels — and breathe it every shift. High levels cause headaches and dizziness; repeated exposure raises the risk of leukaemia.",
       "مع الرياح يهبط عمود المدخنة على ساحة التحميل. العمّال لا يشمّون شيئًا — البنزين لا رائحة تنبّه منه عند هذه التراكيز — ويتنفسونه كل وردية. التراكيز العالية تسبب الصداع والدوار، والتعرض المتكرر يرفع خطر سرطان الدم.",
       "workers in the fenced yard, plume descending on them, coughing and dizziness"),
    st("village", "People", "The wind carries it home", "الرياح تحمله إلى البيوت",
       "The north-westerly wind carries the rest of the plume to the homes nearby. Residents, children too, breathe the same air — and nobody knows the filter is now releasing benzene.",
       "الرياح الشمالية الغربية تحمل ما تبقى من العمود إلى البيوت القريبة. السكان، ومعهم الأطفال، يتنفسون الهواء نفسه — ولا أحد يعرف أن الفلتر صار يُطلق البنزين.",
       "plume over the homes downwind, residents outside affected"),
    st("sampling", "Sensor", "The samples go to the KAUST sensor", "العينات تذهب إلى حساس كاوست",
       "Inside the fence, the P0 and P1 lines carry air samples non-stop to the analyser room. A selector valve sends each line in turn to the sensor — one cycle about every 5 minutes.",
       "داخل السور، يحمل خطّا P0 وP1 عينات الهواء دون توقف إلى غرفة المحلل، ويرسل صمام الاختيار كل خط بدوره إلى الحساس — دورة كل 5 دقائق تقريبًا.",
       base="sampling"),
    sensor, gateway, laptop, keep("dashboard"),
]

# ------------------------------------------------------------------ scenario B: the permit
B = [
    st("intro", "Start", "MISBAR — what the stack test does not see", "مِسبار — ما لا يراه اختبار المدخنة",
       "A guided simulation. No physical device is connected; the plant, the permit values and every machine are illustrative.",
       "جولة محاكاة موجَّهة. لا يوجد جهاز فعلي متصل، والمصنع وقيم التصريح وكل الأجهزة توضيحية.", base="intro"),
    st("overview", "Site", "The site", "الموقع",
       f"{SITE_EN}: a fenced paint plant with an activated-carbon filter, a fan and a 25 m stack, and homes downwind.",
       f"{SITE_AR}: مصنع دهانات داخل سور، فيه فلتر كربون نشط ومروحة ومدخنة بارتفاع 25 مترًا، وبيوت في اتجاه الرياح.", base="overview"),
    st("permit", "Permit", "The environmental permit", "التصريح البيئي",
       "The plant operates under an environmental permit from the National Center for Environmental Compliance (NCEC). It caps volatile organic compounds (VOC) at the stack, and compliance is shown by periodic stack tests.",
       "يعمل المصنع بتصريح بيئي من المركز الوطني للرقابة على الالتزام البيئي، يحدد سقفًا للمركبات العضوية المتطايرة (VOC) في المدخنة، ويُثبت الالتزام باختبارات دورية للمدخنة.",
       "permit board at the plant gate"),
    factory,
    st("line_b", "Treatment", "The treatment line", "خط المعالجة",
       "Extraction hoods → activated-carbon filter → fan → stack. This is the line the permit covers.",
       "أغطية الشفط ← فلتر الكربون النشط ← المروحة ← المدخنة. هذا هو الخط الذي يغطيه التصريح.",
       "wide view of hoods, duct, carbon filter, fan and stack, labelled"),
    keep("carbon"), keep("rollup"),
    st("stack_test", "Compliance", "The stack test: one snapshot", "اختبار المدخنة: لقطة واحدة",
       "An accredited lab measures total VOC at the stack for about an hour. The carbon is still fairly fresh that day: 11 mg/m³, under the limit. “Pass” — until the next test.",
       "يأتي مختبر معتمد ويقيس مجموع VOC في المدخنة لساعة تقريبًا. الكربون يومها ما زال جديدًا نسبيًا: ⁦11 mg/m³⁩، أقل من الحد. «ناجح» — حتى الاختبار القادم.",
       "lab technician on the stack platform with a probe, lab van below"),
    keep("p0"), keep("p1"),
    st("sampling", "Sensor", "Every 5 minutes, not once", "كل 5 دقائق، لا مرة واحدة",
       "MISBAR samples before (P0) and after (P1) the filter around the clock. The selector valve sends each line in turn to the sensor — one cycle about every 5 minutes.",
       "مِسبار يسحب عينات قبل الفلتر (P0) وبعده (P1) على مدار الساعة، وصمام الاختيار يرسل كل خط بدوره إلى الحساس — دورة كل 5 دقائق تقريبًا.",
       base="sampling"),
    sensor, gateway, laptop, keep("dashboard"),
    st("compare", "Compliance", "One snapshot vs every 5 minutes", "لقطة واحدة مقابل كل 5 دقائق",
       "The lab test passed on its day. Six weeks later the carbon began releasing benzene — with no test scheduled for months. MISBAR caught it within 15 minutes (3 cycles).",
       "اختبار المختبر نجح في يومه. بعد ستة أسابيع بدأ الكربون يُطلق البنزين — ولا اختبار قبل أشهر. مِسبار كشف ذلك خلال 15 دقيقة (3 دورات).",
       "timeline: lab test dot vs MISBAR 5-minute readings"),
]

for name, steps, tag in (("steps_a.json", A, "a"), ("steps_b.json", B, "b")):
    for i, s in enumerate(steps):
        s["n"] = i
    meta = dict(orig["meta"], scenario=tag, site_en=SITE_EN, site_ar=SITE_AR,
                title_en=steps[0]["title_en"], title_ar=steps[0]["title_ar"])
    meta["note"] = meta.get("note", "") + " Site, plant and permit values are illustrative."
    out = {"meta": meta, "lod_ppb": orig["lod_ppb"], "readings": orig["readings"], "steps": steps}
    with open(os.path.join(HERE, name), "w", encoding="utf-8", newline="\n") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(name, len(steps), [s["id"] for s in steps])
