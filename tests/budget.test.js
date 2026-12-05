/*
 * 예산 계산 엔진 테스트 (Node.js 기본 테스트 도구 사용, 설치 필요 없음)
 * 실행: node --test tests/
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Budget = require('../js/budget.js');

// ---------------------------------------------------------------
// 주기 계산
// ---------------------------------------------------------------
test('시작일 21일: 12/5는 11/21~12/20 주기', () => {
  const c = Budget.getCycle('2026-12-05', 21);
  assert.equal(c.start, '2026-11-21');
  assert.equal(c.end, '2026-12-20');
  assert.equal(c.nextStart, '2026-12-21');
  assert.equal(c.totalDays, 30);
});

test('시작일 당일은 새 주기의 첫날 (연도 넘어가는 주기)', () => {
  const c = Budget.getCycle('2026-12-21', 21);
  assert.equal(c.start, '2026-12-21');
  assert.equal(c.end, '2027-01-20');
  assert.equal(c.totalDays, 31);
});

test('시작일 31일: 2월에는 마지막 날(28일)로 처리', () => {
  const c = Budget.getCycle('2027-02-15', 31);
  assert.equal(c.start, '2027-01-31');
  assert.equal(c.nextStart, '2027-02-28');
  assert.equal(c.end, '2027-02-27');

  const c2 = Budget.getCycle('2027-02-28', 31);
  assert.equal(c2.start, '2027-02-28');
  assert.equal(c2.nextStart, '2027-03-31');
});

test('시작일 30일: 윤년 2월 29일', () => {
  const c = Budget.getCycle('2028-02-29', 30);
  assert.equal(c.start, '2028-02-29');
  assert.equal(c.nextStart, '2028-03-30');
});

test('시작일 1일: 12/31은 12/1~12/31 주기', () => {
  const c = Budget.getCycle('2026-12-31', 1);
  assert.equal(c.start, '2026-12-01');
  assert.equal(c.end, '2026-12-31');
  assert.equal(c.nextStart, '2027-01-01');
});

test('이전·다음 주기 이동', () => {
  const c = Budget.getCycle('2026-12-05', 21);
  assert.equal(Budget.prevCycle(c, 21).start, '2026-10-21');
  assert.equal(Budget.nextCycle(c, 21).start, '2026-12-21');
});

// ---------------------------------------------------------------
// 오늘 권장액 (PRD 시나리오 A의 숫자 그대로)
// ---------------------------------------------------------------
const scenarioSnapshot = {
  baseBudget: 1000000,
  fixedExpenses: [{ name: '구독', amount: 50000 }],
  savingsGoal: 100000,
  extraIncomes: [],
};
const tripPlan = [{ name: '부산 여행', date: '2026-12-27', amount: 250000 }];

test('PRD 시나리오 A: 주기 첫날 하루 권장액 19,350원', () => {
  const v = Budget.calcToday({
    startDay: 21,
    snapshot: scenarioSnapshot,
    plans: tripPlan,
    expenses: [],
    today: '2026-12-21',
  });
  assert.equal(v.available, 600000);
  assert.equal(v.remainingDays, 31);
  assert.equal(v.dailyAllowance, 19350);
  assert.equal(v.status, 'ok');
  assert.equal(v.daysToNext, 31);
});

test('PRD 시나리오 A: 3,000원 초과하면 내일 권장액 19,050원 (남은 11일)', () => {
  // 남은 11일, 아침 기준 남은 돈이 19,350 × 11 = 212,850원이 되도록 어제까지 지출을 맞춘다
  const today = '2027-01-10';
  const expenses = [
    { date: '2027-01-09', amount: 600000 - 212850, category: 'food' },
    { date: today, amount: 22350, category: 'food' },
  ];
  const v = Budget.calcToday({ startDay: 21, snapshot: scenarioSnapshot, plans: tripPlan, expenses, today });
  assert.equal(v.remainingDays, 11);
  assert.equal(v.dailyAllowance, 19350);
  assert.equal(v.todayLeft, -3000);
  assert.equal(v.status, 'over');
  assert.equal(v.tomorrowAllowance, 19050);
});

test('오늘 지출을 기록해도 오늘 권장액은 그대로, 남은 금액만 줄어든다', () => {
  const base = { startDay: 21, snapshot: scenarioSnapshot, plans: tripPlan, today: '2026-12-21' };
  const before = Budget.calcToday({ ...base, expenses: [] });
  const after = Budget.calcToday({ ...base, expenses: [{ date: '2026-12-21', amount: 5000, category: 'cafe' }] });
  assert.equal(after.dailyAllowance, before.dailyAllowance);
  assert.equal(after.todayLeft, before.todayLeft - 5000);
});

test('결제 완료된 계획 지출은 두 번 빠지지 않고 초과 판단에서도 제외', () => {
  const v = Budget.calcToday({
    startDay: 21,
    snapshot: scenarioSnapshot,
    plans: tripPlan,
    expenses: [{ date: '2026-12-27', amount: 250000, category: 'leisure', planned: true }],
    today: '2026-12-27',
  });
  assert.equal(v.spentToday, 0);
  assert.equal(v.status, 'ok');
  assert.equal(v.available, 600000);
});

test('지난 주기 지출은 이번 주기 권장액에 영향을 주지 않는다', () => {
  const base = { startDay: 21, snapshot: scenarioSnapshot, plans: [], today: '2026-12-21' };
  const a = Budget.calcToday({ ...base, expenses: [] });
  const b = Budget.calcToday({ ...base, expenses: [{ date: '2026-12-01', amount: 90000, category: 'food' }] });
  assert.equal(a.dailyAllowance, b.dailyAllowance);
});

test('주의 상태: 오늘 남은 금액이 권장액의 30% 이하', () => {
  const v = Budget.calcToday({
    startDay: 21,
    snapshot: scenarioSnapshot,
    plans: tripPlan,
    expenses: [{ date: '2026-12-21', amount: 14000, category: 'food' }], // 남은 5,350원 ≤ 30%
    today: '2026-12-21',
  });
  assert.equal(v.status, 'caution');
});

test('고정지출과 저축이 예산보다 크면 invalid', () => {
  const v = Budget.calcToday({
    startDay: 21,
    snapshot: { baseBudget: 100000, fixedExpenses: [{ amount: 80000 }], savingsGoal: 50000, extraIncomes: [] },
    plans: [],
    expenses: [],
    today: '2026-12-21',
  });
  assert.equal(v.status, 'invalid');
  assert.equal(v.dailyAllowance, 0);
});

test('예산을 이미 다 썼으면 empty, 내일 권장액은 0원', () => {
  const v = Budget.calcToday({
    startDay: 21,
    snapshot: scenarioSnapshot,
    plans: [],
    expenses: [{ date: '2026-12-22', amount: 900000, category: 'shopping' }],
    today: '2026-12-25',
  });
  assert.equal(v.status, 'empty');
  assert.equal(v.dailyAllowance, 0);
  assert.equal(v.tomorrowAllowance, 0);
});

test('주기 마지막 날에는 내일 권장액을 계산하지 않는다', () => {
  const v = Budget.calcToday({ startDay: 21, snapshot: scenarioSnapshot, plans: [], expenses: [], today: '2027-01-20' });
  assert.equal(v.remainingDays, 1);
  assert.equal(v.tomorrowAllowance, null);
  assert.equal(v.daysToNext, 1);
});

test('추가 수입은 쓸 수 있는 돈에 더해진다', () => {
  const v = Budget.calcToday({
    startDay: 21,
    snapshot: { ...scenarioSnapshot, extraIncomes: [{ amount: 100000 }] },
    plans: [],
    expenses: [],
    today: '2026-12-21',
  });
  assert.equal(v.available, 950000);
});

// ---------------------------------------------------------------
// 주기 중간에 처음 시작한 경우 (지금 남아 있는 돈)
// ---------------------------------------------------------------
const openingSnapshot = {
  ...scenarioSnapshot,
  openingBalance: 600000, // 12/5에 설정할 때 통장에 60만 원 남아 있음
  openingDate: '2026-12-05',
};

test('주기 중간 시작: 기본 예산 − 남은 돈을 설정 전에 쓴 돈으로 본다', () => {
  const v = Budget.calcToday({ startDay: 21, snapshot: openingSnapshot, plans: [], expenses: [], today: '2026-12-05' });
  assert.equal(v.hasOpening, true);
  assert.equal(v.spentBeforeSetup, 400000);
  // 쓸 수 있는 돈 850,000 − 설정 전 400,000 = 450,000 ÷ 16일 = 28,125 → 28,120
  assert.equal(v.remainingDays, 16);
  assert.equal(v.dailyAllowance, 28120);
  // 예산 사용률도 설정 전에 쓴 돈을 포함한다 (3%가 아니라 47%)
  assert.equal(Math.round(v.spentRatio * 100), 47);
});

test('남은 돈을 받지 않으면 권장액이 너무 크게 나온다 (고치기 전 문제 재현)', () => {
  const v = Budget.calcToday({ startDay: 21, snapshot: scenarioSnapshot, plans: [], expenses: [], today: '2026-12-05' });
  assert.equal(v.dailyAllowance, 53120);
});

test('설정한 날 이전 기록은 남은 돈에 이미 반영되어 두 번 빼지 않는다', () => {
  const expenses = [
    { date: '2026-12-01', amount: 30000, category: 'food' }, // 설정 전 (깜빡하고 나중에 기록)
    { date: '2026-12-05', amount: 10000, category: 'food' }, // 설정 당일
  ];
  const v = Budget.calcToday({ startDay: 21, snapshot: openingSnapshot, plans: [], expenses, today: '2026-12-06' });
  // 어제까지: 설정 전 400,000 + 12/5 지출 10,000 (12/1 기록은 제외)
  assert.equal(v.spentBefore, 410000);
});

test('다음 주기에는 남은 돈 설정이 적용되지 않는다', () => {
  const v = Budget.calcToday({ startDay: 21, snapshot: openingSnapshot, plans: [], expenses: [], today: '2026-12-21' });
  assert.equal(v.hasOpening, false);
  assert.equal(v.spentBeforeSetup, 0);
});

test('지금 남아 있는 돈 검증: 0원 이상, 기본 예산 이하', () => {
  assert.equal(Budget.validateOpeningBalance(0, 1000000), null);
  assert.equal(Budget.validateOpeningBalance(600000, 1000000), null);
  assert.ok(Budget.validateOpeningBalance('', 1000000));
  assert.ok(Budget.validateOpeningBalance(-1, 1000000));
  assert.ok(Budget.validateOpeningBalance(1200000, 1000000));
});

// ---------------------------------------------------------------
// 입력 검증
// ---------------------------------------------------------------
const today = '2026-12-05';
const ok = { amount: 5000, category: 'food', date: today, memo: '' };

test('정상 지출은 통과', () => {
  assert.equal(Budget.validateExpense(ok, today).ok, true);
});

test('금액: 빈 값, 0, 음수, 소수, 너무 큰 값은 거부', () => {
  for (const amount of ['', 0, -100, 1500.5, 'abc', 200000000]) {
    const r = Budget.validateExpense({ ...ok, amount }, today);
    assert.equal(r.ok, false, '금액 ' + amount);
    assert.ok(r.errors.amount);
  }
});

test('날짜: 미래, 1년보다 오래됨, 없는 날짜는 거부 / 지난 주기는 허용', () => {
  assert.ok(Budget.validateExpense({ ...ok, date: '2026-12-06' }, today).errors.date);
  assert.ok(Budget.validateExpense({ ...ok, date: '2025-12-04' }, today).errors.date);
  assert.ok(Budget.validateExpense({ ...ok, date: '2026-02-30' }, today).errors.date);
  assert.equal(Budget.validateExpense({ ...ok, date: '2026-10-15' }, today).ok, true);
});

test('메모 30자 초과, 없는 카테고리는 거부', () => {
  assert.ok(Budget.validateExpense({ ...ok, memo: 'ㄱ'.repeat(31) }, today).errors.memo);
  assert.ok(Budget.validateExpense({ ...ok, category: 'xxx' }, today).errors.category);
});

test('시작일 검증', () => {
  assert.equal(Budget.validateStartDay(21), null);
  assert.ok(Budget.validateStartDay(0));
  assert.ok(Budget.validateStartDay(32));
  assert.ok(Budget.validateStartDay(''));
  assert.ok(Budget.validateStartDay(1.5));
});
