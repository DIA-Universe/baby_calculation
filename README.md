# 2027년 출생아 정부 지원금 계산기

`index.html` 한 파일로 된 정적 계산기입니다. GitHub Pages로 공개해 블로그에서 링크로 연결합니다.

- 계산 규칙: `index.html`의 `RULES` 상수 (시행령 발표 시 이 숫자만 수정)
- 설계: `docs/superpowers/specs/2026-12-11-birth-support-calculator-design.md`
- 테스트: `node --test tests/calc.test.mjs` (계산 구간만 잘라 검증)

## 육아휴직 급여 계산기 (`parental-leave/`)

- 주소: `https://dia-universe.github.io/baby_calculation/parental-leave/`
- `parental-leave/index.html` 한 파일 + `parental-leave/assets/` 배너 (루트 `assets/`와 같은 그림을 복사해 둠)
- 계산 규칙: `index.html`의 `RULES`·`YEARS` 상수, 날짜마다 그해 기준 자동 적용
- 테스트: `node tests/parental-leave.test.cjs` (계산 구간만 잘라 검산)
- 출산휴가 계산기(`maternity/`)에서 `?wage=만원&start=YYYY-MM-DD`로 넘어오면 미리 채움

## 출산휴가 급여 계산기 (`maternity/`)

- 주소: `https://dia-universe.github.io/baby_calculation/maternity/`
- `maternity/index.html` 한 파일 + `maternity/assets/` 배너 (루트 `assets/`와 같은 그림을 복사해 둠)
- 계산 규칙: `index.html`의 `RULES` 상수, 휴가 날짜마다 그해 기준(상한액·최저임금·보험료율) 자동 적용. 2027 상한 225만 원은 예고안
- 테스트: `node tests/maternity.test.cjs` (계산 구간만 잘라 검산)
- 결과 아래 "이어서 육아휴직 계산하기" 버튼: `../parental-leave/?wage=만원&start=출산휴가 끝난 다음 날`
