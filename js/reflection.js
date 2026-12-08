/*
 * 오늘얼마 — 정산 회고 계산 (reflection.js, PRD F12)
 *
 * 화면과 저장소를 모르는 순수 함수만 둔다. (Node.js로 테스트 가능)
 *   - buildQuiz   : 지출 기록에서 회고 문제를 자동으로 만든다
 *   - summarize   : 답을 모아 아까운 지출 합계, 환산, 가장 후회한 카테고리·이유를 계산한다
 *   - pledgeSuggestions : 다음 주기 다짐 예시
 *   - addedSince  : 회고를 저장한 뒤에 새로 기록된 지출 수 ("회고 이후 N건 추가됨")
 */
(function (global) {
  'use strict';

  const B = global.Budget || require('./budget.js');

  const VERDICTS = [
    { id: 'need', label: '필요했어요', emoji: '👍' },
    { id: 'unsure', label: '애매해요', emoji: '🤔' },
    { id: 'waste', label: '아까워요', emoji: '💸' },
  ];

  // "아까워요"를 고르면 이유를 하나 고른다. 이유마다 다짐 예시를 하나씩 둔다
  const REASONS = [
    { id: 'impulse', label: '충동구매', pledge: '사고 싶으면 하루 묵혀 두고 다시 생각하기' },
    { id: 'social', label: '약속·분위기', pledge: '약속 전에 쓸 금액을 미리 정해 두기' },
    { id: 'stress', label: '스트레스', pledge: '스트레스 받을 땐 산책이나 운동 먼저' },
    { id: 'lazy', label: '귀찮아서 (배달·택시)', pledge: '배달·택시는 주 2회까지' },
  ];

  // 가장 후회한 카테고리별 다짐 예시
  const CATEGORY_PLEDGES = {
    food: '배달은 주 2회까지',
    cafe: '카페는 하루 한 번까지',
    transport: '가까운 곳은 택시 대신 버스',
    shopping: '옷·화장품은 한 달에 한 번만',
    leisure: '놀 때 쓸 돈은 미리 정해 두기',
  };

  const BIG_COUNT = 3; // 금액이 큰 지출 3건
  const MAX_DAYS = 2; // 하루 예산을 크게 넘긴 날 최대 2일 → 문제는 최대 5개
  const DAY_OVER = 1.5; // 하루 예산의 1.5배 이상 쓴 날을 "크게 넘긴 날"로 본다

  // ---------------------------------------------------------------
  // 회고 문제 만들기
  // input = { cycle, expenses, lastDay, dailyBudget }
  //   lastDay: 지난 주기면 마지막 날, 이번 주기("지금까지 점검하기")면 오늘
  //   dailyBudget: 그 주기의 하루 예산 (쓸 수 있는 돈 ÷ 전체 일수). 모르면 0 → 날 문제는 내지 않는다
  //
  // ① 큰 지출: 계획 지출을 뺀 기록 중 금액이 큰 3건
  //    (계획 지출은 미리 계획하고 예산에서 빼 둔 돈이라 충동 소비 후보가 아니다)
  // ② 하루 예산을 크게 넘긴 날: 하루 합계가 하루 예산의 1.5배 이상인 날 중 많이 넘긴 2일
  //    이미 ①에서 물어본 지출이 있는 날은 같은 돈을 두 번 묻지 않도록 뺀다
  //    "아까워요"면 그날 하루 예산을 넘은 만큼만 아까운 돈으로 센다
  // 문제는 날짜 순서로 보여준다 (주기를 처음부터 돌아보는 흐름)
  // ---------------------------------------------------------------
  function buildQuiz({ cycle, expenses, lastDay, dailyBudget }) {
    const variable = (expenses || []).filter((e) => !e.planned && B.isInCycle(e.date, cycle) && e.date <= lastDay);
    // 금액이 같으면 먼저 쓴 것부터
    const sorted = [...variable].sort((a, b) => b.amount - a.amount || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const picked = sorted.slice(0, BIG_COUNT);

    const questions = picked.map((e) => ({
      id: 'e:' + e.id,
      kind: 'expense',
      date: e.date,
      amount: e.amount,
      wasteAmount: e.amount,
      category: B.findCategory(e.category).id,
      memo: e.memo || '',
    }));

    if (dailyBudget > 0) {
      const pickedDates = new Set(picked.map((e) => e.date));
      const byDate = {};
      variable.forEach((e) => {
        (byDate[e.date] = byDate[e.date] || []).push(e);
      });
      Object.keys(byDate)
        .map((date) => ({ date, list: byDate[date], total: B.sumAmount(byDate[date]) }))
        .filter((d) => d.total >= dailyBudget * DAY_OVER && !pickedDates.has(d.date))
        .sort((a, b) => b.total - a.total)
        .slice(0, MAX_DAYS)
        .forEach((d) => {
          const items = [...d.list].sort((a, b) => b.amount - a.amount);
          questions.push({
            id: 'd:' + d.date,
            kind: 'day',
            date: d.date,
            amount: d.total,
            wasteAmount: d.total - dailyBudget, // 하루 예산을 넘은 만큼
            dailyBudget,
            category: B.findCategory(items[0].category).id, // 그날 가장 많이 쓴 카테고리
            items: items.slice(0, 3).map((e) => ({ memo: e.memo || '', amount: e.amount, category: B.findCategory(e.category).id })),
            count: items.length,
          });
        });
    }

    return questions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }

  // 모든 문제에 답했는지 ("아까워요"는 이유까지 골라야 답한 것)
  function isComplete(questions, answers) {
    return questions.every((q) => {
      const a = answers[q.id];
      return a && a.verdict && (a.verdict !== 'waste' || a.reason);
    });
  }

  // ---------------------------------------------------------------
  // 결과 계산
  // answers = { 문제 id: { verdict, reason } }
  // conv = { unitName, unitPrice, hourlyWage } (설정의 환산 기준, PRD F12-1)
  // ---------------------------------------------------------------
  function summarize(questions, answers, conv) {
    const pick = (verdict) => questions.filter((q) => answers[q.id] && answers[q.id].verdict === verdict);
    const waste = pick('waste');
    const wasteTotal = waste.reduce((sum, q) => sum + q.wasteAmount, 0);
    const unsureTotal = pick('unsure').reduce((sum, q) => sum + q.wasteAmount, 0);

    // 가장 후회한 카테고리와 이유: 아까운 금액이 가장 큰 것 (같으면 먼저 나온 것)
    const topBy = (keyOf) => {
      const totals = {};
      waste.forEach((q) => {
        const key = keyOf(q);
        totals[key] = (totals[key] || 0) + q.wasteAmount;
      });
      const keys = Object.keys(totals);
      if (keys.length === 0) return null;
      const best = keys.reduce((a, k) => (totals[k] > totals[a] ? k : a), keys[0]);
      return { id: best, amount: totals[best] };
    };
    const topCat = topBy((q) => q.category);
    const topReason = topBy((q) => answers[q.id].reason);

    // 환산: 가격이 100원 미만이면 나눗셈이 의미 없으므로 0 (설정에서 100원 이상만 받는다)
    const unitPrice = Number(conv && conv.unitPrice) || 0;
    const hourlyWage = Number(conv && conv.hourlyWage) || 0;

    return {
      total: questions.length,
      needCount: pick('need').length,
      unsureCount: pick('unsure').length,
      wasteCount: waste.length,
      wasteTotal,
      unsureTotal,
      unitName: (conv && conv.unitName) || '',
      units: unitPrice >= 100 ? Math.floor(wasteTotal / unitPrice) : 0,
      hours: hourlyWage >= 100 ? Math.round((wasteTotal / hourlyWage) * 10) / 10 : 0,
      topCategory: topCat ? { ...B.findCategory(topCat.id), amount: topCat.amount } : null,
      topReason: topReason ? { ...REASONS.find((r) => r.id === topReason.id), amount: topReason.amount } : null,
    };
  }

  // 다짐 예시: 가장 후회한 이유 → 가장 후회한 카테고리 순서, 겹치는 문장은 한 번만
  function pledgeSuggestions(result) {
    const list = [];
    if (result.topReason) list.push(result.topReason.pledge);
    if (result.topCategory && CATEGORY_PLEDGES[result.topCategory.id]) list.push(CATEGORY_PLEDGES[result.topCategory.id]);
    if (list.length === 0) list.push('지금처럼 기록 꾸준히 하기');
    return [...new Set(list)];
  }

  // 회고를 저장한 뒤 그 주기에 새로 기록한 지출 수 (계획 지출 제외)
  function addedSince(reflection, expenses) {
    const cycle = { start: reflection.cycleStart, end: reflection.cycleEnd };
    return (expenses || []).filter(
      (e) => !e.planned && B.isInCycle(e.date, cycle) && (e.createdAt || 0) > reflection.savedAt
    ).length;
  }

  const Reflection = {
    VERDICTS,
    REASONS,
    CATEGORY_PLEDGES,
    DAY_OVER,
    buildQuiz,
    isComplete,
    summarize,
    pledgeSuggestions,
    addedSince,
  };

  global.Reflection = Reflection;
  if (typeof module !== 'undefined' && module.exports) module.exports = Reflection;
})(typeof window !== 'undefined' ? window : globalThis);
