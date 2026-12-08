/*
 * 추가 수입(F9)·계획 지출(F10) 테스트
 * 실행: node --test tests/
 *
 * storage.js는 브라우저의 localStorage를 쓰므로, 테스트에서는 같은 모양의 가짜 저장소를 넣는다.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

class FakeStorage {
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(this, key) ? this[key] : null;
  }
  setItem(key, value) {
    this[key] = String(value);
  }
  removeItem(key) {
    delete this[key];
  }
}
globalThis.localStorage = new FakeStorage();

const Budget = require('../js/budget.js');
const Store = require('../js/storage.js');

const SETTINGS = { ...Store.DEFAULT_SETTINGS, startDay: 21, baseBudget: 1000000, fixedExpenses: [{ id: 'f', name: '구독', amount: 50000 }], savingsGoal: 100000 };

function reset() {
  Store.clearAll();
  Store.saveSettings(SETTINGS);
}

function calc(today) {
  const cycle = Budget.getCycle(today, SETTINGS.startDay);
  return Budget.calcToday({
    startDay: SETTINGS.startDay,
    snapshot: Store.getSnapshot(cycle.start, SETTINGS),
    expenses: Store.getExpenses(),
    plans: Store.getPlans(),
    today,
  });
}

function addPlan(plan) {
  Store.savePlans([...Store.getPlans(), { id: plan.id, category: 'leisure', paid: false, ...plan }]);
}

// ---------------------------------------------------------------
// 계획 지출 (F10)
// ---------------------------------------------------------------
test('계획 지출: 등록하면 처음부터 빼고 계산 (PRD 시나리오 A: 하루 19,350원)', () => {
  reset();
  addPlan({ id: 'trip', name: '부산 여행', amount: 250000, date: '2026-12-27' });
  const v = calc('2026-12-21');
  assert.equal(v.plannedTotal, 250000);
  assert.equal(v.dailyAllowance, 19350);
});

test('계획 지출: [결제 완료]해도 그날 초과가 되지 않고 권장액이 그대로', () => {
  reset();
  addPlan({ id: 'trip', name: '부산 여행', amount: 250000, date: '2026-12-27' });
  const before = calc('2026-12-22');
  const expense = Store.payPlan('trip', '2026-12-22');
  assert.equal(expense.planned, true);
  assert.equal(expense.planId, 'trip');
  assert.equal(expense.memo, '부산 여행');
  const after = calc('2026-12-22');
  assert.equal(after.dailyAllowance, before.dailyAllowance);
  assert.equal(after.spentToday, 0);
  assert.equal(after.status, 'ok');
  assert.equal(after.plannedTotal, 250000, '두 번 빠지지 않음');
  const plan = Store.getPlans()[0];
  assert.equal(plan.paid, true);
  assert.equal(plan.paidDate, '2026-12-22');
  assert.equal(plan.expenseId, expense.id);
});

test('계획 지출: 이미 결제한 계획은 다시 결제되지 않는다', () => {
  reset();
  addPlan({ id: 'trip', name: '부산 여행', amount: 250000, date: '2026-12-27' });
  Store.payPlan('trip', '2026-12-22');
  assert.equal(Store.payPlan('trip', '2026-12-23'), null);
  assert.equal(Store.getExpenses().length, 1);
});

test('계획 지출: [되돌리기]하면 지출 기록이 지워지고 결제 전으로 돌아간다', () => {
  reset();
  addPlan({ id: 'trip', name: '부산 여행', amount: 250000, date: '2026-12-27' });
  Store.payPlan('trip', '2026-12-22');
  Store.unpayPlan('trip');
  assert.equal(Store.getExpenses().length, 0);
  const plan = Store.getPlans()[0];
  assert.equal(plan.paid, false);
  assert.equal(plan.paidDate, undefined);
  assert.equal(calc('2026-12-22').plannedTotal, 250000, '결제 전이어도 계획 금액은 계속 빼 둔다');
});

test('계획 지출: 결제한 계획을 지우면 연결된 지출 기록도 같이 지워진다', () => {
  reset();
  addPlan({ id: 'trip', name: '부산 여행', amount: 250000, date: '2026-12-27' });
  addPlan({ id: 'gift', name: '선물', amount: 30000, date: '2026-12-30' });
  Store.payPlan('trip', '2026-12-22');
  Store.saveExpenses([...Store.getExpenses(), { id: 'lunch', date: '2026-12-22', amount: 9000, category: 'food', planned: false }]);
  Store.deletePlan('trip');
  assert.deepEqual(Store.getPlans().map((p) => p.id), ['gift']);
  assert.deepEqual(Store.getExpenses().map((e) => e.id), ['lunch']);
});

test('계획 지출: 실제 결제 금액이 달라 지출을 수정하면 계획 금액도 바뀐다', () => {
  reset();
  addPlan({ id: 'trip', name: '부산 여행', amount: 250000, date: '2026-12-27' });
  const expense = Store.payPlan('trip', '2026-12-22');
  Store.syncPlanFromExpense({ ...expense, amount: 230000, date: '2026-12-23', category: 'transport' });
  const plan = Store.getPlans()[0];
  assert.equal(plan.amount, 230000);
  assert.equal(plan.paidDate, '2026-12-23');
  assert.equal(plan.category, 'transport');
});

test('계획 지출: 지출 목록에서 결제 기록을 지우면 계획은 결제 전으로 돌아간다', () => {
  reset();
  addPlan({ id: 'trip', name: '부산 여행', amount: 250000, date: '2026-12-27' });
  const expense = Store.payPlan('trip', '2026-12-22');
  Store.saveExpenses([]);
  Store.detachPlanFromExpense(expense);
  assert.equal(Store.getPlans()[0].paid, false);
});

test('계획 지출: 다음 주기 계획은 이번 주기에서 빼지 않지만, 미리 결제하면 이번 주기에서 뺀다', () => {
  reset();
  addPlan({ id: 'next', name: '1월 여행', amount: 100000, date: '2027-01-25' }); // 다음 주기 (1/21~)
  assert.equal(calc('2026-12-22').plannedTotal, 0);
  assert.equal(calc('2027-01-22').plannedTotal, 100000);
  Store.payPlan('next', '2026-12-22'); // 이번 주기에 미리 결제
  assert.equal(calc('2026-12-22').plannedTotal, 100000, '돈이 실제로 나간 주기에서 뺀다');
  assert.equal(calc('2027-01-22').plannedTotal, 0, '다음 주기에서는 빠지지 않음');
});

test('계획 지출 검증: 이름·금액·카테고리·날짜', () => {
  const ok = Budget.validatePlan({ name: '부산 여행', amount: 250000, category: 'leisure', date: '2026-12-27' }, '2026-12-22', '2026-12-21');
  assert.equal(ok.ok, true);
  const bad = Budget.validatePlan({ name: ' ', amount: 0, category: 'x', date: '2026-12-20' }, '2026-12-22', '2026-12-21');
  assert.deepEqual(Object.keys(bad.errors).sort(), ['amount', 'category', 'date', 'name']);
  assert.match(bad.errors.date, /지난 주기/);
  const far = Budget.validatePlan({ name: '여행', amount: 1000, category: 'leisure', date: '2028-01-01' }, '2026-12-22', '2026-12-21');
  assert.match(far.errors.date, /1년 이내/);
  const longName = Budget.validatePlan({ name: '가'.repeat(21), amount: 1000, category: 'leisure', date: '2026-12-27' }, '2026-12-22', '2026-12-21');
  assert.match(longName.errors.name, /20자/);
});

// ---------------------------------------------------------------
// 추가 수입 (F9)
// ---------------------------------------------------------------
test('추가 수입: 더하면 남은 날의 권장액이 바로 늘어난다', () => {
  reset();
  const before = calc('2026-12-31');
  Store.addExtraIncome('2026-12-21', SETTINGS, { name: '알바 추가 근무', amount: 105000, date: '2026-12-31' });
  const after = calc('2026-12-31');
  assert.equal(after.extraIncome, 105000);
  assert.equal(after.available, before.available + 105000);
  // 12/31 기준 남은 날은 21일 (12/31 ~ 1/20) → 105,000 ÷ 21 = 5,000원 증가
  assert.equal(after.remainingDays, 21);
  assert.equal(after.dailyAllowance - before.dailyAllowance, 5000);
});

test('추가 수입: 지우면 원래대로, 다른 주기에는 영향 없음', () => {
  reset();
  Store.addExtraIncome('2026-12-21', SETTINGS, { name: '용돈', amount: 50000, date: '2026-12-25' });
  const id = Store.getCycles()['2026-12-21'].extraIncomes[0].id;
  assert.equal(calc('2027-01-21').extraIncome, 0, '다음 주기에는 없음');
  Store.removeExtraIncome('2026-12-21', id);
  assert.equal(calc('2026-12-26').extraIncome, 0);
});

test('추가 수입 검증: 미래 날짜, 주기 이전 날짜, 설정 전 날짜를 막는다', () => {
  assert.equal(Budget.validateIncome({ name: '', amount: 30000, date: '2026-12-22' }, '2026-12-22', '2026-12-21').ok, true);
  assert.match(Budget.validateIncome({ amount: 30000, date: '2026-12-23' }, '2026-12-22', '2026-12-21').errors.date, /미래/);
  assert.match(Budget.validateIncome({ amount: 30000, date: '2026-12-20' }, '2026-12-22', '2026-12-21').errors.date, /이번 주기\(12월 21일부터\)/);
  assert.match(Budget.validateIncome({ amount: 30000, date: '2026-12-21' }, '2026-12-22', '2026-12-22', true).errors.date, /남은 돈에 이미/);
  assert.match(Budget.validateIncome({ amount: '', date: '2026-12-22' }, '2026-12-22', '2026-12-21').errors.amount, /수입 금액을/);
});
