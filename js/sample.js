/*
 * 오늘얼마 — 예시 데이터 (sample.js, PRD F8)
 *
 * 채점자나 처음 온 사람이 한 달을 기다리지 않고 모든 기능을 바로 볼 수 있게
 * 대학생 두 주기 분량(지난 주기 전체 + 이번 주기 오늘까지)의 지출과
 * 계획 지출(결제 완료·곧 결제·다음 주기), 추가 수입을 만들어 넣는다.
 * 난수는 시드를 고정해서, 누를 때마다 같은 모양의 데이터가 나오게 했다.
 */
(function (global) {
  'use strict';

  // 시드 고정 난수 (mulberry32 알고리즘) — 같은 시드면 항상 같은 순서의 숫자가 나온다
  function seededRandom(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // isCurrent: 이번 주기는 시험 기간이라 카페는 늘고 배달은 조금 줄어든 모습으로 만든다
  //   → 아바타(F13)가 "지난 주기보다 비중이 늘어난 카테고리"인 카페를 보여주고,
  //     지난 주기 "배달왕"과 달라진 모습을 바로 볼 수 있다
  function makeDayExpenses(date, dayIndex, rand, isCurrent) {
    const list = [];
    const between = (min, max) => Math.round((min + rand() * (max - min)) / 100) * 100;
    const add = (category, amount, memo) => list.push({ date, category, amount, memo });

    add('food', between(6000, 15000), ['점심', '저녁', '편의점 도시락', '분식'][dayIndex % 4]);
    if (isCurrent) {
      if (rand() < 0.85) add('cafe', between(4500, 9000), ['시험공부 카페', '스터디 카페', '라떼', '디저트'][dayIndex % 4]);
    } else if (rand() < 0.5) {
      add('cafe', between(3000, 6500), ['아메리카노', '라떼', '디저트', '편의점 간식'][dayIndex % 4]);
    }
    // 배달을 자주 시켜 기간보다 돈을 조금 빨리 쓰는 대학생 모습 (페이스 경고가 보이도록)
    if (rand() < (isCurrent ? 0.3 : 0.4)) add('food', between(18000, 32000), '배달 야식');
    if (dayIndex % 7 === 5) add('leisure', between(15000, 40000), ['노래방', '영화', 'PC방', '보드게임 카페'][dayIndex % 4]);
    if (rand() < 0.2) add('transport', between(1500, 12000), rand() < 0.5 ? '버스' : '택시');
    if (dayIndex % 8 === 3) add('shopping', between(25000, 60000), ['옷', '화장품', '온라인 쇼핑', '신발'][Math.floor(dayIndex / 8) % 4]);
    if (dayIndex % 10 === 6) add('study', between(8000, 20000), '전공 책·프린트');
    return list;
  }

  function loadSampleData() {
    const today = Budget.todayStr();
    // 오늘이 주기의 21일째쯤 되도록 시작일을 정한다 (29~31일은 달마다 달라져서 28일까지만)
    const startDay = Math.min(Budget.parseDate(Budget.addDays(today, -20)).getDate(), 28);

    const settings = {
      ...Store.DEFAULT_SETTINGS,
      startDay,
      baseBudget: 1000000,
      fixedExpenses: [{ id: Store.newId(), name: '구독 서비스 (AI·OTT)', amount: 50000 }],
      savingsGoal: 100000,
      startedAt: null, // 아래에서 지난 주기 시작일로 채운다
    };

    const current = Budget.getCycle(today, startDay);
    const previous = Budget.prevCycle(current, startDay);
    settings.startedAt = previous.start;
    const yesterday = Budget.addDays(today, -1);

    const rand = seededRandom(20231213);
    const expenses = [];
    let dayIndex = 0;
    for (let date = previous.start; date <= today; date = Budget.addDays(date, 1)) {
      // 오늘은 점심 한 번만 기록된 상태로 둔다
      let dayList = date === today ? [{ date, category: 'food', amount: 9000, memo: '점심' }] : makeDayExpenses(date, dayIndex, rand, date >= current.start);
      // 어제는 기록을 깜빡한 날로 비워 둔다 → 홈에서 "어제 기록이 비어 있어요" 안내(F19)를 바로 볼 수 있다
      if (date === yesterday) dayList = [];
      dayList.forEach((e, i) => {
        expenses.push({ id: Store.newId() + i, planned: false, createdAt: Date.now(), ...e });
      });
      dayIndex += 1;
    }

    const snapshot = {
      baseBudget: settings.baseBudget,
      fixedExpenses: settings.fixedExpenses.map((f) => ({ ...f })),
      savingsGoal: settings.savingsGoal,
      extraIncomes: [],
    };

    // 이번 주기의 계획 지출(F10)과 추가 수입(F9)
    const minDate = (a, b) => (a < b ? a : b);
    const plans = [
      // 이미 결제한 계획: "계획 지출" 표시가 붙은 지출 기록과 연결된다
      { id: Store.newId() + 'p1', name: 'KTX 왕복 예매', amount: 59800, category: 'transport', date: Budget.addDays(current.start, 5), paid: true, paidDate: Budget.addDays(current.start, 3) },
      // 곧 결제할 계획: 홈의 "다가오는 계획"에 보인다
      { id: Store.newId() + 'p2', name: '친구 생일 선물', amount: 40000, category: 'shopping', date: minDate(Budget.addDays(today, 3), current.end), paid: false },
      // 다음 주기 계획: 그 주기가 되면 예산에서 빠진다
      { id: Store.newId() + 'p3', name: '부산 여행 숙소', amount: 200000, category: 'leisure', date: Budget.addDays(current.nextStart, 5), paid: false },
    ];
    const paid = plans[0];
    paid.expenseId = Store.newId() + 'pe';
    expenses.push({ id: paid.expenseId, date: paid.paidDate, amount: paid.amount, category: paid.category, memo: paid.name, planned: true, planId: paid.id, createdAt: Date.now() });

    const currentSnapshot = {
      ...snapshot,
      extraIncomes: [{ id: Store.newId() + 'i1', name: '알바 추가 근무', amount: 50000, date: minDate(Budget.addDays(current.start, 10), today) }],
    };

    Store.clearAll();
    Store.saveSettings(settings);
    Store.saveExpenses(expenses);
    Store.savePlans(plans);
    Store.saveCycles({ [previous.start]: { ...snapshot }, [current.start]: currentSnapshot });
    Store.saveReflection(sampleReflection(previous, settings, expenses));
    Store.setSample(true);
  }

  // 지난 주기는 정산 회고(F12)까지 마친 상태로 둔다 → 홈에 "이번 주기 다짐", 리포트에 "지난 회고 기록"이 보인다
  //   답: 하루 예산을 크게 넘긴 날은 "아까워요(약속·분위기)", 큰 지출은 차례로 "필요했어요" → "애매해요" → "아까워요(충동구매)"
  function sampleReflection(previous, settings, expenses) {
    const available = settings.baseBudget - Budget.sumAmount(settings.fixedExpenses) - settings.savingsGoal;
    const questions = Reflection.buildQuiz({
      cycle: previous,
      expenses,
      lastDay: previous.end,
      dailyBudget: Budget.floor10(available / previous.totalDays), // 리포트(report-calc.js)와 같은 10원 단위 내림
    });
    const answers = {};
    const order = [{ verdict: 'need' }, { verdict: 'unsure' }, { verdict: 'waste', reason: 'impulse' }];
    let n = 0;
    questions.forEach((q) => {
      if (q.kind === 'day') answers[q.id] = { verdict: 'waste', reason: 'social' };
      else answers[q.id] = { ...order[Math.min(n++, order.length - 1)] };
    });
    const result = Reflection.summarize(questions, answers, settings);
    return {
      cycleStart: previous.start,
      cycleEnd: previous.end,
      partial: false,
      lastDay: previous.end,
      savedAt: Date.now(),
      questions,
      answers,
      result,
      pledge: Reflection.pledgeSuggestions(result)[0],
    };
  }

  global.Sample = { loadSampleData };
})(window);
