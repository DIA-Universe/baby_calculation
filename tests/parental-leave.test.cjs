// 육아휴직 급여 계산기 검산: node tests/parental-leave.test.cjs
// parental-leave/index.html 안의 "// CALC-START" ~ "// CALC-END" 구간만 잘라 임시 폴더에 calc.js로 만든 뒤 검산한다.
const __fs=require('fs'),__path=require('path'),__os=require('os');
const __html=__fs.readFileSync(__path.join(__dirname,'..','parental-leave','index.html'),'utf8');
const __src=__html.slice(__html.indexOf('\n// CALC-START')+1,__html.indexOf('\n// CALC-END'));
const __tmp=__fs.mkdtempSync(__path.join(__os.tmpdir(),'pl-test-'));
__fs.writeFileSync(__path.join(__tmp,'calc.js'),__src+'\nmodule.exports={calculate,salaryProration,leaveHealthMonths,insuranceOf,YEARS,parseDate,durationBetween,readPrefill};');
process.chdir(__tmp);
const {calculate,durationBetween,parseDate:pd}=require(__path.join(__tmp,'calc.js'));
// 화면은 이제 "휴직 마지막 날"을 받는다. 예전 검산(개월·일)을 그대로 쓰려고 마지막 날로 바꿔 주는 도우미.
// 엔진과 따로 쓴 계산: 시작일의 k개월 뒤 같은 날(없으면 다음 달 1일)의 전날 + d일
function E(start,k,d){
  const [y,mo,day]=start.split('-').map(Number);
  const last=new Date(Date.UTC(y,mo-1+k+1,0)).getUTCDate();
  let b=day<=last?Date.UTC(y,mo-1+k,day):Date.UTC(y,mo-1+k+1,1);
  const e=new Date(b+(d-1)*86400000);
  return e.toISOString().slice(0,10);
}
const m=(n)=>n*10000;
let fails=0;
function eq(name,got,exp){ if(got!==exp){fails++;console.log('FAIL',name,'got',got,'exp',exp);} else console.log('ok  ',name,got);}
// 1. 혼자 12개월, 월급 300 → 250*3+200*3+160*6 = 2310만
let r=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:E('2027-04-10',12,0)},b:null});
eq('solo300x12',r.total,m(2310));
// 2. 혼자 12개월, 월급 180 → 180*6 + 144*6 = 1944
r=calculate({birthDate:'2027-01-10',a:{wage:m(180),start:'2027-04-10',end:E('2027-04-10',12,0)},b:null});
eq('solo180x12',r.total,m(180*6+144*6));
// 3. 하한: 월급 80 → 80*6 + max(70,64)*6 = 480+420=900
r=calculate({birthDate:'2027-01-10',a:{wage:m(80),start:'2027-04-10',end:E('2027-04-10',12,0)},b:null});
eq('floor80',r.total,m(900));
// 4. 혼자 18개월 (배우자 없음) → 12개월까지만 2310, overMonths 6
r=calculate({birthDate:'2027-01-10',a:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',18,0)},b:null});
eq('solo18 capped',r.total,m(2310)); eq('over',r.people[0].overMonths,6);
// 5. 한부모 18개월 월급 500: 300*3+200*3+160*12=900+600+1920=3420
r=calculate({birthDate:'2027-01-10',single:true,a:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',18,0)},b:{wage:m(300),start:'2027-04-10',end:E('2027-04-10',6,0)}});
eq('single18',r.total,m(3420)); eq('single ignores b',r.people.length,1);
// 6. 6+6 최대: 둘 다 월급 500, 6개월씩 → 각 2000, 합 4000
r=calculate({birthDate:'2027-01-10',a:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',6,0)},b:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',6,0)}});
eq('66max',r.total,m(4000)); eq('66 simultaneous later',r.people[0].later,0);
// 7. 기사: 1년6개월 1인 최대 3270, 부부 6+6 결합 7840 (둘 다 18개월)
r=calculate({birthDate:'2027-01-10',a:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',18,0)},b:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',18,0)}});
eq('both18 66',r.total,m(7840)); 
// 8. 기본 예시: 나 300 12개월(4/10), 배우자 350 6개월(10/10)
r=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:E('2027-04-10',12,0)},b:{wage:m(350),start:'2027-10-10',end:E('2027-10-10',6,0)}});
eq('defaultA',r.people[0].total,m(250+250+300+300+300+300+160*6));
eq('defaultA later',r.people[0].later,m(350));
eq('defaultB',r.people[1].total,m(250+250+300+350+350+350));
eq('extended',r.extended,true);
// 9. 엄마 12, 아빠 3 → 공통 3, 엄마 4~6 일반 200
r=calculate({birthDate:'2027-01-10',a:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',12,0)},b:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',3,0)}});
eq('common3 A',r.people[0].total,m(250+250+300+200*3+160*6));
eq('common3 B',r.people[1].total,m(800));
// 10. 18개월 지나 시작 → 6+6 없음
r=calculate({birthDate:'2027-01-10',a:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',6,0)},b:{wage:m(500),start:'2028-07-10',end:E('2028-07-10',6,0)}});
eq('late no66',r.sixSix,false); eq('late total',r.total,m(1350*2));
// 경계: 2028-07-09 시작이면 적용
r=calculate({birthDate:'2027-01-10',a:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',6,0)},b:{wage:m(500),start:'2028-07-09',end:E('2028-07-09',6,0)}});
eq('edge 66',r.sixSix,true);
// 11. 일할: 혼자 300, 1개월 15일 (2027-04-10 시작) → 1개월 250 + 2개월째(05-10~06-09, 31일) 250*15/31
r=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:E('2027-04-10',1,15)},b:null});
eq('partial',r.total,m(250)+Math.floor(2500000*15/31));
// 12. 공통 3개월 10일 (둘 다 3개월10일, 월급 500): 250+250+300+ 350*10/D
r=calculate({birthDate:'2027-01-10',a:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',3,10)},b:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',3,10)}});
// 4개월째: 07-10~08-09 = 31일
eq('common 3m10d',r.people[0].total,m(800)+Math.floor(3500000*10/31));
// 13. 한쪽 3개월10일, 다른 쪽 12개월 → 긴 쪽 4개월째: (350*10 + 200*21)/31
r=calculate({birthDate:'2027-01-10',a:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',12,0)},b:{wage:m(500),start:'2027-04-10',end:E('2027-04-10',3,10)}});
eq('mixed month4',r.people[0].rows[3].amount,Math.floor((3500000*10+2000000*21)/31));
// 14. 1월 31일 시작 월말 처리
r=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-01-31',end:E('2027-01-31',2,0)},b:null});
console.log(r.people[0].rows.map(x=>x.from+'~'+x.to+' '+x.D));
// 15. 30일 미만 오류는 months>=1이라 없음; 배우자 3개월 미만 → 12개월 제한
r=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:E('2027-04-10',15,0)},b:{wage:m(300),start:'2027-04-10',end:E('2027-04-10',2,20)}});
eq('not ext',r.extended,false); eq('A over',r.people[0].overMonths,3);
console.log('fails',fails);
// ===== 추가 검산: 일할·4대보험·연도 =====
{
const {salaryProration,leaveHealthMonths,insuranceOf,YEARS,parseDate}=require(__path.join(__tmp,'calc.js'));
// 4/10 시작 ~ 다음해 4/9 끝(12개월): 앞쪽 4월 9일치, 복직 4/10 → 4월 21일치
let sp=salaryProration(m(300),parseDate('2027-04-10'),parseDate('2028-04-09'));
eq('before days',sp.before.days,9); eq('before amt',sp.before.amount,Math.floor(3000000*9/30));
eq('after days',sp.after.days,21); eq('after amt',sp.after.amount,Math.floor(3000000*21/30));
// 1일 시작·말일 끝 → 일할 없음
sp=salaryProration(m(300),parseDate('2027-03-01'),parseDate('2027-08-31'));
eq('no before',sp.before,null); eq('no after',sp.after,null);
// 건보 휴직 달: 4/10~다음해 4/9 → 5/1..4/1 = 12달
eq('health months 12',leaveHealthMonths(parseDate('2027-04-10'),parseDate('2028-04-09')),12);
// 3/1~8/31 → 3/1..8/1 = 6달
eq('health months from 1st',leaveHealthMonths(parseDate('2027-03-01'),parseDate('2027-08-31')),6);
// 3/15~4/14 (1개월) → 4/1 1달
eq('health months 1',leaveHealthMonths(parseDate('2027-03-15'),parseDate('2027-04-14')),1);
// 보험: 300만, 2027 → 연금 150000, 건강 107850, 장기요양 floor10(107850*0.139)=14990, 고용 27000
let ins=insuranceOf(m(300),YEARS[2027]);
eq('pension27',ins.usual.pension,150000); eq('health27',ins.usual.health,107850);
eq('ltc27',ins.usual.ltc,Math.floor(107850*0.139/10)*10); eq('employ27',ins.usual.employ,27000);
eq('leave27',ins.leave.total,16170+Math.floor(16170*0.139/10)*10);
ins=insuranceOf(m(300),YEARS[2026]);
eq('pension26',ins.usual.pension,142500); eq('leave26',ins.leave.total,10080+Math.floor(10080*0.1314/10)*10);
// 연금 상한: 800만 → 659만×5%
eq('pension cap',insuranceOf(m(800),YEARS[2027]).usual.pension,329500);
// 날짜별 연도 자동 적용: 2026-11-10 시작 6개월 (해가 바뀜). 급여 규칙은 두 해 같음 → 1350만
let rx=calculate({birthDate:'2026-10-01',a:{wage:m(300),start:'2026-11-10',end:E('2026-11-10',6,0)},b:null});
eq('cross-year total',rx.total,m(1350));
eq('row2 years',rx.people[0].rows[1].years.join(','),'2026,2027');
// 건보: 12/1(2026)=11,400 + 2027년 1~5월 5달×18,410
eq('cross-year health',rx.people[0].healthLater,11400+5*18410);
eq('cross-year health unconfirmed',rx.people[0].healthUnconfirmed,true);
eq('no unconfirmed benefit',rx.unconfirmed,false);
// 2028년으로 넘어가면 미확정 표시
let r28=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:E('2027-04-10',12,0)},b:null});
eq('2028 unconfirmed',r28.unconfirmed,true); eq('2028 last row',r28.people[0].rows[11].unconfirmed,true);
eq('healthLater 2027-28',r28.people[0].healthLater,12*(16170+2240));
// 최저임금: 시작한 해 기준
eq('min26 210',calculate({birthDate:'2026-10-01',a:{wage:m(210),start:'2026-11-10',end:E('2026-11-10',6,0)},b:null}).people[0].belowMinWage,true);
eq('min26 220',calculate({birthDate:'2026-10-01',a:{wage:m(220),start:'2026-11-10',end:E('2026-11-10',6,0)},b:null}).people[0].belowMinWage,false);
eq('min27 220',calculate({birthDate:'2027-01-10',a:{wage:m(220),start:'2027-04-10',end:E('2027-04-10',6,0)},b:null}).people[0].belowMinWage,true);
eq('belowMin',calculate({year:2027,birthDate:'2027-01-10',a:{wage:m(200),start:'2027-04-10',end:E('2027-04-10',12,0)},b:null}).people[0].belowMinWage,true);
// 말일 경계: 2027-01-31 ~ 2027-03-31 (2개월 1일), 복직 4/1 → after null, before 30일치
sp=calculate({year:2027,birthDate:'2027-01-10',a:{wage:m(310),start:'2027-01-31',end:'2027-03-31'},b:null}).people[0].salary;
eq('jan31 before',sp.before.days,30); eq('jan31 after',sp.after,null);
}
// 연도 나누기 장치 검산: 2027년 1~3개월 상한을 300만으로 바꾼 가짜 규칙으로 계산
{
const fs=require('fs');
let src=fs.readFileSync('./calc.js','utf8').replace("const benefitRules = (y) => RULES;",
  "const R27={...RULES,general:[{upTo:3,rate:1.0,cap:3_000_000},...RULES.general.slice(1)]}; const benefitRules = (y) => (y>=2027?R27:RULES);");
fs.writeFileSync('./calc2.js',src);
const c2=require(__path.join(__tmp,'calc2.js'));
// 월급 400, 2026-12-10 시작: 1개월째 12/10~1/9 = 31일 중 2026 22일(250만), 2027 9일(300만)
let q=c2.calculate({birthDate:'2026-10-01',a:{wage:m(400),start:'2026-12-10',end:E('2026-12-10',2,0)},b:null});
eq('split month1',q.people[0].rows[0].amount,Math.floor((2500000*22+3000000*9)/31));
eq('split month2 all 2027',q.people[0].rows[1].amount,3000000);
}
// ── 휴직 마지막 날 입력 검산 (날짜를 글자 그대로 넣어서 확인) ──
{
const D=(a,b)=>{const x=durationBetween(pd(a),pd(b));return x?`${x.m}m${x.d}d/${x.totalDays}`:'null';};
eq('dur 12개월',D('2027-04-10','2028-04-09'),'12m0d/366');
eq('dur 3개월 15일',D('2027-04-10','2027-07-24'),'3m15d/106');
eq('dur 1/31~2/28 = 1개월',D('2027-01-31','2027-02-28'),'1m0d/29');
eq('dur 30일',D('2027-03-01','2027-03-30'),'0m30d/30');
eq('dur 하루',D('2027-03-01','2027-03-01'),'0m1d/1');
eq('dur 거꾸로',D('2027-03-02','2027-03-01'),'null');
eq('E helper 12m',E('2027-04-10',12,0),'2028-04-09');
eq('E helper 6m',E('2027-10-10',6,0),'2028-04-09');
// 마지막 날로 넣은 결과 = 예전 12개월 결과(2310만)
eq('end=12개월',calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:'2028-04-09'},b:null}).total,m(2310));
// 3개월 15일: 250*3 + 200*15/31
let q=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:'2027-07-24'},b:null});
eq('3m15d rows',q.people[0].rows.length,4); eq('3m15d last',q.people[0].rows[3].amount,Math.floor(2000000*15/31));
// 30일 미만(1/31~2/28 = 29일)은 급여 대상 아님, 30일은 대상
eq('29일 오류',/30일 이상/.test(calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-01-31',end:'2027-02-28'},b:null}).error||''),true);
eq('30일 OK',calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-03-01',end:'2027-03-30'},b:null}).total,Math.floor(2500000*30/31));
eq('거꾸로 오류',/빨라요/.test(calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-03-02',end:'2027-03-01'},b:null}).error||''),true);
eq('빈 마지막 날',/마지막 날/.test(calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-03-02',end:''},b:null}).error||''),true);
// 화면 기본값(나 4/10~2028-04-09, 배우자 10/10~2028-04-09)은 예전 기본 예시와 같아야 함
q=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:'2028-04-09'},b:{wage:m(350),start:'2027-10-10',end:'2028-04-09'}});
eq('default end A',q.people[0].total,m(250+250+300+300+300+300+160*6)); eq('default end B',q.people[1].total,m(250+250+300+350+350+350));
}
// ── 출산휴가 계산기에서 넘어온 주소 값 (?wage=만원&start=날짜) ──
{
const {readPrefill}=require(__path.join(__tmp,'calc.js'));
const P=(q)=>JSON.stringify(readPrefill(q));
eq('prefill ok',P('?wage=300&start=2027-06-15'),'{"wage":300,"start":"2027-06-15","end":"2028-06-14"}');
eq('prefill 1/31 → 1년',P('?start=2027-01-31'),'{"wage":null,"start":"2027-01-31","end":"2028-01-30"}');
eq('prefill 2/29 → 1년',P('?start=2028-02-29'),'{"wage":null,"start":"2028-02-29","end":"2029-02-28"}');
eq('prefill 소수 월급',P('?wage=312.5'),'{"wage":312.5,"start":null,"end":null}');
eq('prefill 원 단위 큰 수 버림',P('?wage=3000000&start=2027-02-30'),'{"wage":null,"start":null,"end":null}');
eq('prefill 글자 버림',P('?wage=abc&start=hello'),'{"wage":null,"start":null,"end":null}');
eq('prefill 범위 밖',P('?wage=5&start=1999-01-01'),'{"wage":null,"start":null,"end":null}');
eq('prefill 빈 주소',P(''),'{"wage":null,"start":null,"end":null}');
// 넘어온 값으로 바로 계산: 월급 300, 2027-06-15부터 1년 = 2310만
const pre=readPrefill('?wage=300&start=2027-06-15');
eq('prefill → 계산',calculate({birthDate:'2027-01-10',a:{wage:m(pre.wage),start:pre.start,end:pre.end},b:null}).total,m(2310));
}
// ── 회사가 휴직 중 따로 주는 돈 (시행령 제98조: 회사 돈 + 급여 > 통상임금이면 넘는 만큼 감액) ──
{
// 월급 300, 회사 100/월, 12개월: 1~3개월 250+100=350 → 50씩 깎여 200, 4~6개월 200+100=300 그대로, 7개월~ 160
let q=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:'2028-04-09',company:m(100)},b:null});
eq('company100 total',q.total,m(200*6+160*6)); eq('company100 cut',q.people[0].companyCut,m(150));
eq('company100 row1',q.people[0].rows[0].amount,m(200)); eq('company100 row1 cut',q.people[0].rows[0].cut,m(50));
// 회사 돈이 월급보다 많으면 급여 0원 (하한 70만 원도 안 지켜짐)
q=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:'2028-04-09',company:m(400)},b:null});
eq('company400 total 0',q.total,0);
// 회사 돈 0이면 원래대로
q=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:'2028-04-09',company:0},b:null});
eq('company0',q.total,m(2310)); eq('company0 cut',q.people[0].companyCut,0);
// 짧은 마지막 칸(15일/31일): 통상임금·회사 돈도 15/31로 → 200*15/31 + 100*15/31 ≤ 300*15/31 이라 안 깎임
q=calculate({birthDate:'2027-01-10',a:{wage:m(300),start:'2027-04-10',end:'2027-07-24',company:m(100)},b:null});
eq('partial company last',q.people[0].rows[3].amount,Math.floor(2000000*15/31)); eq('partial company last cut',q.people[0].rows[3].cut,0);
// 6+6 + 회사 돈: 둘 다 500·6개월, 나만 회사 200 → 내 상한 250,250,300,350,400,450 중 300 넘는 몫이 깎임
q=calculate({birthDate:'2027-01-10',a:{wage:m(500),start:'2027-04-10',end:'2027-10-09',company:m(200)},b:{wage:m(500),start:'2027-04-10',end:'2027-10-09'}});
eq('66 company A',q.people[0].total,m(250+250+300*4)); eq('66 company cut',q.people[0].companyCut,m(50+100+150));
eq('66 company B 그대로',q.people[1].total,m(2000));
}
console.log(fails?`\n${fails} FAILED`:'\nALL PASS'); if(fails) process.exitCode=1;
