// مشغّل التقييم: بياخد مجموعة رسائل موردين حقيقية الشكل، يشغّل عليها نفس المحرّك اللي في
// الموقع، ويطلع رقم واحد صريح لكل حقل + الحالات اللي المحرّك غلط فيها.
//
// المجموعة مقسومة نصين: d للتطوير (اتظبط عليها المحرّك) و t للاختبار (الأرقام اللي في
// الـ README والموقع محسوبة على t بس). التقسيم ده مش مثالي، الرسائل كلها مكتوبة بإيدي،
// فالنسبة دي بتقيس المحرّك على كتابة شخص واحد مش على كل موردين مصر.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMessage, normalize, REVIEW_THRESHOLD } from '../src/engine/parse.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataset = JSON.parse(readFileSync(path.join(here, 'cases.json'), 'utf8'));

const FIELDS = ['name', 'qty', 'unit', 'unitPrice'];
const CONFIDENCE = { name: 'nameConfidence', qty: 'qtyConfidence', unit: 'unitConfidence', unitPrice: 'priceConfidence' };

function tokens(value) {
  if (value === null || value === undefined) return [];
  return normalize(String(value))
    .replace(/[^\u0621-\u064a0-9a-z.]+/g, ' ')
    .split(' ')
    .filter(Boolean);
}

function nameScore(a, b) {
  const left = new Set(tokens(a));
  const right = new Set(tokens(b));
  if (!left.size && !right.size) return 1;
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const token of left) if (right.has(token)) shared += 1;
  return shared / (left.size + right.size - shared);
}

function sameNumber(a, b) {
  if (a === null || a === undefined || b === null || b === undefined) return a === b;
  return Math.abs(Number(a) - Number(b)) < 0.001;
}

function fieldCorrect(field, truth, got) {
  if (field === 'name') return nameScore(truth, got) >= 0.8;
  if (field === 'unit') return truth === got;
  return sameNumber(truth, got);
}

function pairLines(truthLines, parsedLines) {
  const pairs = [];
  const usedParsed = new Set();
  for (let t = 0; t < truthLines.length; t += 1) {
    let best = null;
    let bestScore = -1;
    for (let p = 0; p < parsedLines.length; p += 1) {
      if (usedParsed.has(p)) continue;
      const score = nameScore(truthLines[t].name, parsedLines[p].name);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (best !== null && bestScore >= 0.34) {
      usedParsed.add(best);
      pairs.push({ truthIndex: t, parsedIndex: best });
    } else {
      pairs.push({ truthIndex: t, parsedIndex: null });
    }
  }
  return pairs;
}

function emptyBucket() {
  return {
    fields: Object.fromEntries(FIELDS.map((field) => [field, { correct: 0, wrong: 0, total: 0, silent: 0, caught: 0 }])),
    refusals: Object.fromEntries(FIELDS.map((field) => [field, { correct: 0, invented: 0, total: 0 }])),
    lines: { truth: 0, parsed: 0, matched: 0 },
  };
}

const buckets = { dev: emptyBucket(), test: emptyBucket(), final: emptyBucket(), hard: emptyBucket(), all: emptyBucket() };
const failures = [];
const perCase = [];

for (const entry of dataset.cases) {
  const parsed = parseMessage(entry.text);
  const pairs = pairLines(entry.lines, parsed.lines);
  const caseFailures = [];

  for (const split of [entry.split, 'all']) {
    buckets[split].lines.truth += entry.lines.length;
    buckets[split].lines.parsed += parsed.lines.length;
    buckets[split].lines.matched += pairs.filter((pair) => pair.parsedIndex !== null).length;
  }

  for (const pair of pairs) {
    const truth = entry.lines[pair.truthIndex];
    const got = pair.parsedIndex === null ? null : parsed.lines[pair.parsedIndex];
    for (const field of FIELDS) {
      const expected = truth[field] === undefined ? null : truth[field];
      const actual = got ? got[field] : null;
      const confidence = got ? got[CONFIDENCE[field]] : 0;
      for (const split of [entry.split, 'all']) {
        const bucket = buckets[split];
        if (expected === null || expected === undefined) {
          bucket.refusals[field].total += 1;
          if (actual === null || actual === undefined) bucket.refusals[field].correct += 1;
          else bucket.refusals[field].invented += 1;
          continue;
        }
        bucket.fields[field].total += 1;
        if (fieldCorrect(field, expected, actual)) {
          bucket.fields[field].correct += 1;
        } else {
          bucket.fields[field].wrong += 1;
          if (confidence >= REVIEW_THRESHOLD) bucket.fields[field].silent += 1;
          else bucket.fields[field].caught += 1;
          caseFailures.push({ field, truth: expected, got: actual, confidence, silent: confidence >= REVIEW_THRESHOLD });
        }
      }
    }
  }

  // بنود ظهرت في القراءة وملهاش أصل في الرسالة
  const matchedParsed = new Set(pairs.filter((pair) => pair.parsedIndex !== null).map((pair) => pair.parsedIndex));
  const extra = parsed.lines.filter((_, index) => !matchedParsed.has(index));
  if (extra.length) {
    caseFailures.push({ field: 'lines', truth: entry.lines.length, got: parsed.lines.length, extra: extra.map((line) => line.raw) });
  }

  perCase.push({ id: entry.id, split: entry.split, truthLines: entry.lines.length, parsedLines: parsed.lines.length, failures: caseFailures });
  if (caseFailures.length) failures.push({ id: entry.id, split: entry.split, text: entry.text, failures: caseFailures });
}

function summarize(bucket) {
  const fields = {};
  let correct = 0;
  let total = 0;
  let silent = 0;
  let caught = 0;
  for (const field of FIELDS) {
    const entry = bucket.fields[field];
    fields[field] = {
      ...entry,
      accuracy: entry.total ? entry.correct / entry.total : null,
    };
    correct += entry.correct;
    total += entry.total;
    silent += entry.silent;
    caught += entry.caught;
  }
  let refusedCorrect = 0;
  let refusedTotal = 0;
  let invented = 0;
  for (const field of FIELDS) {
    refusedCorrect += bucket.refusals[field].correct;
    refusedTotal += bucket.refusals[field].total;
    invented += bucket.refusals[field].invented;
  }
  return {
    fields,
    overall: { correct, total, accuracy: total ? correct / total : null, silent, caught },
    refusals: { correct: refusedCorrect, total: refusedTotal, invented, accuracy: refusedTotal ? refusedCorrect / refusedTotal : null },
    lines: bucket.lines,
  };
}

const summary = { generatedAt: new Date().toISOString(), headline: 'final', cases: dataset.cases.length, splits: { dev: summarize(buckets.dev), test: summarize(buckets.test), final: summarize(buckets.final), hard: summarize(buckets.hard), all: summarize(buckets.all) } };

const pct = (value) => (value === null || value === undefined ? '—' : `${(value * 100).toFixed(1)}%`);
const FIELDS_AR = { name: 'اسم الصنف', qty: 'الكمية', unit: 'الوحدة', unitPrice: 'سعر الوحدة' };

for (const split of ['dev', 'test', 'final', 'hard', 'all']) {
  const entry = summary.splits[split];
  console.log(`\n== ${split} (${dataset.cases.filter((c) => split === 'all' || c.split === split).length} رسالة)`);
  for (const field of FIELDS) {
    const row = entry.fields[field];
    console.log(`  ${FIELDS_AR[field].padEnd(12)} صح ${String(row.correct).padStart(3)}/${String(row.total).padEnd(3)} ${pct(row.accuracy).padStart(7)}   غلط من غير تحذير ${row.silent}  ·  غلط متعلّم ${row.caught}`);
  }
  console.log(`  الحقول كلها   صح ${entry.overall.correct}/${entry.overall.total} ${pct(entry.overall.accuracy)}`);
  console.log(`  الرفض         ${entry.refusals.correct}/${entry.refusals.total} ${pct(entry.refusals.accuracy)}  ·  قيم مخترعة ${entry.refusals.invented}`);
  console.log(`  البنود        ${entry.lines.matched}/${entry.lines.truth} اتطابقت · المحرّك طلّع ${entry.lines.parsed}`);
}

console.log(`\n== الحالات اللي غلط فيها (${failures.length})`);
for (const failure of failures) {
  console.log(`- ${failure.id}: ` + failure.failures.map((item) => `${item.field}: متوقع ${JSON.stringify(item.truth)} جه ${JSON.stringify(item.got)}${item.silent ? ' (من غير تحذير)' : ''}`).join(' | '));
}

writeFileSync(path.join(here, 'results.json'), `${JSON.stringify({ summary, perCase, failures }, null, 1)}\n`, 'utf8');
writeFileSync(path.join(here, '..', 'src', 'engine', 'eval-summary.json'), `${JSON.stringify({ ...summary, failures }, null, 1)}\n`, 'utf8');
console.log('\nاتكتب: eval/results.json و src/engine/eval-summary.json');
