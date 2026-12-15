import { useMemo, useState } from 'react';
import {
  Button,
  DataTable,
  DateField,
  Dialog,
  NumberField,
  Select,
  TextField,
  formatGregorian,
  formatHijri,
  formatNumber,
} from 'arabic-rtl-ui-kit';
import { REVIEW_THRESHOLD, UNITS, parseMessage, unitLabel } from './engine/parse.js';
import evalSummary from './engine/eval-summary.json';

type Field = 'name' | 'qty' | 'unit' | 'unitPrice';

interface Note {
  field: Field;
  kind: string;
  detail?: string;
}

interface Item {
  id: string;
  raw: string;
  name: string | null;
  qty: number | null;
  unit: string | null;
  unitPrice: number | null;
  confidence: Record<Field, number>;
  notes: Note[];
  touched: Partial<Record<Field, boolean>>;
}

const FIELD_LABELS: Record<Field, string> = {
  name: 'اسم الصنف',
  qty: 'الكمية',
  unit: 'الوحدة',
  unitPrice: 'سعر الوحدة',
};

const VAT_RATE = 0.14;

const SAMPLES = [
  {
    label: 'طلب عادي',
    text: 'السلام عليكم\n٣ كراتين شاحن سامسونج ٢٥ وات بـ ٤٥٠\n٢ علب كابل تايب سي ١٢٠ جنيه\nوصلات ١٠ ب ٢٥',
  },
  {
    label: 'مكتوبة بالحروف',
    text: 'عايز تلات كراتين لمبات ليد ١٢ وات ب ٢٢٠ وخمس علب فيشة ٣ برونج ٤٠ جنيه',
  },
  {
    label: 'فيها حاجة مش واضحة',
    text: 'محتاج ٢ كرتونة سماعة TWS بـ ٩٥٠ ولا ١٠٠٠؟\nوكمان ٤ شكاير كابل شبكة ٣٠٠',
  },
];

function money(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${formatNumber(value, { maximumFractionDigits: 2 })} جنيه`;
}

function percent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${formatNumber(value * 100, { maximumFractionDigits: 1 })}٪`;
}

function toItems(parsed: ReturnType<typeof parseMessage>): Item[] {
  return parsed.lines.map((line: any, index: number) => ({
    id: line.id || `line-${index + 1}`,
    raw: line.raw,
    name: line.name,
    qty: line.qty,
    unit: line.unit,
    unitPrice: line.unitPrice,
    confidence: {
      name: line.nameConfidence,
      qty: line.qtyConfidence,
      unit: line.unitConfidence,
      unitPrice: line.priceConfidence,
    },
    notes: (line.flags as Note[]).map((note) => ({
      ...note,
      // المحرّك بيسمي حقل السعر «price»، والشاشة بتسميه «unitPrice».
      field: (note.field === ('price' as string) ? 'unitPrice' : note.field) as Field,
    })),
    touched: {},
  }));
}

function valueOf(item: Item, field: Field): string | number | null {
  return item[field] as string | number | null;
}

function needsReview(item: Item, field: Field): boolean {
  if (item.touched[field]) return false;
  const value = valueOf(item, field);
  if (value === null || value === '') return true;
  return item.confidence[field] < REVIEW_THRESHOLD;
}

function reasonFor(item: Item, field: Field): string | null {
  const note = item.notes.find((entry) => entry.field === field);
  if (note && note.detail) return note.detail;
  if (note) return FIELD_LABELS[field] + ' محتاج تأكيد';
  if (item.confidence[field] > 0 && item.confidence[field] < REVIEW_THRESHOLD) {
    return `${FIELD_LABELS[field]} اتقرأ بدليل ضعيف (${percent(item.confidence[field])})`;
  }
  if (valueOf(item, field) === null) return `${FIELD_LABELS[field]} مش موجود في الرسالة`;
  return null;
}

export default function App() {
  const [message, setMessage] = useState('');
  const [parsed, setParsed] = useState<ReturnType<typeof parseMessage> | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [shopName, setShopName] = useState('Shebl Electronics');
  const [supplierName, setSupplierName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState(() => {
    const now = new Date();
    return `INV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  });
  const [invoiceDate, setInvoiceDate] = useState<Date | null>(new Date());
  const [withVat, setWithVat] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [limitsOpen, setLimitsOpen] = useState(false);

  const selected = items.find((item) => item.id === selectedId) || null;

  const openReview = useMemo(() => {
    const list: Array<{ itemId: string; field: Field; reason: string }> = [];
    for (const item of items) {
      for (const field of ['name', 'qty', 'unit', 'unitPrice'] as Field[]) {
        if (needsReview(item, field)) list.push({ itemId: item.id, field, reason: reasonFor(item, field) || '' });
      }
    }
    return list;
  }, [items]);

  const corrections = useMemo(() => {
    let count = 0;
    for (const item of items) count += Object.values(item.touched).filter(Boolean).length;
    return count;
  }, [items]);

  const subtotal = useMemo(
    () =>
      items.reduce((sum, item) => {
        if (item.qty === null || item.unitPrice === null) return sum;
        return sum + item.qty * item.unitPrice;
      }, 0),
    [items],
  );
  const vat = withVat ? subtotal * VAT_RATE : 0;
  const total = subtotal + vat;
  const readyToIssue = reviewed && items.length > 0 && openReview.length === 0;
  const statedTotal = parsed ? parsed.statedTotal : null;
  const totalMatches = statedTotal === null ? null : Math.abs(statedTotal - subtotal) < 0.01;

  function runParse() {
    const result = parseMessage(message);
    const next = toItems(result);
    setParsed(result);
    setItems(next);
    setSelectedId(next.length ? next[0].id : null);
    setReviewed(false);
  }

  function update(field: Field, value: string | number | null) {
    if (!selected) return;
    setItems((current) =>
      current.map((item) =>
        item.id === selected.id
          ? { ...item, [field]: value, touched: { ...item.touched, [field]: true } }
          : item,
      ),
    );
  }

  const itemColumns = [
    {
      key: 'index',
      header: '#',
      width: '3rem',
      value: (row: Item) => items.indexOf(row) + 1,
      align: 'numeric' as const,
    },
    {
      key: 'name',
      header: 'الصنف',
      value: (row: Item) => row.name || '—',
      render: (row: Item) => (
        <span className="cell-name">
          {row.name || <span className="cell-missing">مش واضح</span>}
          {needsReview(row, 'name') ? <span className="dot dot--warn" title="محتاج مراجعة" /> : null}
        </span>
      ),
    },
    {
      key: 'qty',
      header: 'الكمية',
      align: 'numeric' as const,
      render: (row: Item) => (
        <span className="cell-num">
          {row.qty === null ? <span className="cell-missing">—</span> : formatNumber(row.qty, { maximumFractionDigits: 2 })}
          {needsReview(row, 'qty') ? <span className="dot dot--warn" title="محتاج مراجعة" /> : null}
        </span>
      ),
    },
    {
      key: 'unit',
      header: 'الوحدة',
      render: (row: Item) => (
        <span className="cell-num">
          {row.unit ? unitLabel(row.unit, row.qty) : <span className="cell-missing">—</span>}
          {needsReview(row, 'unit') ? <span className="dot dot--warn" title="محتاج مراجعة" /> : null}
        </span>
      ),
    },
    {
      key: 'unitPrice',
      header: 'سعر الوحدة',
      align: 'end' as const,
      render: (row: Item) => (
        <span className="cell-num">
          {money(row.unitPrice)}
          {needsReview(row, 'unitPrice') ? <span className="dot dot--warn" title="محتاج مراجعة" /> : null}
        </span>
      ),
    },
    {
      key: 'lineTotal',
      header: 'الإجمالي',
      align: 'end' as const,
      render: (row: Item) =>
        row.qty !== null && row.unitPrice !== null ? money(row.qty * row.unitPrice) : <span className="cell-missing">—</span>,
    },
    {
      key: 'edit',
      header: '',
      width: '6rem',
      render: (row: Item) => (
        <Button
          variant={row.id === selectedId ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setSelectedId(row.id)}
        >
          {row.id === selectedId ? 'بتعدّل' : 'عدّل'}
        </Button>
      ),
    },
  ];

  const unitOptions = UNITS.map((unit) => ({ value: unit.key, label: `${unit.label} / ${unit.plural}` }));

  return (
    <div className="app">
      <header className="topbar no-print">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">بنود</span>
        </div>
        <p className="tagline">من رسالة المورد لفاتورة مسطرة</p>
        <a className="toplink" href="https://github.com/Mariam899776/supplier-order-invoice">
          الكود على GitHub
        </a>
      </header>

      <section className="hero no-print">
        <h1>
          المورد بعت الطلب على واتساب؟
          <br />
          حوّله لبنود وفاتورة، واعرف إيه اللي مش واضح قبل ما تدفع.
        </h1>
        <p className="hero-lead">
          الصق الرسالة زي ما هي: عربي مخلوط بإنجليزي، أرقام هندية أو بالحروف، ماركات وأسعار بأشكال مختلفة. بنود
          بيطلّع البنود والكميات والأسعار، وبيعلّم كل حقل مش واضح بدل ما يخترع رقم، وبعد ما تراجع وتصلّح، بيطلّع
          فاتورة جاهزة للطبع.
        </p>
        <ul className="hero-stats">
          <li>
            <b>{percent(evalSummary.splits.final.overall.accuracy)}</b>
            <span>دقة الحقول على ٢٠ رسالة كتبتها بعد ما وقفت المحرّك</span>
          </li>
          <li>
            <b>{percent(evalSummary.splits.hard.overall.accuracy)}</b>
            <span>على ١٢ رسالة صعبة: فويس نوت، مفيش فواصل، سعر بالدولار</span>
          </li>
          <li>
            <b>{formatNumber(evalSummary.cases)}</b>
            <span>رسالة في مجموعة الاختبار، وكل واحدة معاها بنودها الصح</span>
          </li>
        </ul>
      </section>

      <section className="card no-print">
        <h2>١. الرسالة</h2>
        <p className="hint">الصق رسالة المورد زي ما جتلك. مفيش حاجة بتطلع من المتصفح.</p>
        <label className="sr-only" htmlFor="message">
          رسالة المورد
        </label>
        <textarea
          id="message"
          className="message-box"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={'مثال:\n٣ كراتين شاحن ٢٥ وات بـ ٤٥٠\n٢ علب كابل تايب سي ١٢٠ جنيه'}
          rows={7}
        />
        <div className="row row--between">
          <div className="chips">
            {SAMPLES.map((sample) => (
              <Button key={sample.label} variant="secondary" size="sm" onClick={() => setMessage(sample.text)}>
                {sample.label}
              </Button>
            ))}
          </div>
          <Button onClick={runParse} disabled={!message.trim()}>
            اقرا الرسالة
          </Button>
        </div>
      </section>

      {parsed ? (
        <section className="card no-print" id="review">
          <h2>٢. البنود والمراجعة</h2>
          {items.length === 0 ? (
            <p className="warn-box">
              مفيش بنود اتقرأت من الرسالة دي. الرسالة كلها اتسابت زي ما هي تحت في «كلام مش بند»، عشان تراجعها بنفسك
              بدل ما المحرّك يخمّن.
            </p>
          ) : (
            <>
              <div className="review-bar">
                <div>
                  <b>{formatNumber(items.length)}</b> بند
                </div>
                <div>
                  <b>{formatNumber(openReview.length)}</b> حقل محتاج مراجعة
                </div>
                <div>
                  المجموع المحسوب: <b>{money(subtotal)}</b>
                </div>
                {statedTotal !== null ? (
                  <div className={totalMatches ? 'ok-text' : 'warn-text'}>
                    {totalMatches ? 'الإجمالي في الرسالة مطابق' : `الإجمالي في الرسالة ${money(statedTotal)} ومش مطابق`}
                  </div>
                ) : null}
              </div>

              <div className="review-grid">
                <div className="table-wrap">
                  <DataTable
                    columns={itemColumns}
                    rows={items}
                    getRowId={(row: Item) => row.id}
                    emptyMessage="مفيش بنود"
                    caption="البنود اللي اتقرأت من الرسالة"
                  />
                </div>

                <aside className="editor">
                  {selected ? (
                    <>
                      <h3>مراجعة البند</h3>
                      <p className="raw-line">«{selected.raw}»</p>
                      <TextField
                        label="اسم الصنف"
                        value={selected.name || ''}
                        onChange={(value) => update('name', value || null)}
                        hint={needsReview(selected, 'name') ? reasonFor(selected, 'name') || undefined : undefined}
                      />
                      <NumberField
                        label="الكمية"
                        value={selected.qty}
                        onChange={(value) => update('qty', value)}
                        decimals={selected.qty !== null && !Number.isInteger(selected.qty) ? 2 : 0}
                        min={0}
                        hint={needsReview(selected, 'qty') ? reasonFor(selected, 'qty') || undefined : undefined}
                      />
                      <Select
                        label="الوحدة"
                        options={unitOptions}
                        value={selected.unit}
                        onChange={(value) => update('unit', value)}
                        placeholder="اختار الوحدة"
                        hint={needsReview(selected, 'unit') ? reasonFor(selected, 'unit') || undefined : undefined}
                      />
                      <NumberField
                        label="سعر الوحدة"
                        value={selected.unitPrice}
                        onChange={(value) => update('unitPrice', value)}
                        decimals={selected.unitPrice !== null && !Number.isInteger(selected.unitPrice) ? 2 : 0}
                        min={0}
                        suffix="جنيه"
                        hint={needsReview(selected, 'unitPrice') ? reasonFor(selected, 'unitPrice') || undefined : undefined}
                      />
                      <p className="editor-total">
                        إجمالي البند:{' '}
                        <b>{selected.qty !== null && selected.unitPrice !== null ? money(selected.qty * selected.unitPrice) : '—'}</b>
                      </p>
                    </>
                  ) : (
                    <p className="hint">اختار بند من الجدول عشان تراجعه.</p>
                  )}
                </aside>
              </div>

              {openReview.length ? (
                <div className="flags">
                  <h3>محتاج عين بشرية ({formatNumber(openReview.length)})</h3>
                  <ul>
                    {openReview.slice(0, 12).map((flag) => {
                      const item = items.find((entry) => entry.id === flag.itemId);
                      const index = item ? items.indexOf(item) + 1 : 0;
                      return (
                        <li key={`${flag.itemId}-${flag.field}`}>
                          <button className="linkish" onClick={() => setSelectedId(flag.itemId)}>
                            بند {formatNumber(index)} · {FIELD_LABELS[flag.field]}
                          </button>
                          <span>{flag.reason}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}

              <div className="row row--between confirm-row">
                <p className="hint">
                  الفاتورة مش بتطلع جاهزة غير لما كل حقل يتأكد. الحقول اللي بتصلّحها بتتحسب كتعديل بشري.
                </p>
                <Button
                  onClick={() => setReviewed(true)}
                  disabled={openReview.length > 0 || items.length === 0}
                  variant={openReview.length ? 'secondary' : 'primary'}
                >
                  خلصت المراجعة
                </Button>
              </div>
            </>
          )}

          {parsed.notes.length ? (
            <div className="notes">
              <h3>كلام مش بند (سيبته زي ما هو)</h3>
              <ul>
                {parsed.notes.map((note: string, index: number) => (
                  <li key={index}>{note}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="card invoice-card" id="invoice">
        <h2 className="no-print">٣. الفاتورة</h2>

        <div className="invoice-settings no-print">
          <TextField label="اسم المحل" value={shopName} onChange={setShopName} />
          <TextField label="اسم المورد" value={supplierName} onChange={setSupplierName} hint="اللي جبت منه الطلبية" />
          <TextField label="رقم الفاتورة" value={invoiceNumber} onChange={setInvoiceNumber} dirMode="ltr" />
          <DateField label="التاريخ" value={invoiceDate} onChange={setInvoiceDate} />
          <label className="check">
            <input type="checkbox" checked={withVat} onChange={(event) => setWithVat(event.target.checked)} />
            <span>ضريبة قيمة مضافة ١٤٪</span>
          </label>
          <Button variant="secondary" onClick={() => window.print()} disabled={!readyToIssue}>
            اطبع الفاتورة
          </Button>
        </div>

        {!readyToIssue ? (
          <p className="warn-box no-print">
            {items.length === 0
              ? 'الفاتورة هتظهر هنا بعد ما تقرا رسالة.'
              : 'الفاتورة لسه مسودة. كمّل الحقول اللي محتاجة مراجعة واضغط «خلصت المراجعة».'}
          </p>
        ) : null}

        <div className={`sheet ${readyToIssue ? '' : 'sheet--draft'}`}>
          {!readyToIssue ? <div className="draft-stamp">مسودة</div> : null}
          <div className="sheet-head">
            <div>
              <div className="sheet-shop">{shopName || 'اسم المحل'}</div>
              <div className="sheet-kind">فاتورة مشتريات</div>
            </div>
            <div className="sheet-meta">
              <div>
                رقم الفاتورة: <span className="num">{invoiceNumber}</span>
              </div>
              <div>{invoiceDate ? formatGregorian(invoiceDate) : '—'}</div>
              <div className="sheet-hijri">{invoiceDate ? formatHijri(invoiceDate) : ''}</div>
            </div>
          </div>

          <div className="sheet-supplier">
            <span>المورد:</span> <b>{supplierName || '—'}</b>
          </div>

          <div className="sheet-table-wrap">
          <table className="sheet-table">
            <thead>
              <tr>
                <th>#</th>
                <th>الصنف</th>
                <th>الكمية</th>
                <th>الوحدة</th>
                <th>سعر الوحدة</th>
                <th>الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id}>
                  <td>{formatNumber(index + 1)}</td>
                  <td className="sheet-name">{item.name || '—'}</td>
                  <td>{item.qty === null ? '—' : formatNumber(item.qty, { maximumFractionDigits: 2 })}</td>
                  <td>{item.unit ? unitLabel(item.unit, item.qty) : '—'}</td>
                  <td>{money(item.unitPrice)}</td>
                  <td>{item.qty !== null && item.unitPrice !== null ? money(item.qty * item.unitPrice) : '—'}</td>
                </tr>
              ))}
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="sheet-empty">
                    مفيش بنود
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          </div>

          <div className="sheet-totals">
            <div>
              <span>المجموع الفرعي</span>
              <b>{money(subtotal)}</b>
            </div>
            {withVat ? (
              <div>
                <span>ضريبة القيمة المضافة ١٤٪</span>
                <b>{money(vat)}</b>
              </div>
            ) : null}
            <div className="sheet-total">
              <span>الإجمالي</span>
              <b>{money(total)}</b>
            </div>
          </div>

          <div className="sheet-foot">
            <span>الأسعار بالجنيه المصري.</span>
            <span>
              {corrections > 0
                ? `اتعملت بعد مراجعة بشرية: اتصلّح فيها ${formatNumber(corrections)} حقل.`
                : 'اتعملت بعد مراجعة بشرية، من غير أي تصحيح.'}
            </span>
          </div>
        </div>
      </section>

      <section className="card no-print">
        <h2>الأرقام</h2>
        <p className="hint">
          الرقم مش من عرض تجريبي. مجموعة رسائل موردين مكتوبة باليد، وكل رسالة معاها بنودها الصح، والتقييم بيقارن
          كل حقل على حدة. الرسائل كلها مكتوبة بإيدي، فالنسبة دي بتقيس المحرّك على كتابة شخص واحد.
        </p>

        <div className="numbers-grid">
          <table className="numbers-table">
            <caption>دقة كل حقل</caption>
            <thead>
              <tr>
                <th>الحقل</th>
                <th>٢٠ رسالة جديدة</th>
                <th>١٢ رسالة صعبة</th>
                <th>الكل ({formatNumber(evalSummary.cases)})</th>
              </tr>
            </thead>
            <tbody>
              {(['name', 'qty', 'unit', 'unitPrice'] as Field[]).map((field) => (
                <tr key={field}>
                  <td>{FIELD_LABELS[field]}</td>
                  <td>{percent(evalSummary.splits.final.fields[field].accuracy)}</td>
                  <td>{percent(evalSummary.splits.hard.fields[field].accuracy)}</td>
                  <td>{percent(evalSummary.splits.all.fields[field].accuracy)}</td>
                </tr>
              ))}
              <tr className="numbers-total">
                <td>الحقول كلها</td>
                <td>{percent(evalSummary.splits.final.overall.accuracy)}</td>
                <td>{percent(evalSummary.splits.hard.overall.accuracy)}</td>
                <td>{percent(evalSummary.splits.all.overall.accuracy)}</td>
              </tr>
            </tbody>
          </table>

          <div className="numbers-side">
            <div className="stat">
              <b>{percent(evalSummary.splits.all.refusals.accuracy)}</b>
              <span>
                من الحقول اللي المفروض تترفض ({formatNumber(evalSummary.splits.all.refusals.correct)} من{' '}
                {formatNumber(evalSummary.splits.all.refusals.total)}) سابت فاضية صح
              </span>
            </div>
            <div className="stat">
              <b>{formatNumber(evalSummary.splits.all.overall.silent)}</b>
              <span>قيمة غلط من غير تحذير في كل المجموعات</span>
            </div>
            <div className="stat">
              <b>{formatNumber(evalSummary.splits.all.overall.caught)}</b>
              <span>قيمة غلط بس متعلّمة للمراجعة، فالبشر بيمسكها</span>
            </div>
          </div>
        </div>

        <h3 className="failures-title">الحالات اللي المحرّك غلط فيها</h3>
        <ul className="failures">
          {evalSummary.failures.slice(0, 10).map((entry: any) => (
            <li key={entry.id}>
              <code>{entry.id}</code>
              <span className="failure-text">{entry.text.replace(/\n/g, ' / ')}</span>
              <span className="failure-why">
                {entry.failures
                  .slice(0, 2)
                  .map(
                    (failure: any) =>
                      `${FIELD_LABELS[failure.field as Field] || 'البنود'}: متوقع ${
                        failure.truth === null ? 'فاضي' : `«${failure.truth}»`
                      } وطلع ${failure.got === null ? 'فاضي' : `«${failure.got}»`}`,
                  )
                  .join(' · ')}
              </span>
            </li>
          ))}
        </ul>
        <p className="hint">
          الحالات دي من المجموعة الصعبة بالذات. مفيش تصليح ليها بعد ما نُشرت الأرقام، عشان الرقم يفضل صادق.
        </p>
      </section>

      <section className="card no-print">
        <h2>إزاي بتشتغل</h2>
        <div className="row">
          <Button variant="secondary" size="sm" onClick={() => setHowOpen(true)}>
            افتح الشرح
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setLimitsOpen(true)}>
            الحدود اللي بتوقف عندها
          </Button>
        </div>
        <ul className="how-list">
          <li>مفيش موديل لغوي ومفيش مفتاح API: المحرّك قواعد ثابتة، فالنتيجة بتتكرر وبتتفسر.</li>
          <li>كل حقل بياخد درجة ثقة من الدليل اللي بنى عليه، والحقل اللي دليله ضعيف بيتعلّم للمراجعة.</li>
          <li>الرسالة بتتقسم بنود، وكل بند بيتقرا لوحده: كمية، وحدة، سعر، واسم.</li>
          <li>الحساب في المتصفح: الرسالة مش بتطلع من الجهاز، وفيه CSP بيمنع أي طلب شبكة.</li>
          <li>الفاتورة مش بتطلع غير بعد ما كل حقل يتأكد، والتعديلات بتتحسب وتتكتب على الفاتورة.</li>
        </ul>
      </section>

      <footer className="footer no-print">
        <span>بنود — مشروع من مشاريع مريم شبل.</span>
        <a href="https://github.com/Mariam899776/supplier-order-invoice">المستودع</a>
      </footer>

      <Dialog open={howOpen} onClose={() => setHowOpen(false)} title="إزاي المحرّك بيقرا الرسالة">
        <ol className="dialog-list">
          <li>
            <b>توحيد النص:</b> الأرقام الهندية بتتحول لاتينية، والتشكيل والتطويل بيتشالوا، وأشكال الألف والياء
            والتاء المربوطة بتتوحد. النص اللي بيتعرض ليك بيفضل زي ما المورد كتبه.
          </li>
          <li>
            <b>تقسيم البنود:</b> سطر جديد، فاصلة، أو «و» قبل رقم أو وحدة. والكلام اللي مش بند (سلام، عنوان، مقدم)
            بيتشال في صندوق لوحده.
          </li>
          <li>
            <b>قراءة البند:</b> سعر بعلامة (بـ / بسعر / @ / جنيه)، كمية مربوطة بوحدة، كمية بالحروف أو كسر، وأرقام
            المواصفات (٢٥ وات / ٣٢ بوصة) بتتشال من الحساب وتفضل في الاسم.
          </li>
          <li>
            <b>درجة الثقة:</b> دليل صريح = عالية، دليل ضعيف = تحت حد المراجعة، وغياب الدليل = الحقل فاضي مع سبب.
          </li>
          <li>
            <b>الرفض:</b> «بـ ٩٥٠ ولا ١٠٠٠؟» أو رقمين من غير علامة سعر = الحقل بيرجع فاضي، مش رقم مخترع.
          </li>
        </ol>
      </Dialog>

      <Dialog open={limitsOpen} onClose={() => setLimitsOpen(false)} title="الحدود اللي بتوقف عندها">
        <ul className="dialog-list">
          <li>رسالة كلام متصل من غير فواصل ولا سطور: البنود بتلخبط، وبيلزمك تقسّمها بنفسك.</li>
          <li>تفريغ فويس نوت طويل فيه حكي كتير: الأرقام بتتوه وسط الكلام.</li>
          <li>سعر بعملة تانية (دولار) بيتقرا كجنيه، فاتأكد من العملة بنفسك.</li>
          <li>خصم بالنسبة المئوية أو ضريبة مكتوبة في الرسالة مش بتتحسب، بتظهر كلام مش بند.</li>
          <li>كمية مكتوبة كنطاق («٣ أو ٤») بتترفض، والوحدة اللي مش في القاموس بتترفض كمان.</li>
          <li>صنفين في بند واحد بيتقرأوا كصنف واحد باسم طويل.</li>
        </ul>
      </Dialog>
    </div>
  );
}
