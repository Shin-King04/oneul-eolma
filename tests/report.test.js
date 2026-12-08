/*
 * 리포트 계산 테스트 (F11 주기 리포트, F13 소비 습관 아바타)
 * 실행: node --test tests/
 *
 * 기준 상황: 돈 받는 날 1일 → 11/1~11/30 주기(30일), 오늘 11/10 (10일째)
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Budget = require('../js/budget.js');
const ReportCalc = require('../js/report-calc.js');

const TODAY = '2026-11-10';
const cycle = Budget.getCycle(TODAY, 1);
const october = Budget.prevCycle(cycle, 1);

const expenses = [
  { id: 'e1', date: '2026-11-01', amount: 10000, category: 'food', memo: '점심' },
  { id: 'e2', date: '2026-11-02', amount: 20000, category: 'food', memo: '배달 야식' },
  { id: 'e3', date: '2026-11-03', amount: 5000, category: 'cafe', memo: '' },
  // 계획 지출 결제분 (KTX): 처음부터 예산에서 빼 둔 돈
  { id: 'e4', date: '2026-11-05', amount: 60000, category: 'transport', memo: 'KTX', planned: true, planId: 'p1' },
  // 오늘 이후 날짜 기록은 리포트에서 보지 않는다
  { id: 'e5', date: '2026-11-12', amount: 9990, category: 'food', memo: '' },
  // 지난 주기 (10월)
  { id: 'o1', date: '2026-10-01', amount: 8000, category: 'food', memo: '' },
  { id: 'o2', date: '2026-10-03', amount: 12000, category: 'cafe', memo: '' },
  { id: 'o3', date: '2026-10-20', amount: 30000, category: 'shopping', memo: '' },
];
const plans = [{ id: 'p1', name: 'KTX', amount: 60000, category: 'transport', date: '2026-11-07', paid: true, paidDate: '2026-11-05' }];
// 쓸 수 있는 돈 = 600,000 − 30,000(고정) − 60,000(저축) − 60,000(계획) = 450,000
const snapshot = { baseBudget: 600000, fixedExpenses: [{ amount: 30000 }], savingsGoal: 60000, extraIncomes: [] };

function report(snap = snapshot, list = expenses) {
  return ReportCalc.cycleReport({ cycle, snapshot: snap, expenses: list, plans, today: TODAY });
}

// ---------------------------------------------------------------
// 주기 리포트 (F11)
// ---------------------------------------------------------------
test('쓴 돈 합계는 계획 지출 포함, 하루 평균은 계획 지출 제외', () => {
  const r = report();
  assert.equal(r.isCurrent, true);
  assert.equal(r.daysElapsed, 10);
  assert.equal(r.total, 95000);
  assert.equal(r.plannedPaid, 60000);
  assert.equal(r.variableTotal, 35000);
  assert.equal(r.dailyAverage, 3500);
});

test('카테고리별 합계는 많이 쓴 순서, 계획 지출 결제분도 포함', () => {
  const r = report();
  assert.deepEqual(
    r.byCategory.map((c) => [c.id, c.amount, c.planned]),
    [
      ['transport', 60000, 60000],
      ['food', 30000, 0],
      ['cafe', 5000, 0],
    ]
  );
  assert.equal(Math.round(r.byCategory[1].share * 100), 32); // 30,000 ÷ 95,000
});

test('일별 지출은 주기 전체 날짜, 계획 지출 제외, 오늘 이후는 future', () => {
  const r = report();
  assert.equal(r.daily.length, 30);
  assert.equal(r.daily[1].amount, 20000);
  assert.equal(r.daily[4].amount, 0); // 11/5 KTX는 계획 지출이라 빠진다
  assert.equal(r.daily[9].future, false); // 오늘
  assert.equal(r.daily[11].future, true);
  assert.equal(r.daily[11].amount, 0); // 미래 날짜 기록은 세지 않는다
});

test('예산 대비 사용: 홈 화면 계산과 같은 기준', () => {
  const b = report().budget;
  assert.equal(b.available, 450000);
  assert.equal(b.spent, 35000);
  assert.equal(b.left, 415000);
  assert.equal(b.dailyBudget, 15000);
  // 지금까지 지났어야 할 예산 = 450,000 × 10/30 = 150,000 → 35,000 ÷ 150,000
  assert.equal(Math.round(b.paceRatio * 100), 23);

  // 같은 데이터를 홈 화면 계산 엔진에 넣으면 쓴 돈이 같아야 한다
  const v = Budget.calcToday({ startDay: 1, snapshot, expenses, plans, today: TODAY });
  assert.equal(v.spentTotal, b.spent);
  assert.equal(v.available, b.available);
});

test('주기 중간에 시작: 설정 전에 쓴 돈은 더하고, 설정 전 날짜 기록은 두 번 세지 않는다', () => {
  const snap = { ...snapshot, openingBalance: 400000, openingDate: '2026-11-03' };
  const b = report(snap).budget;
  assert.equal(b.spentBeforeSetup, 200000);
  assert.equal(b.spent, 205000); // 200,000 + 11/3 카페 5,000
});

test('서비스를 쓰기 전 주기(보관본 없음)는 예산 비교 없이 지출만', () => {
  const r = report(null);
  assert.equal(r.budget, null);
  assert.equal(r.total, 95000);
});

test('지난 주기는 주기 마지막 날까지 전부 본다', () => {
  const r = ReportCalc.cycleReport({ cycle: october, snapshot: null, expenses, plans, today: TODAY });
  assert.equal(r.isCurrent, false);
  assert.equal(r.daysElapsed, 31);
  assert.equal(r.total, 50000);
  assert.equal(r.daily.every((d) => !d.future), true);
});

// ---------------------------------------------------------------
// 지난 주기와 비교
// ---------------------------------------------------------------
test('진행 중인 주기는 지난 주기의 같은 일수(10일)와 비교, 계획 지출 제외', () => {
  const c = ReportCalc.compareWithPrevious({ cycle, startDay: 1, expenses, today: TODAY });
  assert.equal(c.partial, true);
  assert.equal(c.prevLast, '2026-10-10');
  assert.equal(c.curTotal, 35000);
  assert.equal(c.prevTotal, 20000); // 10/20 쇼핑은 같은 기간 밖이라 빠진다
  assert.equal(c.diff, 15000);
  assert.deepEqual(
    c.categories.map((x) => [x.id, x.diff]),
    [
      ['food', 22000],
      ['cafe', -7000],
    ]
  );
});

test('지난 주기 기록이 없으면 hasPrevData가 false', () => {
  const c = ReportCalc.compareWithPrevious({ cycle, startDay: 1, expenses: expenses.slice(0, 5), today: TODAY });
  assert.equal(c.hasPrevData, false);
});

// ---------------------------------------------------------------
// 소비 습관 아바타 (F13)
// ---------------------------------------------------------------
test('첫 주기(지난 주기 없음): 가장 많이 쓴 식비, 배달 30% 이상이면 배달왕 (계획 지출 KTX는 제외)', () => {
  const a = ReportCalc.makeAvatar(report(null), expenses, null);
  assert.equal(a.reason, 'top');
  assert.equal(a.title, '배달왕');
  assert.deepEqual(a.props, ['🍔', '🍕', '🛵']);
  assert.equal(a.pick.id, 'food');
  assert.equal(Math.round(a.pick.share * 100), 86); // 30,000 ÷ 35,000
  assert.equal(a.mood, null); // 예산을 모르는 주기
  assert.equal(a.character, '🧑‍🎓');
});

test('배달 비율이 낮으면 식비 기본 칭호', () => {
  const list = expenses.map((e) => (e.id === 'e2' ? { ...e, memo: '학식', amount: 2000 } : e));
  const a = ReportCalc.makeAvatar(report(null, list), list, null);
  assert.equal(a.title, '맛집 탐험가');
});

// 비중 비교용 데이터: 이번 주기 식비 60,000·카페 30,000 / 지난 주기 식비 80,000·카페 10,000
function shareCase(cafeNow, cafeThen) {
  return [
    { id: 'a1', date: '2026-11-02', amount: 60000, category: 'food', memo: '' },
    { id: 'a2', date: '2026-11-03', amount: cafeNow, category: 'cafe', memo: '' },
    { id: 'b1', date: '2026-10-02', amount: 80000, category: 'food', memo: '' },
    { id: 'b2', date: '2026-10-03', amount: cafeThen, category: 'cafe', memo: '' },
  ];
}

test('식비가 1등이어도 지난 주기보다 비중이 가장 많이 늘어난 카페를 고른다', () => {
  const list = shareCase(30000, 10000); // 카페 비중 11% → 33%
  const a = ReportCalc.makeAvatar(report(null, list), list, october);
  assert.equal(a.reason, 'rise');
  assert.equal(a.title, '카페 단골');
  assert.equal(a.topCategory.id, 'food');
  assert.equal(a.description, '☕ 카페·간식 비중이 지난 주기보다 늘었어요 (11% → 33%)');
});

test('5%p 이상 늘어난 카테고리가 없으면 가장 많이 쓴 카테고리', () => {
  const list = shareCase(28000, 33000); // 카페 비중 29% → 32% (3%p)
  const a = ReportCalc.makeAvatar(report(null, list), list, october);
  assert.equal(a.reason, 'top');
  assert.equal(a.title, '맛집 탐험가');
});

// 예산 페이스에 맞춰 쓸 수 있는 돈을 정하는 보관본 (계획 지출 60,000원이 빠진 뒤의 금액 = available)
const paceSnap = (available) => ({ baseBudget: available + 60000, fixedExpenses: [], savingsGoal: 0, extraIncomes: [] });

test('표정: 페이스 80% 이하 😎 + "알뜰한" 칭호, 지갑 💰', () => {
  const a = ReportCalc.makeAvatar(report(), expenses, null); // 페이스 23%
  assert.equal(a.character, '😎');
  assert.equal(a.title, '알뜰한 배달왕');
  assert.equal(a.mood.wallet, '💰');
  assert.equal(a.mood.label, '여유 있게 쓰는 중');
});

test('표정: 100% 이하 🙂, 120% 이하 😅, 넘으면 🥲 👛', () => {
  // 10일째에 35,000원 사용. 페이스 = 35,000 ÷ (쓸 수 있는 돈 × 10/30)
  assert.equal(ReportCalc.makeAvatar(report(paceSnap(116700)), expenses, null).character, '🙂'); // 90%
  const tight = ReportCalc.makeAvatar(report(paceSnap(95500)), expenses, null); // 110%
  assert.equal(tight.character, '😅');
  assert.equal(tight.mood.wallet, '👛');
  assert.equal(tight.title, '배달왕');
  const over = ReportCalc.makeAvatar(report(paceSnap(40000)), expenses, null); // 262%
  assert.equal(over.character, '🥲');
  assert.equal(over.mood.label, '지갑이 빨리 비어 가요');
});

test('끝난 주기는 결과 문장으로 표시', () => {
  const r = ReportCalc.cycleReport({ cycle: october, snapshot: paceSnap(40000), expenses, plans: [], today: TODAY });
  const a = ReportCalc.makeAvatar(r, expenses, null); // 50,000 ÷ 100,000(10월에는 계획 지출 없음) = 50%
  assert.equal(a.mood.label, '예산을 넉넉히 지켰어요');
});

test('변동지출 기록이 없으면 기다리는 아바타', () => {
  const list = [expenses[3]]; // 계획 지출만 있음
  const a = ReportCalc.makeAvatar(report(snapshot, list), list, october);
  assert.equal(a.empty, true);
});
