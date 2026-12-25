import type { FloorId, L } from "./types";

/**
 * Names of the parts seen when an exhibit opens: plain engineering terms, no claims about FAST.
 * Keyed by floor and station; the order matches `calls` in tools/blender/ex_<floor>.py.
 * `shift` nudges the dot (metres, x right / y up / z towards the front) without baking the model again.
 */
export type Callout = L & { shift?: [number, number, number] };
export const callouts: Partial<Record<FloorId, Record<string, Callout[]>>> = {
  electrical: {
    rmu: [
      { en: "Vacuum interrupters", ar: "قواطع التفريغ" },
      { en: "Cable terminations", ar: "نهايات الكابلات" },
      { en: "Remote terminal unit", ar: "وحدة التحكم الطرفية" },
    ],
    transformer: [
      { en: "HV bushings", ar: "عوازل الجهد العالي" },
      { en: "Copper windings", ar: "ملفات نحاسية" },
      { en: "Cooling fins", ar: "زعانف التبريد" },
    ],
    lvpanel: [
      { en: "Withdrawable breaker", ar: "قاطع قابل للسحب" },
      { en: "Copper busbars", ar: "قضبان توزيع نحاسية" },
      { en: "Outgoing feeders", ar: "مغذيات الخروج" },
    ],
    cables: [
      { en: "Copper wire screen", ar: "حجاب من أسلاك نحاسية" },
      { en: "Copper conductor", ar: "موصل نحاسي" },
      { en: "Cable drum", ar: "بكرة الكابل" },
    ],
    lighting: [
      { en: "LED floodlights", ar: "كشافات LED" },
      { en: "Way fuses", ar: "مصهرات المخارج", shift: [0, -0.2, 0] },
      { en: "Smart meter", ar: "عداد ذكي", shift: [0, 0.14, 0] },
    ],
  },
  mechanical: {
    pumps: [
      { en: "Impeller", ar: "الدفّاعة" },
      { en: "Electric motor", ar: "محرك كهربائي" },
      { en: "Discharge line", ar: "خط الطرد" },
    ],
    piping: [
      { en: "Isolation valve", ar: "صمام العزل" },
      { en: "Hot-tap machine", ar: "ماكينة الثقب الحي" },
      { en: "Butterfly valve", ar: "صمام فراشة" },
    ],
    hvac: [
      { en: "Filter bank", ar: "مجموعة الفلاتر" },
      { en: "Cooling coil", ar: "ملف التبريد" },
      { en: "Supply fan", ar: "مروحة التزويد" },
    ],
    heater: [
      { en: "Heating elements", ar: "عناصر التسخين" },
      { en: "Pressure vessel", ar: "وعاء الضغط", shift: [0, -0.24, 0] },
      { en: "Control panel", ar: "لوحة التحكم" },
    ],
    compressor: [
      { en: "Twin-screw rotors", ar: "دوّارات لولبية مزدوجة" },
      { en: "Oil separator", ar: "فاصل الزيت" },
      { en: "Air receiver", ar: "خزان الهواء" },
    ],
  },
  fabrication: {
    skid: [
      { en: "Grated walkway", ar: "ممشى شبكي" },
      { en: "Pipe spool", ar: "وصلة أنابيب مصنّعة" },
      { en: "Welded base frame", ar: "إطار قاعدة ملحوم" },
    ],
    tank: [
      { en: "Agitator", ar: "الخلّاط" },
      { en: "Stainless shell", ar: "بدن من الستانلس ستيل" },
      { en: "Drive motor", ar: "محرك الإدارة" },
    ],
    structure: [
      { en: "Bolted connection", ar: "وصلة مثبّتة بالبراغي" },
      { en: "Beam being lifted", ar: "جسر أثناء الرفع" },
      { en: "Steel sections", ar: "مقاطع فولاذية" },
    ],
    panel: [
      { en: "Mounting plate", ar: "لوح التثبيت" },
      { en: "Component rails", ar: "قضبان تثبيت المكونات" },
      { en: "Stainless enclosure", ar: "هيكل من الستانلس ستيل" },
    ],
    kitchen: [
      { en: "Baffle filters", ar: "فلاتر الشحوم" },
      { en: "Sink and worktop", ar: "حوض وسطح عمل" },
      { en: "Under-shelf", ar: "رف سفلي" },
    ],
  },
  civil: {
    earthworks: [
      { en: "Buried pipeline", ar: "خط أنابيب مدفون" },
      { en: "Compacted fill", ar: "ردم مدموك" },
      { en: "Survey level", ar: "جهاز المساحة" },
    ],
    foundation: [
      { en: "Column starter bars", ar: "حديد انتظار العمود" },
      { en: "Reinforcement mesh", ar: "شبكة التسليح" },
      { en: "Anchor bolts", ar: "براغي التثبيت" },
    ],
    precast: [
      { en: "Panel on the crane", ar: "لوح على الرافعة" },
      { en: "Erected fence bay", ar: "جزء مركّب من السور" },
      { en: "Stacked panels", ar: "ألواح مرصوصة" },
    ],
    road: [
      { en: "Asphalt wearing course", ar: "طبقة الأسفلت السطحية" },
      { en: "Aggregate base", ar: "طبقة الأساس الركامية" },
      { en: "Tandem roller", ar: "مدحلة مزدوجة" },
    ],
    shade: [
      { en: "Tensioned membrane", ar: "غشاء مشدود" },
      { en: "Cantilever column", ar: "عمود كابولي" },
      { en: "Covered bay", ar: "موقف مظلل" },
    ],
  },
  fire: {
    pumps: [
      { en: "Electric fire pump", ar: "مضخة حريق كهربائية" },
      { en: "Diesel standby pump", ar: "مضخة ديزل احتياطية" },
      { en: "Discharge header", ar: "مجمّع الطرد" },
    ],
    riser: [
      { en: "Valve clapper", ar: "لسان الصمام" },
      { en: "Isolation valve", ar: "صمام العزل" },
      { en: "Water motor gong", ar: "جرس الإنذار المائي" },
    ],
    sprinklers: [
      { en: "Sprinkler head", ar: "رأس الرشاش" },
      { en: "Branch pipe", ar: "أنبوب فرعي", shift: [0.4, 0, 0.3] },
      { en: "Protected storage", ar: "مخزن محمي" },
    ],
    alarm: [
      { en: "Loop cards", ar: "بطاقات الحلقات" },
      { en: "Smoke detectors", ar: "كواشف الدخان" },
      { en: "Manual call point", ar: "نقطة نداء يدوية" },
    ],
    hydrant: [
      { en: "Fire hydrant", ar: "صنبور حريق" },
      { en: "Hose reel", ar: "بكرة الخرطوم" },
      { en: "Fire extinguishers", ar: "طفايات حريق", shift: [1.42, -1.72, -1.1] },
    ],
  },
  ict: {
    servers: [
      { en: "Rack server", ar: "خادم مثبّت في الخزانة" },
      { en: "Fibre trunking", ar: "مجرى الألياف" },
      { en: "Server racks", ar: "خزائن الخوادم" },
    ],
    cctv: [
      { en: "Camera optics", ar: "بصريات الكاميرا" },
      { en: "PTZ dome", ar: "قبة متحركة" },
      { en: "Video wall", ar: "جدار الشاشات" },
    ],
    access: [
      { en: "Gate drive", ar: "محرك البوابة" },
      { en: "Glass flaps", ar: "مصاريع زجاجية" },
      { en: "Face and card reader", ar: "قارئ الوجه والبطاقة" },
    ],
    network: [
      { en: "Network switch", ar: "محوّل الشبكة" },
      { en: "Wireless access point", ar: "نقطة وصول لاسلكية" },
      { en: "Patch panels", ar: "لوحات التوصيل" },
    ],
    software: [
      { en: "Interface, logic, data", ar: "الواجهة والمنطق والبيانات" },
      { en: "Development desk", ar: "محطة التطوير" },
      { en: "Workstation", ar: "محطة عمل" },
    ],
  },
  digital: {
    line: [
      { en: "Robot arm", ar: "ذراع آلية" },
      { en: "Vacuum gripper", ar: "قابض تفريغي" },
      { en: "Infeed conveyor", ar: "ناقل التغذية" },
    ],
    vision: [
      { en: "Industrial camera", ar: "كاميرا صناعية" },
      { en: "Ring light", ar: "إضاءة حلقية" },
      { en: "Live inspection result", ar: "نتيجة الفحص المباشرة" },
    ],
    control: [
      { en: "PLC and I/O modules", ar: "وحدات PLC والمداخل والمخارج" },
      { en: "SCADA stations", ar: "محطات SCADA" },
      { en: "Production dashboard", ar: "لوحة مؤشرات الإنتاج" },
    ],
    twin: [
      { en: "Real pipe rack", ar: "حامل الأنابيب الفعلي", shift: [0.8, 0, 0] },
      { en: "Its digital twin", ar: "توأمه الرقمي" },
      { en: "Laser scanner", ar: "ماسح ليزري" },
    ],
    erp: [
      { en: "Maintenance", ar: "الصيانة" },
      { en: "Supply chain", ar: "سلسلة الإمداد" },
      { en: "Finance", ar: "المالية" },
    ],
  },
};
