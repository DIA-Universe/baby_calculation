// 계산 엔진 테스트
// index.html 안의 "// CALC-START" ~ "// CALC-END" 구간만 잘라 평가한다.
// (배포물은 index.html 한 파일이고, 이 테스트는 저장소 안에서만 쓰인다)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const start = html.indexOf('// CALC-START');
const end = html.indexOf('// CALC-END');
assert.ok(start > 0 && end > start, 'CALC 구간 표시가 있어야 함');
const src = html.slice(start, end);
const { calculate, careDays } = new Function(src + '\nreturn { calculate, careDays };')();

// 기본 입력값: 첫째, 일반지역, 가정양육, 수도권
const base = { order: 1, preferred: false, daycare: false, daycareDate: '', legacyRegion: 'metro' };
const A = { retroBonus: 'A', deductScope: 'A', entryBonus: 'A' };
const B = { retroBonus: 'B', deductScope: 'B', entryBonus: 'B' };

test('8월생 첫째 가정양육: 24개월 2,200만 / 13세 4,840만', () => {
  const r = calculate({ ...base, birthDate: '2027-08-10' }, A);
  assert.equal(r.totals.m24.total, 22_000_000);
  assert.equal(r.totals.y13.total, 48_400_000);
  assert.equal(r.settlement, null);
});

test('3월생 첫째 가정양육: 가산금 소급 A 2,200만 / B 2,080만', () => {
  assert.equal(calculate({ ...base, birthDate: '2027-03-15' }, A).totals.m24.total, 22_000_000);
  assert.equal(calculate({ ...base, birthDate: '2027-03-15' }, B).totals.m24.total, 20_800_000);
});

test('5/30생: 출생 월 전액, 60일 마감 7/28, A 2,200만 / B 2,140만', () => {
  const r = calculate({ ...base, birthDate: '2027-05-30' }, A);
  assert.equal(r.deadline, '2027-07-28');
  assert.equal(r.deadlineAfterSwitch, true);
  const may = r.monthsRows[0].items.find((i) => i.key === 'parent');
  assert.equal(may.amount, 1_000_000);
  assert.equal(r.totals.m24.total, 22_000_000);
  assert.equal(calculate({ ...base, birthDate: '2027-05-30' }, B).totals.m24.total, 21_400_000);
});

test('보육일수: 2027년 3월 전체 26일, 12일~말일 17일', () => {
  assert.equal(careDays(2027, 3, 1, 31), 26);
  assert.equal(careDays(2027, 3, 12, 31), 17);
});

test('1/1생 3/12 입소: 3월 부모급여 현금 618,160 / 바우처 381,840', () => {
  const r = calculate({ ...base, birthDate: '2027-01-01', daycare: true, daycareDate: '2027-03-12' }, A);
  const mar = r.monthsRows[2].items.filter((i) => i.key === 'parent');
  const cash = mar.filter((i) => i.form === 'cash').reduce((s, i) => s + i.amount, 0);
  const voucher = mar.filter((i) => i.form === 'voucher').reduce((s, i) => s + i.amount, 0);
  assert.equal(cash, 618_160);
  assert.equal(voucher, 381_840);
});

test('1/1생 4/1 입소: 정산 차감 A와 B의 아이맞이 잔액 차이 = 584,000 × 3', () => {
  const inp = { ...base, birthDate: '2027-01-01', daycare: true, daycareDate: '2027-04-01' };
  const ra = calculate(inp, A);
  const rb = calculate(inp, { ...A, deductScope: 'B' });
  assert.equal(rb.settlement.welcomeRemain - ra.settlement.welcomeRemain, 584_000 * 3);
});

test('경계: 6/30생은 정산 대상, 7/1생은 새 제도만', () => {
  assert.ok(calculate({ ...base, birthDate: '2027-06-30' }, A).settlement);
  assert.equal(calculate({ ...base, birthDate: '2027-07-01' }, A).settlement, null);
  assert.equal(calculate({ ...base, birthDate: '2027-06-30' }, A).totals.m24.total, 22_000_000);
});

test('음수 지급 없음 (여러 조합)', () => {
  for (const d of ['2027-01-01', '2027-02-28', '2027-06-30', '2027-12-31']) {
    for (const order of [1, 2, 3]) {
      for (const sc of [A, B, { ...A, entryBonus: 'C' }]) {
        const r = calculate({ ...base, order, birthDate: d, daycare: true, daycareDate: d }, sc);
        for (const row of r.monthsRows) for (const it of row.items) assert.ok(it.amount >= 0, `${d} ${it.label}`);
      }
    }
  }
});

test('잘못된 입력은 error 반환', () => {
  assert.ok(calculate({ ...base, birthDate: '' }, A).error);
  assert.ok(calculate({ ...base, birthDate: '2026-12-31' }, A).error);
  assert.ok(calculate({ ...base, birthDate: '2027-05-01', daycare: true, daycareDate: '2027-04-01' }, A).error);
});

test('우대지역 셋째: 아이맞이 2,000만, 아동기본수당 월 30만', () => {
  const r = calculate({ ...base, order: 3, preferred: true, birthDate: '2027-09-01' }, A);
  // 2,000만 + 30만×24 + 30만×24
  assert.equal(r.totals.m24.total, 20_000_000 + 300_000 * 24 + 300_000 * 24);
});
