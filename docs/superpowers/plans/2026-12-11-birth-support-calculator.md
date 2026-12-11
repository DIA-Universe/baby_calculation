# 2027 출생아 지원금 계산기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 블로그 독자가 출생일·순위·토글만 넣으면 2027년 출생아 정부 지원금의 월별 지급표·정산·총액을 보는 정적 페이지.

**Architecture:** `index.html` 한 파일. 계산 로직은 `// CALC-START` ~ `// CALC-END` 사이 순수 함수로 두고, Node 테스트가 이 구간만 잘라 평가한다. UI는 같은 파일의 별도 스크립트가 `calculate()`를 호출해 렌더링.

**Tech Stack:** HTML/CSS/바닐라 JS, Node 22 내장 `node:test`(테스트 전용, 배포물 아님).

**Spec:** `docs/superpowers/specs/2026-12-11-birth-support-calculator-design.md`

## Global Constraints
- 외부 라이브러리·CDN·서버 없음. 금액은 원 단위 정수.
- 모든 금액·날짜 규칙은 `RULES` 상수 하나에 모음.
- 기준일 "2026-12-03 국회 예산 확정 보도 기준", 문의 129, 각 항목 확정/추정 배지 표시.
- 일할 계산: 일요일·공휴일 제외 보육일수 비율, 10원 미만 절삭.

## Review Focus
- 출생일이 2027년 밖이거나 비어 있음 → 계산하지 않고 안내 문구.
- 입소일이 출생일보다 이르거나 24개월 이후 → 안내 문구, 가산금은 입소일이 24개월 이후면 영향 없음.
- 6월 30일생(정산까지 1개월)과 7월 1일생의 경계.
- 1월 1일생 정산 차감액이 아이맞이 회차 합을 넘지 않는지(음수 지급 금지).
- 월말 출생(5/30)의 출생 월 전액·60일 마감일이 7월로 넘어가는 경우.

---

### Task 1: 계산 엔진 (`calculate`)

**Files:** Create `index.html`(CALC 구간), `tests/calc.test.mjs`

**Interfaces — Produces:**
- `calculate(input, scenario) -> { error?, monthsRows:[{idx, ym:'YYYY-MM', items:[{key,label,amount,form:'cash'|'gift'|'voucher'|'tbd',note}]}], totals:{m24:{cash,gift,voucher,tbd,total}, y13:{...}}, settlement|null, deadline:'YYYY-MM-DD', deadlineAfterSwitch:bool }`
- `input = {birthDate, order:1|2|3, preferred:bool, daycare:bool, daycareDate, legacyRegion:'metro'|'nonmetro'|'pref'|'special'}`
- `scenario = {retroBonus:'A'|'B', deductScope:'A'|'B', entryBonus:'A'|'B'|'C'}`
- `careDays(y,m,fromDay,toDay) -> int` (일요일·공휴일 제외)

- [ ] Step 1: 테스트 작성 — 설계 문서 예시 값 고정
  - 8월생·첫째·가정: m24.total 22,000,000 / y13.total 48,400,000
  - 3월생·첫째·가정·A: m24 22,000,000, B: 20,800,000
  - 5/30생: deadline '2027-07-28', deadlineAfterSwitch true, A 22,000,000 / B 21,400,000
  - careDays(2027,3,12,31)=17, careDays(2027,3,1,31)=26
  - 1/1생·3/12 입소: 3월 부모급여 cash 618,160 / voucher 381,840
  - 1/1생·4/1 입소·deductScope A/B의 아이맞이 잔액 차이 = 584,000×3
  - 모든 item.amount ≥ 0
- [ ] Step 2: `node --test tests/` 실패 확인
- [ ] Step 3: 구현 (회차 차감은 앞 회차부터, 7월 이전 회차 잔액은 7월에 합산)
- [ ] Step 4: `node --test tests/` 통과
- [ ] Step 5: 커밋

### Task 2: 화면 (입력·토글·결과·기준·FAQ)

**Files:** Modify `index.html`

- [ ] Step 1: 입력부 — 출생일, 순위 버튼 3개, 우대지역 토글, 어린이집 토글(+입소일), 상반기생만 지역 선택, 시나리오 토글
- [ ] Step 2: 결과부 — 요약 카드, 정산 상자(계산식), 시나리오별 영향(항목 하나씩 뒤집었을 때 차액), 24개월 월별표 + 이후 연 단위 요약
- [ ] Step 3: 계산 기준·FAQ·출처·면책, OG 메타태그
- [ ] Step 4: Playwright로 모바일·데스크톱 스크린샷 확인, 콘솔 오류 0
- [ ] Step 5: 커밋·푸시
