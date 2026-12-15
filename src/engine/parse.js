// محرّك قراءة رسالة المورد: بيحوّل رسالة واتساب مكتوبة بالطريقة اللي الناس بتكتب بيها
// (عربي مخلوط بإنجليزي، أرقام هندية، أرقام بالحروف، ماركات، أسعار بأشكال مختلفة)
// لبنود مسطرة: اسم الصنف، الكمية، الوحدة، سعر الوحدة.
//
// مفيش موديل لغوي ومفيش سيرفر: كل حاجة قواعد ثابتة، فالنتيجة قابلة للتفسير وبتتكرر بنفس الشكل.
// وأهم من الاستخراج: كل حقل معاه درجة ثقة، والحقل اللي مش واضح بيرجع فاضي مع سبب، مش رقم مخترع.

const ARABIC_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
const PERSIAN_DIGITS = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

// الحروف اللي بتتكتب بأكتر من شكل. التوحيد للقراءة بس، والنص اللي بيظهر للمستخدم
// بيفضل زي ما المورد كتبه بالحرف.
const LETTER_FOLD = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ة': 'ه' };

const TASHKEEL = /[\u064B-\u0652\u0670\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069]/;

/**
 * بيوحّد النص للقراءة، وبيرجّع معاه خريطة من كل حرف في النسخة الموحّدة
 * لمكانه في النص الأصلي، عشان نقدر نقطع اسم الصنف من الأصل مش من النسخة المعدّلة.
 */
export function normalizeWithMap(raw) {
  const chars = [];
  const map = [];
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (TASHKEEL.test(ch)) continue;
    if (ARABIC_DIGITS[ch] || PERSIAN_DIGITS[ch]) {
      chars.push(ARABIC_DIGITS[ch] || PERSIAN_DIGITS[ch]);
      map.push(i);
      continue;
    }
    if (ch === '٫' || ch === '٬') {
      chars.push(ch === '٬' ? ',' : '.');
      map.push(i);
      continue;
    }
    if (ch === '،' || ch === '؛') {
      chars.push(ch === '،' ? ',' : ';');
      map.push(i);
      continue;
    }
    if (LETTER_FOLD[ch]) {
      chars.push(LETTER_FOLD[ch]);
      map.push(i);
      continue;
    }
    chars.push(ch.toLowerCase());
    map.push(i);
  }
  return { text: chars.join(''), map };
}

export function normalize(raw) {
  return normalizeWithMap(raw).text;
}

// ---------- الوحدات ----------
// كل وحدة معاها الشكل اللي بيتعرض في الفاتورة، وكل الصيغ اللي الموردين بيكتبوها.
export const UNITS = [
  { key: 'carton', label: 'كرتونة', plural: 'كراتين', forms: ['كرتونة', 'كرتون', 'كراتين', 'كراتينة', 'كرتونه', 'كراتينه', 'كرتونات', 'carton', 'cartons', 'ctn', 'ctns'] },
  { key: 'box', label: 'علبة', plural: 'علب', forms: ['علبة', 'علبه', 'علب', 'box', 'boxes', 'bx'] },
  { key: 'piece', label: 'قطعة', plural: 'قطع', forms: ['قطعة', 'قطعه', 'قطع', 'حبة', 'حبه', 'حبات', 'piece', 'pieces', 'pc', 'pcs'] },
  { key: 'dozen', label: 'دستة', plural: 'دست', forms: ['دستة', 'دسته', 'دستات', 'درزن', 'درزنة', 'دزينة', 'دزينه', 'dozen', 'dozens', 'doz'] },
  { key: 'pack', label: 'باكيت', plural: 'باكيتات', forms: ['باكيت', 'باكيتات', 'باكو', 'باكيتة', 'pack', 'packs', 'pkt', 'pkts'] },
  { key: 'sack', label: 'شكارة', plural: 'شكاير', forms: ['شكارة', 'شكاره', 'شكاير', 'شوال', 'شوالات', 'sack', 'sacks'] },
  { key: 'bag', label: 'كيس', plural: 'أكياس', forms: ['كيس', 'اكياس', 'كياس', 'bag', 'bags'] },
  { key: 'crate', label: 'صندوق', plural: 'صناديق', forms: ['صندوق', 'صناديق', 'crate', 'crates'] },
  { key: 'bottle', label: 'زجاجة', plural: 'زجاجات', forms: ['زجاجة', 'زجاجه', 'زجاجات', 'برطمان', 'برطمانات', 'bottle', 'bottles', 'btl'] },
  { key: 'kg', label: 'كيلو', plural: 'كيلو', forms: ['كيلو', 'كيلوجرام', 'كجم', 'kg', 'kgs', 'kilo'] },
  { key: 'gram', label: 'جرام', plural: 'جرام', forms: ['جرام', 'جرامات', 'gram', 'grams', 'gr'] },
  { key: 'liter', label: 'لتر', plural: 'لتر', forms: ['لتر', 'لترات', 'liter', 'litre', 'liters', 'ltr', 'lt'] },
  { key: 'meter', label: 'متر', plural: 'متر', forms: ['متر', 'امتار', 'متر طول', 'meter', 'meters', 'mtr'] },
  { key: 'roll', label: 'رول', plural: 'رولات', forms: ['رول', 'رولات', 'لفة', 'لفه', 'لفات', 'roll', 'rolls'] },
  { key: 'bundle', label: 'ربطة', plural: 'ربطات', forms: ['ربطة', 'ربطه', 'ربطات', 'حزمة', 'حزمه', 'حزم', 'bundle', 'bundles'] },
  { key: 'pair', label: 'زوج', plural: 'أزواج', forms: ['زوج', 'ازواج', 'جوز', 'pair', 'pairs'] },
  { key: 'set', label: 'طقم', plural: 'أطقم', forms: ['طقم', 'اطقم', 'set', 'sets'] },
];

const UNIT_LOOKUP = new Map();
for (const unit of UNITS) {
  for (const form of unit.forms) {
    UNIT_LOOKUP.set(form, unit);
    UNIT_LOOKUP.set(form.replace(/ه$/, 'ة'), unit);
  }
}

// المورد بيكتب الوحدة بأشكال كتير: «الكرتونة»، «للكرتونة»، «بالكرتونة». كلهم نفس الوحدة.
function lookupUnit(word) {
  if (!word) return null;
  if (UNIT_LOOKUP.has(word)) return UNIT_LOOKUP.get(word);
  const bare = word.replace(/^(?:و)?(?:ب?(?:ال|لل))/, '').replace(/^و/, '');
  if (UNIT_LOOKUP.has(bare)) return UNIT_LOOKUP.get(bare);
  return UNIT_LOOKUP.get(bare.replace(/ه$/, 'ة')) || null;
}

// أرقام المواصفات: ٢٥ وات، ٦٥ وات، ٣٢ بوصة، ١١ برو. دي جزء من اسم الصنف مش كمية ولا سعر.
const SPEC_WORDS = ['وات', 'واط', 'بوصة', 'بوصه', 'انش', 'إنش', 'بروج', 'برونج', 'برو', 'ماكس', 'مم', 'سم', 'امبير', 'هرتز', 'جيجا', 'ميجا', 'ملي', 'مل', 'mah', 'w', 'v', 'k', 'gb', 'inch'];

function unitByKey(key) {
  return UNITS.find((unit) => unit.key === key) || null;
}

export function unitLabel(key, quantity) {
  const unit = unitByKey(key);
  if (!unit) return '';
  if (quantity !== null && quantity !== undefined && Math.abs(quantity) >= 2) return unit.plural;
  return unit.label;
}

// ---------- الأرقام ----------
const WORD_NUMBERS = {
  'واحد': 1, 'واحدة': 1, 'واحده': 1, 'اتنين': 2, 'اثنين': 2, 'تنين': 2, 'اتنتين': 2,
  'تلاتة': 3, 'تلاته': 3, 'ثلاثة': 3, 'ثلاثه': 3, 'تلات': 3, 'اربع': 4, 'اربعة': 4, 'اربعه': 4,
  'خمسة': 5, 'خمسه': 5, 'خمس': 5, 'ستة': 6, 'سته': 6, 'سبعة': 7, 'سبعه': 7, 'تمانية': 8, 'تمانيه': 8,
  'ثمانية': 8, 'ثمانيه': 8, 'تسعة': 9, 'تسعه': 9, 'عشرة': 10, 'عشره': 10, 'عشر': 10,
  'حداشر': 11, 'احداشر': 11, 'اتناشر': 12, 'اثناشر': 12, 'تلتاشر': 13, 'اربعتاشر': 14, 'خمستاشر': 15,
  'عشرين': 20, 'تلاتين': 30, 'اربعين': 40, 'خمسين': 50, 'ستين': 60, 'سبعين': 70, 'تمانين': 80, 'تسعين': 90,
  'مية': 100, 'ميه': 100, 'مايه': 100, 'ميتين': 200, 'تلاتمية': 300, 'الف': 1000,
};

const FRACTION_WORDS = { 'نص': 0.5, 'ونص': 0.5, 'ربع': 0.25 };

export function toNumber(token) {
  if (token === null || token === undefined) return null;
  const cleaned = String(token).replace(/[٬,\s]/g, '').replace(/٫/g, '.').replace(/[٠-٩]/g, (d) => ARABIC_DIGITS[d]);
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) ? value : null;
}

// ---------- المساعدات ----------
const FILLER = [
  'لو سمحت', 'لو سمحتم', 'من فضلك', 'من فضلكم', 'برجاء', 'رجاء', 'محتاج', 'محتاجين', 'عايز', 'عايزة', 'عاوز', 'عاوزين',
  'عندك', 'عندكم', 'ممكن', 'كمان', 'وكمان', 'كذلك', 'ياريت', 'بقى', 'بقي', 'تاني', 'تانيين', 'بتاع', 'بتاعة',
  'على فكرة', 'بالله', 'عليكم', 'دلوقتي', 'النهاردة', 'بكرة', 'ده', 'دي', 'هو', 'هي', 'في', 'من',
  'الطلب', 'طلب', 'اوردر', 'ناقص', 'زيادة', 'بس', 'خلاص', 'تمام', 'ماشي', 'الله',
  'مطلوب', 'مطلوبين', 'كام', 'المطلوب', 'واصل', 'لو',
];

const NOISE_LINE = [
  'السلام عليكم', 'سلام عليكم', 'صباح الخير', 'مساء الخير', 'ازيك', 'ازيكم', 'شكرا', 'تسلم',
  'تحياتي', 'بالتوفيق', 'استلمت', 'وصلني', 'ابعتلي', 'كلمني', 'اتصل',
];

function hasArabicLetter(text) {
  return /[\u0621-\u064A]/.test(text);
}

function hasLatinLetter(text) {
  return /[a-z]/i.test(text);
}

// ---------- تقسيم الرسالة لبنود ----------
function stripListMarker(line) {
  return line
    .replace(/^\s*(?:[-–—•*]|\d{1,2}\s*[-).:]|\(\d{1,2}\))\s*/, '')
    .replace(/^\s*(?:و|و\s)\s+/, '');
}

const SPLIT_SEPARATORS = /[،,;•]+/;
const AND_SPLIT = /\s+(?:و|and|&)\s+(?=(?:[\d\u0660-\u0669\u06F0-\u06F9]|اتنين|تنين|تلات|ثلاث|اربع|خمس|ست|سبع|تمان|ثمان|تسع|عشر|نص|ربع|كرتون|علب|علبة|دست|شكار|باكيت|رول|قطعة|قطع|صندوق|كيس|زجاج|كيلو|متر|ربطة|طقم|زوج))/;

export function splitLines(text) {
  const lines = [];
  for (const chunk of String(text || '').split(/\r?\n/)) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    for (const part of trimmed.split(SPLIT_SEPARATORS)) {
      const clean = stripListMarker(part).trim();
      if (!clean) continue;
      for (const piece of clean.split(AND_SPLIT)) {
        const final = piece.trim();
        if (final) lines.push(final);
      }
    }
  }
  return lines;
}

// ---------- استخراج بند واحد ----------
function findSpans(text, pattern) {
  const spans = [];
  const regex = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  let match = regex.exec(text);
  while (match) {
    spans.push({ match, start: match.index, end: match.index + match[0].length });
    if (match.index === regex.lastIndex) regex.lastIndex += 1;
    match = regex.exec(text);
  }
  return spans;
}

function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}

function markConsumed(consumed, span) {
  consumed.push({ start: span.start, end: span.end });
}

function isConsumed(consumed, span) {
  return consumed.some((taken) => overlaps(taken, span));
}

/**
 * بيقرا بند واحد ويرجّع الحقول مع درجة ثقة لكل حقل.
 * القاعدة اللي بتحكم كل حاجة: لو الدليل ضعيف، الحقل بيرجع null ومعاه سبب، مش تخمين.
 */
export function parseLine(rawLine) {
  const flags = [];
  const { text, map } = normalizeWithMap(rawLine);
  const consumed = [];
  const blocked = [];
  const original = (start, end) => rawLine.slice(map[start] ?? start, (map[end - 1] ?? end - 1) + 1).trim();

  let qty = null;
  let qtyConfidence = 0;
  let unit = null;
  let unitConfidence = 0;
  let unitPrice = null;
  let priceConfidence = 0;
  let priceText = null;

  const numbers = () => findSpans(text, /(\d+(?:[.,]\d+)?)/);
  const unitWordAt = (index) => {
    const match = /^[\u0621-\u064a]{2,14}/.exec(text.slice(index));
    return match ? lookupUnit(match[0]) : null;
  };

  // ٠) سعر مكتوب كسؤال بين رقمين: «بـ ٢٢٠ ولا ٢٥٠؟». ده مش سعر، ده سؤال، فبيترفض.
  const doubt = findSpans(text, /(\d+(?:[.,]\d+)?)\s*(?:ولا|او|أو|or)\s*(\d+(?:[.,]\d+)?)/);
  if (doubt.length) {
    const span = doubt[0];
    const before = text.slice(0, span.start);
    const marker = /(?:^|\s)(?:ب|بـ|b|بسعر|سعر|الواحدة|الواحده)\s*$/.exec(before);
    markConsumed(consumed, marker ? { start: marker.index, end: span.end } : span);
    flags.push({ field: 'price', kind: 'ambiguous', detail: `السعر مكتوب بين رقمين: «${original(span.start, span.end)}»` });
  }

  // ١) سعر بعلامة صريحة: بـ / بسعر / الواحدة / @ / b
  if (!doubt.length) {
    const marked = findSpans(text, /(?:^|\s)(?:ب|بـ|b|بسعر|بسعرها|سعر|سعرها|الواحدة|الواحده|الحبة|الحبه|القطعة|القطعه|@)\s*(\d+(?:[.,]\d+)?)\s*(?:جنيه|ج\.م|ج|جم|egp|le|pound)?(?![a-z\u0621-\u064a])/);
    if (marked.length) {
      const span = marked[0];
      unitPrice = toNumber(span.match[1]);
      priceConfidence = 0.95;
      priceText = span.match[0].trim();
      markConsumed(consumed, span);
    }
  }

  // ٢) سعر بلاحقة عملة: ٤٥٠ ج / جنيه / EGP
  if (unitPrice === null && !doubt.length) {
    const money = findSpans(text, /(\d+(?:[.,]\d+)?)\s*(?:جنيه|ج\.م|ج|جم|egp|le|pound)(?![a-z\u0621-\u064a])/);
    if (money.length) {
      const span = money[0];
      unitPrice = toNumber(span.match[1]);
      priceConfidence = 0.9;
      priceText = span.match[0].trim();
      markConsumed(consumed, span);
    }
  }

  // ٣) كمية × سعر: ٣ × ٤٥٠ أو 3x450
  const multiply = findSpans(text, /(\d+(?:[.,]\d+)?)\s*(?:×|\*|\sx\s|\sx(?=\d))\s*(\d+(?:[.,]\d+)?)/);
  if (multiply.length) {
    const span = multiply[0];
    qty = toNumber(span.match[1]);
    qtyConfidence = 0.9;
    if (unitPrice === null) {
      unitPrice = toNumber(span.match[2]);
      priceConfidence = 0.8;
      priceText = span.match[0].trim();
    }
    markConsumed(consumed, span);
  }

  // ٤) كمية مربوطة بوحدة: ٣ كراتين
  if (qty === null) {
    for (const candidate of findSpans(text, /(\d+(?:[.,]\d+)?)\s*([\u0621-\u064a]{2,14}|[a-z]{2,14})/)) {
      if (isConsumed(consumed, candidate)) continue;
      const found = lookupUnit(candidate.match[2]);
      if (!found) continue;
      qty = toNumber(candidate.match[1]);
      qtyConfidence = 0.95;
      unit = found.key;
      unitConfidence = 0.95;
      markConsumed(consumed, candidate);
      break;
    }
  }

  // ٥) الوحدة لوحدها: كراتين / الكرتونة / للكرتونة
  if (unit === null) {
    for (const candidate of findSpans(text, /[\u0621-\u064a]{2,14}|[a-z]{2,14}/)) {
      if (isConsumed(consumed, candidate)) continue;
      const found = lookupUnit(candidate.match[0]);
      if (!found) continue;
      unit = found.key;
      unitConfidence = qty !== null ? 0.95 : 0.7;
      markConsumed(consumed, candidate);
      break;
    }
  }

  // ٦) الكمية: رقم في الأول، رقم بالحروف، كسر، أو وحدة من غير رقم (يعني واحدة)
  if (qty === null) {
    const leading = findSpans(text, /^\s*(\d+(?:[.,]\d+)?)\b/);
    if (leading.length && !isConsumed(consumed, leading[0])) {
      qty = toNumber(leading[0].match[1]);
      qtyConfidence = 0.75;
      markConsumed(consumed, leading[0]);
    }
  }

  if (qty === null) {
    for (const [word, value] of Object.entries(WORD_NUMBERS)) {
      const span = findSpans(text, new RegExp(`(?:^|\\s)${word}(?=\\s|$)`))[0];
      if (!span || isConsumed(consumed, span)) continue;
      qty = value;
      qtyConfidence = 0.8;
      markConsumed(consumed, span);
      break;
    }
  }

  // «كرتونة ونص» معناها واحدة ونص، مش نص.
  if (qty === null) {
    const half = findSpans(text, /(?:^|\s)(?:ونص|و نص)(?=\s|$)/)[0];
    if (half) {
      const before = text.slice(Math.max(0, half.start - 16), half.start);
      const unitBefore = /([\u0621-\u064a]{2,14})\s*$/.exec(before);
      qty = unitBefore && lookupUnit(unitBefore[1]) ? 1.5 : 0.5;
      qtyConfidence = unitBefore && lookupUnit(unitBefore[1]) ? 0.8 : 0.7;
      markConsumed(consumed, half);
      flags.push({ field: 'qty', kind: 'approximate', detail: `الكمية مكتوبة كسر: «${original(half.start, half.end)}»` });
    }
  }

  if (qty === null) {
    const bareHalf = findSpans(text, /(?:^|\s)نص(?=\s)/)[0];
    if (bareHalf) {
      qty = 0.5;
      qtyConfidence = 0.75;
      markConsumed(consumed, bareHalf);
      flags.push({ field: 'qty', kind: 'approximate', detail: `الكمية مكتوبة كسر: «${original(bareHalf.start, bareHalf.end)}»` });
    }
  }

  if (qty === null) {
    const quarter = findSpans(text, /(?:^|\s)(?:ربع|تلات تربع)(?=\s|$)/)[0];
    if (quarter) {
      qty = text.slice(quarter.start, quarter.end).includes('تلات') ? 0.75 : 0.25;
      qtyConfidence = 0.7;
      markConsumed(consumed, quarter);
      flags.push({ field: 'qty', kind: 'approximate', detail: `الكمية مكتوبة كسر: «${original(quarter.start, quarter.end)}»` });
    }
  }

  if (qty === null && unit !== null) {
    // «كرتونة شاشة» معناها واحدة، لكن «الكرتونة بـ ٤٥٠» كلام عن سعر الوحدة مش طلب.
    const remainder = [...text]
      .map((char, index) => (consumed.some((span) => index >= span.start && index < span.end) ? ' ' : char))
      .join('');
    const hasWords = /[\u0621-\u064a]{2,}/.test(remainder) || /[a-z]{2,}/i.test(remainder);
    const definiteUnit = /(?:^|\s)(?:ال|لل|بال)[\u0621-\u064a]{2,14}/.test(text) && !hasWords;
    if (!definiteUnit) {
      qty = 1;
      qtyConfidence = 0.65;
      flags.push({ field: 'qty', kind: 'guessed', detail: 'الوحدة مكتوبة من غير رقم، اتقرأت كواحدة' });
    }
  }

  if (qty === null) {
    const quantityWords = findSpans(text, /(?:كمية|كميه|عدد)\s*(\d+(?:[.,]\d+)?)/);
    if (quantityWords.length) {
      qty = toNumber(quantityWords[0].match[1]);
      qtyConfidence = 0.9;
      markConsumed(consumed, quantityWords[0]);
    }
  }

  // ٧) أرقام المواصفات (٢٥ وات / ٣٢ بوصة / ١١ برو) وأي «رقم + وحدة» بعد ما الكمية اتقرت:
  //    دي جزء من اسم الصنف، وبتتشال من حسابات الكمية والسعر بس مش من الاسم.
  for (const span of numbers()) {
    if (isConsumed(consumed, span) || isConsumed(blocked, span)) continue;
    const after = text.slice(span.end, span.end + 12).trim();
    const spec = SPEC_WORDS.find((word) => after.startsWith(word));
    const unitAfter = unitWordAt(span.end + (text.slice(span.end).match(/^\s*/) || [''])[0].length);
    if (spec || (unitAfter && qty !== null)) {
      blocked.push({ start: span.start, end: span.end });
    }
  }

  // ٦ب) الكمية من رقم فاضل: «وصلات 10 ب 25». الأرقام الملزوقة بحروف لاتينية جزء من الموديل.
  const modelLike = (span) => {
    const before = text.slice(Math.max(0, span.start - 6), span.start).replace(/[\s\-_.]/g, '');
    const after = text.slice(span.end, span.end + 6).replace(/[\s\-_.]/g, '');
    return /[a-z]$/i.test(before) || /^[a-z]/i.test(after);
  };

  if (qty === null) {
    const candidate = numbers().find((span) => !isConsumed(consumed, span) && !isConsumed(blocked, span) && !modelLike(span));
    if (candidate) {
      qty = toNumber(candidate.match[1]);
      qtyConfidence = 0.75;
      markConsumed(consumed, candidate);
    }
  }

  // ٧ب) أي كلمة وحدة زيادة («الدستة»، «الكرتونة») مش جزء من اسم الصنف.
  //     بس لو الوحدة جاية بعد رقم مواصفة («كابل HDMI ٥ متر») بتفضل في الاسم.
  for (const candidate of findSpans(text, /[\u0621-\u064a]{2,14}|[a-z]{2,14}/)) {
    if (isConsumed(consumed, candidate)) continue;
    if (!lookupUnit(candidate.match[0])) continue;
    const before = text.slice(Math.max(0, candidate.start - 3), candidate.start);
    if (/\d\s*$/.test(before) && blocked.some((span) => span.end <= candidate.start && span.end >= candidate.start - 3)) continue;
    markConsumed(consumed, candidate);
  }

  // ٨) سعر من رقم فاضل من غير أي علامة
  if (unitPrice === null && !doubt.length) {
    const free = numbers().filter((span) => !isConsumed(consumed, span) && !isConsumed(blocked, span));
    if (free.length === 1) {
      unitPrice = toNumber(free[0].match[1]);
      priceConfidence = 0.6;
      priceText = free[0].match[0];
      markConsumed(consumed, free[0]);
      flags.push({ field: 'price', kind: 'weak-evidence', detail: `«${free[0].match[0]}» اتقرأ سعر من غير كلمة تدل على السعر` });
    } else if (free.length > 1) {
      flags.push({ field: 'price', kind: 'ambiguous', detail: `فيه ${free.length} أرقام من غير ما نعرف أنهي فيهم السعر` });
    }
  }

  if (qty === null) {
    flags.push({ field: 'qty', kind: 'missing', detail: 'مفيش كمية واضحة في البند' });
  }

  // ٩) الاسم: اللي فاضل بعد ما شيلنا الكمية والوحدة والسعر
  const keep = [];
  for (let i = 0; i < text.length; i += 1) {
    if (!consumed.some((span) => i >= span.start && i < span.end)) keep.push(i);
  }
  let nameSource = '';
  if (keep.length) {
    let runStart = keep[0];
    let previous = keep[0];
    for (const index of keep.slice(1)) {
      if (index !== previous + 1) {
        nameSource += `${rawLine.slice(map[runStart] ?? runStart, (map[previous] ?? previous) + 1)} `;
        runStart = index;
      }
      previous = index;
    }
    nameSource += rawLine.slice(map[runStart] ?? runStart, (map[previous] ?? previous) + 1);
  }
  nameSource = nameSource.replace(/[()\[\]{}"']/g, ' ').replace(/[؟?،,;:!]+/g, ' ').replace(/\s+/g, ' ').trim();

  for (const filler of FILLER) {
    nameSource = nameSource.replace(new RegExp(`(?:^|\\s)${filler}(?=\\s|$)`, 'g'), ' ');
  }
  nameSource = nameSource.replace(/(?:^|\s)(?:جنيه|ج\.م|جم|ج|egp|le|pound|فقط|كده|كدا|للكرتونة|للعلبة|للدستة|الكمية|كمية)(?=\s|$)/g, ' ');
  let name = nameSource.replace(/\s+/g, ' ').replace(/^[\s:.\-–]+|[\s:.\-–]+$/g, '').trim();

  let nameConfidence = 0;
  if (name && (hasArabicLetter(name) || hasLatinLetter(name)) && name.length >= 2) {
    nameConfidence = 0.7;
    if (/[a-z]/i.test(name) && /\d/.test(name)) nameConfidence = 0.85;
    if (name.split(/\s+/).length >= 2) nameConfidence = Math.min(0.9, nameConfidence + 0.1);
  } else {
    name = null;
    nameConfidence = 0;
    flags.push({ field: 'name', kind: 'missing', detail: 'مفيش اسم صنف واضح في البند' });
  }

  if (unit === null && qty !== null) {
    unitConfidence = 0.35;
    flags.push({ field: 'unit', kind: 'guessed', detail: 'الوحدة مش مكتوبة، الفاتورة هتطلع «قطعة» لحد ما تتأكد' });
  }

  const lineTotal = qty !== null && unitPrice !== null ? round2(qty * unitPrice) : null;

  return {
    raw: rawLine,
    name,
    qty,
    unit,
    unitPrice,
    lineTotal,
    nameConfidence,
    qtyConfidence,
    unitConfidence: unit === null ? 0 : unitConfidence,
    priceConfidence,
    priceText,
    flags,
  };
}

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const TOTAL_LINE = /(?:الاجمالي|الاجمالى|اجمالي|اجمالى|المجموع|total)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/;
const DELIVERY_LINE = /(?:التوصيل|الشحن|العنوان|عنوان|تسليم|الاستلام|مقدم|عربون|دفعة|دفعه)/;

/**
 * بيقرا الرسالة كلها.
 * @returns {{lines: object[], notes: string[], statedTotal: number|null, skipped: string[]}}
 */
export function parseMessage(message) {
  const lines = [];
  const notes = [];
  const skipped = [];
  let statedTotal = null;

  const chunks = splitLines(message);
  const merged = [];
  for (const chunk of chunks) {
    const normalized = normalize(chunk);
    if (TOTAL_LINE.test(normalized)) {
      merged.push({ chunk, total: true });
      continue;
    }
    // «الدستة بـ ٢٢٠» أو «الكرتونة بـ ٤٥٠»: سطر بيوصف سعر الوحدة لبند قبله، مش بند جديد.
    const priceOnlyMatch = /^(?:و\s+)?([\u0621-\u064a]{2,14})\s*(?:ب|بـ|b)\s*\d+(?:[.,]\d+)?\s*(?:جنيه|ج)?\s*$/.exec(normalized);
    const priceOnly = Boolean(priceOnlyMatch && lookupUnit(priceOnlyMatch[1]));
    if (priceOnly && merged.length) {
      merged[merged.length - 1].chunk = `${merged[merged.length - 1].chunk} ${chunk}`;
      continue;
    }
    merged.push({ chunk, total: false });
  }

  for (const entry of merged) {
    const rawLine = entry.chunk;
    const normalized = normalize(rawLine);
    if (entry.total) {
      statedTotal = toNumber(normalized.match(TOTAL_LINE)[1]);
      notes.push(rawLine.trim());
      continue;
    }
    if (NOISE_LINE.some((phrase) => normalized.includes(phrase)) && !/\d/.test(normalized)) {
      skipped.push(rawLine.trim());
      continue;
    }
    if (DELIVERY_LINE.test(normalized) && !/\d+\s*(?:كرتون|علب|دست|شكار|باكيت)/.test(normalized)) {
      notes.push(rawLine.trim());
      continue;
    }
    const hasNumber = /\d/.test(normalized);
    const hasUnit = findSpans(normalized, /[\u0621-\u064a]{2,14}/).some((span) => lookupUnit(span.match[0]));
    if (!hasNumber && !hasUnit) {
      notes.push(rawLine.trim());
      continue;
    }
    const line = parseLine(rawLine);
    if (line.name === null && line.qty === null && line.unitPrice === null) {
      if (rawLine.trim()) notes.push(rawLine.trim());
      continue;
    }
    lines.push({ ...line, id: `line-${lines.length + 1}` });
  }

  return { lines, notes, statedTotal, skipped };
}

export const REVIEW_THRESHOLD = 0.7;

/** بيقول الحقول اللي محتاجة عين بشرية، وليه. */
export function reviewFlags(parsed) {
  const out = [];
  parsed.lines.forEach((line, index) => {
    const confidences = { name: line.nameConfidence, qty: line.qtyConfidence, unit: line.unitConfidence, unitPrice: line.priceConfidence };
    for (const field of ['name', 'qty', 'unit', 'unitPrice']) {
      const confidence = confidences[field];
      const value = line[field];
      if (value === null || value === undefined || value === '') {
        if (!out.some((entry) => entry.lineIndex === index && entry.field === field)) {
          out.push({ lineIndex: index, field, kind: 'missing', confidence });
        }
        continue;
      }
      if (confidence > 0 && confidence < REVIEW_THRESHOLD) {
        out.push({ lineIndex: index, field, kind: 'low-confidence', confidence });
      }
    }
    for (const flag of line.flags) {
      if (flag.kind === 'ambiguous' || flag.kind === 'missing' || flag.kind === 'approximate') {
        if (!out.some((entry) => entry.lineIndex === index && entry.field === flag.field)) {
          out.push({ lineIndex: index, field: flag.field, kind: flag.kind, detail: flag.detail });
        }
      }
    }
  });
  return out;
}
