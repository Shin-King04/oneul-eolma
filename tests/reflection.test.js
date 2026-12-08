/*
 * 정산 회고 퀴즈 테스트 (F12)
 * 실행: node --test tests/
 *
 * 기준 상황: 11/1~11/30 주기, 11/10까지 점검, 하루 예산 15,000원 (1.5배 = 22,500원)
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Budget = require('../js/budget.js');
const Reflection = require('../js/reflection.js');

const cycle = Budget.getCycle('2026-11-10', 1);
const e = (id, date, amount, category, memo, extra = {}) => ({ id, date, amount, category, memo, createdAt: 1000, ...extra });

const expenses = [
  e('a', '2026-11-01', 12000, 'food', '점심'),
  e('b', '2026-11-02', 45000, 'shopping', '옷'), // 큰 지출 2위
  e('c', '2026-11-03', 28000, 'food', '배달 야식'), // 큰 지출 3위
  e('d', '2026-11-05', 60000, 'leisure', '콘서트'), // 큰 지출 1위
  // 11/7 하루 35,000원 → 하루 예산 1.5배(22,500원) 이상, 넘은 만큼 20,000원
  e('f1', '2026-11-07', 6000, 'cafe', '라떼'),
  e('f2', '2026-11-07', 20000, 'food', '배달'),
  e('f3', '2026-11-07', 9000, 'food', '저녁'),
  // 11/8 하루 23,000원 → 넘은 만큼 8,000원
  e('g1', '2026-11-08', 5000, 'cafe', ''),
  e('g2', '2026-11-08', 18000, 'food', ''),
  // 11/9 22,000원 → 1.5배 미만이라 문제 아님
  e('h', '2026-11-09', 22000, 'transport', '택시'),
  // 계획 지출과 점검일 이후 기록은 문제에 나오지 않는다
  e('p', '2026-11-10', 26000, 'food', '계획', { planned: true }),
  e('z', '2026-11-12', 99000, 'food', '미래'),
];

function quiz(dailyBudget = 15000) {
  return Reflection.buildQuiz({ cycle, expenses, lastDay: '2026-11-10', dailyBudget });
}

test('큰 지출 3건 + 하루 예산을 크게 넘긴 날 2일, 날짜 순서', () => {
  const q = quiz();
  assert.deepEqual(
    q.map((x) => x.id),
    ['e:b', 'e:c', 'e:d', 'd:2026-11-07', 'd:2026-11-08']
  );
});

test('날 문제: 넘은 만큼만 아까운 돈, 그날 가장 많이 쓴 카테고리', () => {
  const day = quiz().find((x) => x.id === 'd:2026-11-07');
  assert.equal(day.amount, 35000);
  assert.equal(day.wasteAmount, 20000);
  assert.equal(day.category, 'food');
  assert.equal(day.count, 3);
  assert.equal(day.items[0].memo, '배달');
});

test('큰 지출을 이미 물어본 날은 날 문제로 다시 묻지 않는다 (11/5 콘서트 60,000원)', () => {
  assert.equal(quiz().some((x) => x.id === 'd:2026-11-05'), false);
});

test('하루 예산을 모르면(설정 전 주기) 큰 지출 문제만', () => {
  assert.deepEqual(quiz(0).map((x) => x.kind), ['expense', 'expense', 'expense']);
});

test('기록이 2건뿐이면 문제도 2개', () => {
  const q = Reflection.buildQuiz({ cycle, expenses: expenses.slice(0, 2), lastDay: '2026-11-10', dailyBudget: 15000 });
  assert.equal(q.length, 2);
});

const answers = {
  'e:b': { verdict: 'waste', reason: 'impulse' },
  'e:c': { verdict: 'waste', reason: 'lazy' },
  'e:d': { verdict: 'need' },
  'd:2026-11-07': { verdict: 'waste', reason: 'lazy' },
  'd:2026-11-08': { verdict: 'unsure' },
};
const conv = { unitName: '치킨 한 마리', unitPrice: 20000, hourlyWage: 10320 };

test('아까운 지출 합계와 환산 (치킨 몇 마리, 알바 몇 시간)', () => {
  const r = Reflection.summarize(quiz(), answers, conv);
  assert.equal(r.wasteTotal, 93000); // 45,000 + 28,000 + 20,000
  assert.equal(r.unsureTotal, 8000);
  assert.equal(r.units, 4); // 93,000 ÷ 20,000 = 4.65 → 4마리
  assert.equal(r.hours, 9); // 93,000 ÷ 10,320 = 9.01 → 9.0시간
  assert.deepEqual([r.needCount, r.unsureCount, r.wasteCount], [1, 1, 3]);
});

test('가장 후회한 카테고리·이유는 아까운 금액 기준', () => {
  const r = Reflection.summarize(quiz(), answers, conv);
  assert.equal(r.topCategory.id, 'food'); // 식비 48,000 > 쇼핑 45,000
  assert.equal(r.topReason.id, 'lazy'); // 귀찮아서 48,000 > 충동구매 45,000
  assert.deepEqual(Reflection.pledgeSuggestions(r), ['배달·택시는 주 2회까지', '배달은 주 2회까지']);
});

test('아까운 지출이 없으면 후회 카테고리 없음, 기본 다짐', () => {
  const all = Object.fromEntries(quiz().map((x) => [x.id, { verdict: 'need' }]));
  const r = Reflection.summarize(quiz(), all, conv);
  assert.equal(r.wasteTotal, 0);
  assert.equal(r.topCategory, null);
  assert.deepEqual(Reflection.pledgeSuggestions(r), ['지금처럼 기록 꾸준히 하기']);
});

test('"아까워요"는 이유까지 골라야 다 답한 것', () => {
  const q = quiz();
  const partial = { ...answers, 'e:b': { verdict: 'waste' } };
  assert.equal(Reflection.isComplete(q, partial), false);
  assert.equal(Reflection.isComplete(q, answers), true);
});

test('회고 이후 새로 기록한 지출 수', () => {
  const saved = { cycleStart: cycle.start, cycleEnd: cycle.end, savedAt: 1500 };
  const later = [...expenses, e('n1', '2026-11-04', 3000, 'cafe', '', { createdAt: 2000 }), e('n2', '2026-10-30', 3000, 'cafe', '', { createdAt: 2000 })];
  assert.equal(Reflection.addedSince(saved, later), 1); // 10/30은 다른 주기
});
