import { describe, expect, it } from 'vitest';
import { parseLine, parseMessage, reviewFlags, splitLines, unitLabel, toNumber } from '../src/engine/parse.js';

const one = (text) => parseMessage(text).lines[0];

describe('الأرقام والكميات', () => {
  it('بيقرا الأرقام الهندية', () => {
    expect(one('٣ كراتين شاحن بـ ٤٥٠').qty).toBe(3);
  });

  it('بيقرا الكمية المكتوبة بالحروف', () => {
    expect(one('خمس علب كابل ٤٠ جنيه').qty).toBe(5);
  });

  it('«كرتونة ونص» بتبقى واحدة ونص مش نص', () => {
    expect(one('كرتونة ونص مكواة ٦٥٠').qty).toBe(1.5);
  });

  it('«نص كرتونة» بتبقى نص', () => {
    expect(one('نص كرتونة ريموت بـ ١٥٠').qty).toBe(0.5);
  });

  it('الوحدة من غير رقم بتتقري واحدة', () => {
    const line = one('دستة جراب ٢٤٠');
    expect(line.qty).toBe(1);
    expect(line.unit).toBe('dozen');
  });

  it('toNumber بتفهم الفاصلة العشرية والفاصلة الألفية', () => {
    expect(toNumber('١٫٥')).toBe(1.5);
    expect(toNumber('1,200')).toBe(1200);
  });
});

describe('الأسعار', () => {
  it('بيقرا السعر بعد «بـ»', () => {
    expect(one('٣ كراتين شاحن بـ ٤٥٠').unitPrice).toBe(450);
  });

  it('بيقرا السعر بلاحقة «جنيه»', () => {
    expect(one('٢ علب كابل ١٢٠ جنيه').unitPrice).toBe(120);
  });

  it('بيقرا السعر بعد «@»', () => {
    expect(one('٤ كراتين شاحن @ ١٨٠').unitPrice).toBe(180);
  });

  it('بيقرا «b» اللاتينية كعلامة سعر', () => {
    expect(one('3 carton TWS-F9 b 380').unitPrice).toBe(380);
  });

  it('سعر من رقم فاضي بيتعلّم إن دليله ضعيف', () => {
    const line = one('٢ كرتونة شاحن ٢٥ وات ٤٥٠');
    expect(line.unitPrice).toBe(450);
    expect(line.priceConfidence).toBeLessThan(0.7);
  });
});

describe('الرفض بدل التخمين', () => {
  it('سعر بين رقمين («ولا») بيرجع فاضي مع سبب', () => {
    const line = one('٢ كرتونة سماعة بـ ٩٥٠ ولا ١٠٠٠؟');
    expect(line.unitPrice).toBeNull();
    expect(line.flags.some((flag) => flag.field === 'price' && flag.kind === 'ambiguous')).toBe(true);
  });

  it('رقمين من غير علامة سعر: السعر بيرجع فاضي', () => {
    const line = one('٢ كرتونة سماعة ٩٥٠ ١٠٠٠');
    expect(line.unitPrice).toBeNull();
  });

  it('بند من غير كمية بيتعلّم والكمية بتفضل فاضية', () => {
    const line = one('الكرتونة بـ ٤٥٠');
    expect(line.qty).toBeNull();
    expect(line.flags.some((flag) => flag.field === 'qty')).toBe(true);
  });

  it('بند من غير وحدة بيعلّم الوحدة كتخمين', () => {
    const line = one('وصلات ١٠ ب ٢٥');
    expect(line.unit).toBeNull();
    expect(line.flags.some((flag) => flag.field === 'unit' && flag.kind === 'guessed')).toBe(true);
  });

  it('reviewFlags بترجّع الحقول اللي محتاجة عين بشرية', () => {
    const parsed = parseMessage('٣ كراتين شاحن بـ ٤٥٠\nوصلات ١٠ ب ٢٥');
    const flags = reviewFlags(parsed);
    expect(flags.some((flag) => flag.lineIndex === 1 && flag.field === 'unit')).toBe(true);
    expect(flags.some((flag) => flag.lineIndex === 0)).toBe(false);
  });
});

describe('الاسم والوحدات', () => {
  it('رقم الموديل بيفضل في الاسم ومش بيتقرا كمية', () => {
    const line = one('LG-450 مروحة ٢ بـ ٩٠٠');
    expect(line.qty).toBe(2);
    expect(line.name).toContain('LG-450');
  });

  it('رقم المواصفات (٢٥ وات) بيفضل في الاسم', () => {
    const line = one('٣ كراتين شاحن ٢٥ وات بـ ٤٥٠');
    expect(line.qty).toBe(3);
    expect(line.name).toContain('٢٥ وات');
  });

  it('الاسم بيفضل زي ما المورد كتبه (مش النسخة الموحّدة)', () => {
    expect(one('٣ كراتين شاحن سامسونج ٢٥ وات بـ ٤٥٠').name).toContain('سامسونج');
  });

  it('صيغ الوحدة المختلفة بترجع لنفس الوحدة', () => {
    expect(one('٣ كراتين شاحن بـ ٤٥٠').unit).toBe('carton');
    expect(one('٣ كرتونة شاحن بـ ٤٥٠').unit).toBe('carton');
    expect(one('3 ctn charger b 450').unit).toBe('carton');
  });

  it('unitLabel بيفرّق بين المفرد والجمع', () => {
    expect(unitLabel('carton', 1)).toBe('كرتونة');
    expect(unitLabel('carton', 3)).toBe('كراتين');
  });
});

describe('الرسالة كلها', () => {
  it('بيقسّم البنود على السطور و«و» قبل رقم', () => {
    expect(splitLines('٢ علب كابل ٦٠ و ٣ كراتين شاحن ٤٥٠').length).toBe(2);
  });

  it('الإجمالي المكتوب في الرسالة بيتقرا لوحده', () => {
    const parsed = parseMessage('٣ كراتين شاحن بـ ٤٥٠\nالاجمالي ١٣٥٠');
    expect(parsed.statedTotal).toBe(1350);
    expect(parsed.lines.length).toBe(1);
  });

  it('السلام والكلام اللي مش بند بيتحول لملاحظات', () => {
    const parsed = parseMessage('السلام عليكم\n٣ كراتين شاحن بـ ٤٥٠\nالتوصيل علينا');
    expect(parsed.lines.length).toBe(1);
    expect(parsed.notes.join(' ')).toContain('التوصيل');
  });

  it('رسالة من غير أرقام ولا وحدات مفيش منها بنود', () => {
    expect(parseMessage('بعتلك الطلبية على الصورة').lines.length).toBe(0);
  });
});
