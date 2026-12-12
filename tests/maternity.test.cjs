// 출산휴가 급여 계산기 검산: node tests/maternity.test.cjs
// maternity/index.html 안의 "// CALC-START" ~ "// CALC-END" 구간(계산 엔진)만 잘라 임시 폴더에 calc.js로 만든 뒤 검산한다.
// 기대값은 고용24·찾기쉬운생활법령 기준으로 손으로 계산한 값 (2026 상한 220만, 2027 상한 225만 예고안=A / 220만 유지=B).
const fs = require('fs'), path = require('path'), os = require('os');
const html = fs.readFileSync(path.join(__dirname, '..', 'maternity', 'index.html'), 'utf8');
const src = html.slice(html.indexOf('\n// CALC-START') + 1, html.indexOf('\n// CALC-END'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mat-test-'));
fs.writeFileSync(path.join(tmp, 'calc.js'), src + '\nmodule.exports={calculate,calcDad};');
const { calculate } = require(path.join(tmp, 'calc.js'));

let fails = 0;
function eq(name, got, exp) {
  if (got !== exp) { fails++; console.log('FAIL', name, 'got', got, 'exp', exp); } else console.log('ok  ', name, got);
}
// [이름, 입력, 기대 합계, 기대 회사 몫, 기대 고용보험 몫]
const cases = [
  // 월급 300만, 중소기업, 2027: 앞 60일 300만씩(나라 225 + 회사 75), 뒤 30일 나라 225만 → 825만
  ['300만 중소 2027 A', { wage: 3e6, startDate: '2027-03-02', company: 'priority', kind: 'single', capScenario: 'A' }, 8250000, 1500000, 6750000],
  // 대기업: 앞 60일 회사 600만, 뒤 30일 나라 225만
  ['300만 대기업 2027 A', { wage: 3e6, startDate: '2027-03-02', company: 'large', kind: 'single', capScenario: 'A' }, 8250000, 6000000, 2250000],
  // 2027 상한 220만 유지(B)면 최저임금 하한 2,236,300원이 상한보다 커서 하한 적용
  ['300만 중소 2027 B', { wage: 3e6, startDate: '2027-03-02', company: 'priority', kind: 'single', capScenario: 'B' }, 8236300, 1527400, 6708900],
  // 월급이 최저임금보다 낮으면 최저임금(2,236,300원)으로 계산, 회사 몫 0
  ['200만 최저임금 이하', { wage: 2e6, startDate: '2027-03-02', company: 'priority', kind: 'single', capScenario: 'A' }, 6708900, 0, 6708900],
  // 미숙아 100일, 대기업 2026: 뒤 40일 나라 = 220만 × 40/30 → 2,933,330원(10원 미만 버림)
  ['500만 대기업 미숙아 2026', { wage: 5e6, startDate: '2026-03-01', company: 'large', kind: 'preterm', capScenario: 'A' }, 12933330, 10000000, 2933330],
  // 쌍둥이 120일, 중소 2026: 나라 220만 × 4 = 880만(생활법령 상한과 같음)
  ['500만 중소 쌍둥이 2026', { wage: 5e6, startDate: '2026-03-01', company: 'priority', kind: 'multi', capScenario: 'A' }, 15800000, 7000000, 8800000],
  // 2026-11 → 2027 걸침: 날짜마다 그해 상한 적용
  ['400만 중소 2026~2027 걸침', { wage: 4e6, startDate: '2026-11-15', company: 'priority', kind: 'single', capScenario: 'A' }, 10250000, 3578340, 6671660],
];
for (const [n, i, total, co, gov] of cases) {
  const r = calculate(i);
  eq(n + ' 합계', r.totals.total, total);
  eq(n + ' 회사', r.totals.co, co);
  eq(n + ' 나라', r.totals.gov, gov);
  // 달별 휴가 돈 합계가 30일 장부 합계와 같아야 함(반올림 몇십 원 허용)
  const monthSum = r.months.reduce((a, m) => a + m.coLeave + m.gov, 0);
  if (Math.abs(monthSum - r.totals.total) > 100) { fails++; console.log('FAIL', n, '달별 합계', monthSum, '≠', r.totals.total); }
}
// 잘못된 날짜는 오류 메시지
eq('범위 밖 날짜', typeof calculate({ wage: 3e6, startDate: '2028-01-01', company: 'priority', kind: 'single', capScenario: 'A' }).error, 'string');
console.log(fails ? `\n${fails}건 실패` : '\n모두 통과');
process.exit(fails ? 1 : 0);
