import type { L } from "./types";

/**
 * What the guide says, and where. One file for the browser voice and for any recorded read.
 *
 * Direction: a young engineer showing a visitor round the building he works in. Warm, unhurried, a little
 * dry humour, never a sales pitch. One idea per line. He says welcome once, at reception, and never
 * reads the card aloud: the card has the facts, he has the point.
 *
 * Every company fact here is also on the cards, from the Company Profile 2026 and fast-arabia.com. The rest is
 * ordinary engineering.
 *
 *   place            said once, at a threshold: reception, a floor as its doors open, the goodbye
 *   lift0..3         when the floor selector appears, a different one each time
 *   floor.station    said at a stop, only on the hands-free tour
 */
export const SCRIPT: Record<string, L> = {
  reception: {
    en: "Welcome to FAST. I'll be showing you around today. Eight floors, one rooftop, and no hurry at all. The lifts are just over there.",
    ar: "أهلاً بك في فاست. سأرافقك في جولتك اليوم: ثمانية طوابق وسطح واحد، ولا داعي للعجلة. المصاعد من هنا.",
  },
  lift0: { en: "Pick any floor you like. I'll hold the door.", ar: "اختر أي طابق تحب، وسأمسك لك الباب." },
  lift1: { en: "So, where to next?", ar: "إلى أين الآن؟" },
  lift2: { en: "Up or down? Your choice.", ar: "صعوداً أم نزولاً؟ القرار لك." },
  lift3: { en: "Choose a floor, and I'll meet you there.", ar: "اختر طابقاً وسألقاك هناك." },
  auto: { en: "Let's go up. I'll take you through it floor by floor.", ar: "هيا نصعد. سآخذك في الجولة طابقاً بعد طابق." },

  about: { en: "First, a little about us. Who we are, what we're certified for, and who we work with.", ar: "نبدأ بالتعريف بنا: من نحن، وما اعتماداتنا، ومع من نعمل." },
  electrical: { en: "This is the electrical floor. Walk round with me, and I'll open a few of these so you can see inside.", ar: "هذا طابق الكهرباء. تجوّل معي وسأفتح لك بعض هذه المعدات لترى ما بداخلها." },
  mechanical: { en: "Mechanical. If it pumps, heats, cools or compresses, you'll find it up here.", ar: "طابق الميكانيكا. كل ما يضخ أو يسخّن أو يبرّد أو يضغط الهواء تجده هنا." },
  fabrication: { en: "Fabrication. It comes in as plate and pipe, and it leaves as something you can bolt down.", ar: "طابق التصنيع. يدخل الفولاذ ألواحاً وأنابيب، ويخرج منتجاً جاهزاً للتركيب." },
  civil: { en: "Civil works. Mind the trench. Everything else a plant does depends on getting this part right.", ar: "الأعمال المدنية. انتبه للخندق. كل ما في المنشأة يعتمد على إتقان هذا الجزء." },
  fire: { en: "Fire protection. With luck, none of this ever has to run. Our job is making sure it would.", ar: "الحماية من الحريق. نتمنى ألا يعمل أي من هذا يوماً، ومهمتنا أن نضمن أنه سيعمل." },
  ict: { en: "Industrial ICT. The quiet side of a plant: the cameras, the networks, and the rooms nobody visits.", ar: "تقنية المعلومات والاتصالات الصناعية. الجانب الهادئ من المنشأة: الكاميرات والشبكات والغرف التي لا يزورها أحد." },
  digital: { en: "I'll admit, this one is my favourite. It's the same factory, only now it can tell you how it's doing.", ar: "أعترف أن هذا طابقي المفضّل. المصنع نفسه، لكنه الآن يخبرك بحاله." },
  roof: { en: "Here we are, right at the top. I'll take this cooling tower apart for you, one layer at a time.", ar: "وصلنا إلى الأعلى. سأفكك لك برج التبريد هذا طبقةً بعد طبقة." },
  farewell: {
    en: "And that's the whole building, from the street to the rooftop. Thank you for walking it with me. When you have a project in mind, you know where to find us.",
    ar: "وهذا هو المبنى كاملاً، من الشارع إلى السطح. شكراً لمرافقتك لي. وحين يكون لديك مشروع، فأنت تعرف أين تجدنا.",
  },

  "about.story": { en: "FAST started in 2017, and home is Dammam. That's our head office, there in the model.", ar: "بدأت فاست عام 2017 ومقرّها الدمام. وهذا المجسّم هو مكتبنا الرئيسي." },
  "about.credentials": { en: "The certificates: quality, environment, and health and safety. These are the first thing most clients ask for.", ar: "الشهادات: الجودة والبيئة والصحة والسلامة. وهي أول ما يسأل عنه معظم العملاء." },
  "about.registrations": { en: "These are the organisations we're registered with as a supplier. You'll recognise a few names.", ar: "هذه الجهات التي نحن مسجّلون لديها كمورّد. ستعرف بعض الأسماء." },
  "about.partners": { en: "And our technology partners. They bring the specialist kit, and we put it to work here.", ar: "وهؤلاء شركاؤنا التقنيون. يأتون بالتقنيات المتخصصة ونحن نشغّلها هنا." },
  "about.sectors": { en: "Oil and gas, power, manufacturing, marine and more. If it has to keep running, it's our kind of work.", ar: "النفط والغاز والطاقة والتصنيع والقطاع البحري وغيرها. كل ما يجب أن يستمر في العمل هو مجالنا." },

  "electrical.rmu": { en: "Medium voltage arrives here. Those red cylinders are the vacuum interrupters. They put the arc out before you would even see it.", ar: "هنا يصل الجهد المتوسط. تلك الأسطوانات الحمراء قواطع تفريغ تطفئ القوس الكهربائي قبل أن تلمحه." },
  "electrical.transformer": { en: "Lift the lid on a transformer, and it's mostly copper. We set it, align it, and test it before anything goes live.", ar: "ارفع غطاء المحوّل وستجد أن معظمه نحاس. نركّبه ونضبطه ونختبره قبل تشغيل أي شيء." },
  "electrical.lvpanel": { en: "From here the power is shared out. One breaker for each load, and you can draw it out to service it.", ar: "من هنا تتوزع الطاقة. قاطع لكل حمل، ويمكن سحبه للصيانة." },
  "electrical.cables": { en: "Peel back a power cable, and you can see why joints need care. Every layer has a job to do.", ar: "انزع طبقات الكابل وستفهم لماذا تحتاج الوصلات إلى عناية. لكل طبقة وظيفة." },
  "electrical.lighting": { en: "Lighting, feeder pillars and smart meters. Small boxes, but they're the part everyone walks past.", ar: "الإنارة وأعمدة التغذية والعدادات الذكية. صناديق صغيرة، لكنها الجزء الذي يمر به الجميع." },

  "mechanical.pumps": { en: "A process pump, with its casing open. Get the alignment right, and you'll hardly hear it run.", ar: "مضخة عمليات مفتوحة الغلاف. إن ضُبطت محاذاتها فلن تكاد تسمعها." },
  "mechanical.piping": { en: "This is a hot tap. We add a branch while the line stays in service. It's every bit as careful a job as it sounds.", ar: "هذا هو الثقب الحي. نضيف فرعاً جديداً والخط لا يزال في الخدمة، وهو عمل دقيق كما يبدو." },
  "mechanical.hvac": { en: "Follow the air: filters first, then the cooling coil, then the fan that sends it out.", ar: "تتبّع الهواء: الفلاتر أولاً، ثم ملف التبريد، ثم المروحة التي تدفعه إلى الخارج." },
  "mechanical.heater": { en: "An industrial heater. The elements slide out as one bundle, so servicing it doesn't mean taking the line apart.", ar: "سخّان صناعي. تخرج عناصر التسخين كحزمة واحدة، فلا تحتاج صيانته إلى تفكيك الخط." },
  "mechanical.compressor": { en: "Two screws, turning into each other. That's where the compressed air comes from.", ar: "لولبان يدوران أحدهما داخل الآخر. من هنا يأتي الهواء المضغوط." },

  "fabrication.skid": { en: "Pump, pipework and frame, built as one piece in the yard. That leaves far less to do on site.", ar: "المضخة والأنابيب والإطار تُبنى قطعة واحدة في الورشة، فيقل العمل في الموقع كثيراً." },
  "fabrication.tank": { en: "A mixing tank in stainless steel. The finish you can't see, on the inside, matters just as much.", ar: "خزان خلط من الستانلس ستيل. التشطيب الداخلي الذي لا تراه لا يقل أهمية." },
  "fabrication.structure": { en: "Columns and beams, prepared at the yard, then lifted and bolted together on site.", ar: "أعمدة وجسور تُجهّز في الورشة، ثم تُرفع وتُربط بالبراغي في الموقع." },
  "fabrication.panel": { en: "Stainless enclosures, made for life outdoors. That sloped hood keeps the rain where it belongs.", ar: "هياكل من الستانلس ستيل صُنعت للعمل في الخارج. والغطاء المائل يبعد المطر عنها." },
  "fabrication.kitchen": { en: "And yes, kitchens too. Same steel, slightly different customers.", ar: "ونعم، المطابخ أيضاً. الفولاذ نفسه، لكن العملاء مختلفون قليلاً." },

  "civil.earthworks": { en: "It starts with a trench. Shore it, bed the pipe, backfill in layers, and check the level every time.", ar: "البداية خندق. ندعّم جوانبه ونفرش تحت الأنبوب ونردم على طبقات، ونفحص المنسوب في كل مرة." },
  "civil.foundation": { en: "Steel first, then formwork, then concrete. Once it's poured there's no second look, so we look twice before.", ar: "الحديد أولاً، ثم الشدّات، ثم الخرسانة. بعد الصب لا مجال للمراجعة، لذلك نراجع مرتين قبله." },
  "civil.precast": { en: "Precast goes up quickly. The panels arrive finished, and the crane lowers them in between the posts.", ar: "الخرسانة الجاهزة تُركّب بسرعة. تصل الألواح مكتملة وتنزلها الرافعة بين الأعمدة." },
  "civil.road": { en: "A road is mostly the part you never see. Layer on layer, each one compacted before the next.", ar: "معظم الطريق هو الجزء الذي لا تراه. طبقة فوق طبقة، تُدمك كل منها قبل التالية." },
  "civil.shade": { en: "And parking shades. In our summers, people really do notice these.", ar: "ومظلات المواقف. في صيفنا، يقدّرها الجميع حقاً." },

  "fire.pumps": { en: "Two pumps, side by side. The electric one does the work. The diesel is there for the day the power isn't.", ar: "مضختان جنباً إلى جنب. الكهربائية تؤدي العمل، والديزل موجودة ليوم تنقطع فيه الكهرباء." },
  "fire.riser": { en: "The alarm valve. When water moves, this clapper lifts and the gong starts ringing, without any electricity.", ar: "صمام الإنذار. حين يتحرك الماء يرتفع هذا اللسان ويرن الجرس، دون أي كهرباء." },
  "fire.sprinklers": { en: "Only the heads near the heat open, not the whole ceiling. The films always get that wrong.", ar: "لا تفتح إلا الرشاشات القريبة من الحرارة، لا السقف كله. الأفلام تخطئ في هذا دائماً." },
  "fire.alarm": { en: "Every detector and call point reports back to this panel. So you know which room, not just that something is wrong.", ar: "كل كاشف ونقطة نداء يتصل بهذه اللوحة، فتعرف أي غرفة بالتحديد، لا مجرد أن هناك خللاً." },
  "fire.hydrant": { en: "Hydrants and hose reels. Simple things, and they have to work the first time.", ar: "صنابير الحريق وبكرات الخراطيم. أشياء بسيطة، وعليها أن تعمل من أول مرة." },

  "ict.servers": { en: "The server room. Every one of those little lights is something the plant would miss.", ar: "غرفة الخوادم. كل ضوء صغير هنا هو شيء ستفتقده المنشأة لو انطفأ." },
  "ict.cctv": { en: "Cameras outside, one wall of screens inside. Look, you can see right into the lens.", ar: "كاميرات في الخارج وجدار شاشات في الداخل. انظر، يمكنك رؤية العدسة من الداخل." },
  "ict.access": { en: "Your face or your card, and you're through. The gate does the remembering.", ar: "وجهك أو بطاقتك، وتعبر. والبوابة تتولى التسجيل." },
  "ict.network": { en: "Good cabling is dull to look at, and that's the point. You can trace any line in seconds.", ar: "التمديد الجيد ممل المنظر، وهذا هو المطلوب. يمكنك تتبّع أي خط في ثوانٍ." },
  "ict.software": { en: "And the software on top. What you see, the logic behind it, and the data underneath.", ar: "والبرمجيات فوق كل ذلك: ما تراه، والمنطق خلفه، والبيانات تحته." },

  "digital.line": { en: "The arm stacks boxes all day, and the system behind it counts every single one.", ar: "ترصّ الذراع الصناديق طوال اليوم، والنظام خلفها يعدّ كل واحد منها." },
  "digital.vision": { en: "A camera checks each box as it goes by. It doesn't blink, and it doesn't need a coffee.", ar: "كاميرا تفحص كل صندوق أثناء مروره. لا ترمش ولا تحتاج إلى قهوة." },
  "digital.control": { en: "The control room. The whole line on one screen, instead of a long walk.", ar: "غرفة التحكم. الخط كله على شاشة واحدة بدلاً من مشي طويل." },
  "digital.twin": { en: "On one side, the real pipework. On the other, its digital twin. You can plan a change before touching a single bolt.", ar: "في جهة الأنابيب الحقيقية، وفي الأخرى توأمها الرقمي. يمكنك التخطيط لأي تعديل قبل لمس برغي واحد." },
  "digital.erp": { en: "And the office side. Maintenance, supplies and finance, all working from the same page.", ar: "والجانب الإداري: الصيانة والإمداد والمالية، كلها تعمل من صفحة واحدة." },

  "roof.tower": { en: "This is one cell. Hot water goes in near the top, and it comes out at the bottom a good deal cooler.", ar: "هذه خلية واحدة. يدخل الماء الساخن قرب الأعلى ويخرج من الأسفل أبرد بكثير." },
  "roof.fan": { en: "The fan does the breathing. It pulls air up through the whole tower.", ar: "المروحة هي الرئة. تسحب الهواء إلى أعلى عبر البرج كله." },
  "roof.drive": { en: "The motor turns this long shaft, and the gearbox under the fan slows it down.", ar: "يدير المحرك هذا العمود الطويل، ثم تخفّض علبة التروس أسفل المروحة السرعة." },
  "roof.distribution": { en: "The nozzles spread the water evenly. Above them, the eliminators catch the droplets before the wind does.", ar: "توزّع الفوهات الماء بالتساوي، وفوقها تلتقط مانعات الانجراف القطرات قبل أن تحملها الريح." },
  "roof.fill": { en: "And here's where the cooling really happens. The fill spreads the water thin, so the air can get at it.", ar: "وهنا يحدث التبريد فعلاً. تنشر الحشوات الماء في طبقة رقيقة ليصل إليه الهواء." },
  "roof.basin": { en: "It all collects down here, and then goes straight back to work.", ar: "يتجمّع كل شيء هنا في الأسفل، ثم يعود مباشرة إلى العمل." },
};
