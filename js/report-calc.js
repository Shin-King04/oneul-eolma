/*
 * 오늘얼마 — 리포트 계산 (report-calc.js, PRD F11·F13)
 *
 * budget.js처럼 화면과 저장소를 모르는 순수 계산 함수만 둔다. (Node.js로 테스트 가능)
 *   - cycleReport      : 주기 하나의 합계, 카테고리별 합계, 일별 지출, 예산 대비 사용
 *   - compareWithPrevious : 지난 주기와 비교 (진행 중인 주기는 지난 주기의 같은 일수와 비교)
 *   - makeAvatar       : 소비 습관 아바타 "이번 주기의 나"
 *
 * 리포트는 저장된 요약을 쓰지 않고 지출 기록에서 날짜 범위로 매번 다시 계산한다. (PRD 부록 A "주기 리포트")
 * 그래서 지난 주기에 지출을 나중에 추가해도 리포트에 자동으로 반영된다.
 */
(function (global) {
  'use strict';

  const B = global.Budget || require('./budget.js');

  // 카테고리 id가 잘못 저장돼 있어도 '기타'로 모은다 (findCategory와 같은 규칙)
  function categoryOf(expense) {
    return B.findCategory(expense.category).id;
  }

  // ---------------------------------------------------------------
  // 주기 하나의 리포트
  // input = { cycle, snapshot, expenses, plans, today }
  //   snapshot: 그 주기의 설정 보관본. 서비스를 쓰기 전 주기라면 null → 예산 비교 없이 지출만 보여준다
  //
  // 두 가지 합계를 구분한다
  //   - 쓴 돈 합계(total), 카테고리별 합계: 계획 지출 결제분 포함 ("어디에 썼는지"를 모두 보여주기)
  //   - 하루 평균, 일별 추이, 예산 대비 사용: 계획 지출 제외 (처음부터 예산에서 빼 둔 돈이라
  //     홈 화면의 계산과 같은 기준을 쓴다. 넣으면 결제한 날 막대 하나가 튀어서 습관이 안 보인다)
  // ---------------------------------------------------------------
  function cycleReport(input) {
    const { cycle, snapshot, today } = input;
    const expenses = input.expenses || [];
    const plans = input.plans || [];

    const isCurrent = B.isInCycle(today, cycle);
    const lastDay = isCurrent ? today : cycle.end; // 이번 주기는 오늘까지만 본다
    const daysElapsed = B.diffDays(lastDay, cycle.start) + 1;

    const records = expenses.filter((e) => B.isInCycle(e.date, cycle) && e.date <= lastDay);
    const variableRecords = records.filter((e) => !e.planned);

    const total = B.sumAmount(records);
    const plannedPaid = total - B.sumAmount(variableRecords);
    const variableTotal = B.sumAmount(variableRecords);

    // 카테고리별 합계 (많이 쓴 순서)
    const byCategory = B.CATEGORIES.map((c) => {
      const list = records.filter((e) => categoryOf(e) === c.id);
      const amount = B.sumAmount(list);
      return {
        id: c.id,
        name: c.name,
        emoji: c.emoji,
        amount,
        planned: B.sumAmount(list.filter((e) => e.planned)),
        count: list.length,
        share: total > 0 ? amount / total : 0,
      };
    })
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    // 일별 지출 (계획 지출 제외). 이번 주기의 아직 오지 않은 날은 future로 표시
    const daily = [];
    for (let date = cycle.start; date <= cycle.end; date = B.addDays(date, 1)) {
      daily.push({
        date,
        amount: B.sumAmount(variableRecords.filter((e) => e.date === date)),
        future: date > lastDay,
      });
    }

    return {
      cycle,
      isCurrent,
      lastDay,
      daysElapsed,
      total,
      plannedPaid,
      variableTotal,
      dailyAverage: B.floor10(variableTotal / daysElapsed),
      byCategory,
      daily,
      budget: snapshot ? budgetUsage(snapshot, cycle, variableRecords, plans, daysElapsed) : null,
    };
  }

  // 예산 대비 사용: calcToday와 같은 기준 (쓸 수 있는 돈, 설정 전에 쓴 돈, 계획 지출 제외)
  function budgetUsage(snapshot, cycle, variableRecords, plans, daysElapsed) {
    const hasOpening =
      typeof snapshot.openingBalance === 'number' &&
      typeof snapshot.openingDate === 'string' &&
      B.isInCycle(snapshot.openingDate, cycle);
    const spentBeforeSetup = hasOpening ? (Number(snapshot.baseBudget) || 0) - snapshot.openingBalance : 0;

    const available =
      (Number(snapshot.baseBudget) || 0) +
      B.sumAmount(snapshot.extraIncomes || []) -
      B.sumAmount(snapshot.fixedExpenses || []) -
      (Number(snapshot.savingsGoal) || 0) -
      B.sumAmount(plans.filter((p) => B.isInCycle(B.planDate(p), cycle)));

    // 설정한 날 이전 기록은 "설정 전에 쓴 돈"에 이미 들어 있으므로 두 번 더하지 않는다
    const counted = variableRecords.filter((e) => !(hasOpening && e.date < snapshot.openingDate));
    const spent = spentBeforeSetup + B.sumAmount(counted);

    // 지금까지 지났어야 할 예산 = 쓸 수 있는 돈 × (지난 날 ÷ 전체 날). 이보다 많이 썼으면 페이스가 빠르다
    const expectedSoFar = (available * daysElapsed) / cycle.totalDays;

    return {
      available,
      spent,
      spentBeforeSetup,
      left: available - spent,
      dailyBudget: available > 0 ? B.floor10(available / cycle.totalDays) : 0,
      usedRatio: available > 0 ? spent / available : null,
      elapsedRatio: daysElapsed / cycle.totalDays,
      // 1보다 크면 기간보다 빨리 쓰는 중. 쓸 수 있는 돈이 0 이하면 판단하지 않는다
      paceRatio: available > 0 ? spent / expectedSoFar : null,
    };
  }

  // ---------------------------------------------------------------
  // 지난 주기와 비교 (계획 지출 제외: 습관이 달라졌는지를 보려는 것이라 미리 계획한 큰돈은 뺀다)
  //   지난 주기가 끝났다면 주기 전체끼리, 이번 주기가 진행 중이면 지난 주기의 같은 일수와 비교한다
  //   예) 이번 주기 21일째 → 지난 주기 첫날부터 21일째까지
  // ---------------------------------------------------------------
  function compareWithPrevious({ cycle, startDay, expenses, today }) {
    const isCurrent = B.isInCycle(today, cycle);
    const lastDay = isCurrent ? today : cycle.end;
    const days = B.diffDays(lastDay, cycle.start) + 1;

    const prev = B.prevCycle(cycle, startDay);
    const prevLast = isCurrent ? minDate(B.addDays(prev.start, days - 1), prev.end) : prev.end;

    const variable = (expenses || []).filter((e) => !e.planned);
    const inRange = (from, to) => variable.filter((e) => e.date >= from && e.date <= to);
    const cur = inRange(cycle.start, lastDay);
    const before = inRange(prev.start, prevLast);
    const hasPrevData = (expenses || []).some((e) => B.isInCycle(e.date, prev));

    const categories = B.CATEGORIES.map((c) => {
      const now = B.sumAmount(cur.filter((e) => categoryOf(e) === c.id));
      const then = B.sumAmount(before.filter((e) => categoryOf(e) === c.id));
      return { id: c.id, name: c.name, emoji: c.emoji, now, then, diff: now - then };
    })
      .filter((c) => c.diff !== 0)
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));

    const curTotal = B.sumAmount(cur);
    const prevTotal = B.sumAmount(before);
    return {
      prev,
      prevLast,
      partial: isCurrent,
      days,
      hasPrevData,
      curTotal,
      prevTotal,
      diff: curTotal - prevTotal,
      categories,
    };
  }

  function minDate(a, b) {
    return a < b ? a : b;
  }

  // ---------------------------------------------------------------
  // 소비 습관 아바타 (F13)
  //   표정(예산 페이스) + 소품·칭호(이번 주기에 눈에 띄는 카테고리)
  //
  //   [어떤 카테고리를 보여줄까]
  //   대학생은 대부분 식비가 가장 커서 "가장 많이 쓴 카테고리"만 보면 매번 같은 아바타가 나온다.
  //   그래서 지난 주기보다 비중(전체 중 몇 %)이 가장 많이 늘어난 카테고리를 고른다.
  //   - 5%p 이상 늘어난 카테고리가 없거나, 지난 주기 기록이 없으면(첫 주기) 가장 많이 쓴 카테고리
  //   - 비중은 금액이 아니라 비율이라서, 진행 중인 주기도 지난 주기 전체와 그대로 비교할 수 있다
  //   - 식비가 뽑히고 그중 "배달" 메모가 30% 이상이면 "배달왕 🛵"
  //
  //   [표정] 예산 페이스(쓴 돈 ÷ 지금까지 썼어야 할 돈)
  //   - 80% 이하 😎 (칭호 앞에 "알뜰한"), 100% 이하 🙂, 120% 이하 😅, 넘으면 🥲
  //   - 지갑 소품: 100% 이하 💰, 넘으면 👛
  //   - 설정 전 주기는 예산을 몰라서 기본 캐릭터 🧑‍🎓
  //
  //   계획 지출은 제외한다 (미리 계획한 큰돈이 아니라 평소 습관을 보여주려는 것)
  //   몸이 변하는 표현은 비하로 읽힐 수 있어서 쓰지 않고 표정과 소품으로만 표현한다
  // ---------------------------------------------------------------
  const CHARACTER = '🧑‍🎓';

  const STYLES = {
    food: { title: '맛집 탐험가', props: ['🍜', '🍙', '🍽️'] },
    cafe: { title: '카페 단골', props: ['☕', '🧁', '🍩'] },
    transport: { title: '바쁜 이동러', props: ['🚌', '🚕', '🎫'] },
    shopping: { title: '쇼핑 요정', props: ['🛍️', '👗', '💄'] },
    leisure: { title: '놀 줄 아는 사람', props: ['🎮', '🎤', '🎬'] },
    study: { title: '열공 투자자', props: ['📚', '✏️', '💻'] },
    etc: { title: '수수께끼 소비러', props: ['📦', '🎁', '❓'] },
  };
  const DELIVERY_STYLE = { title: '배달왕', props: ['🍔', '🍕', '🛵'] };
  const DELIVERY_SHARE = 0.3; // 식비 중 배달 비율이 이 이상이면 배달왕
  const RISE_MIN = 0.05; // 비중이 5%p 이상 늘어야 "늘어난 카테고리"로 본다

  // 예산 페이스별 표정 (max 이하이면 그 단계). 지난 주기는 끝났으므로 결과 문장을 쓴다
  const MOODS = [
    { max: 0.8, level: 'relaxed', face: '😎', tone: 'ok', now: '여유 있게 쓰는 중', done: '예산을 넉넉히 지켰어요' },
    { max: 1, level: 'steady', face: '🙂', tone: 'ok', now: '예산 안에서 쓰는 중', done: '예산을 지켰어요' },
    { max: 1.2, level: 'tight', face: '😅', tone: 'caution', now: '조금 빠르게 쓰는 중', done: '예산을 조금 넘었어요' },
    { max: Infinity, level: 'over', face: '🥲', tone: 'over', now: '지갑이 빨리 비어 가요', done: '예산을 많이 넘었어요' },
  ];

  function moodOf(pace, isCurrent) {
    if (pace === null || pace === undefined) return null;
    const m = MOODS.find((x) => pace <= x.max);
    return { level: m.level, face: m.face, tone: m.tone, label: isCurrent ? m.now : m.done, wallet: pace <= 1 ? '💰' : '👛' };
  }

  // 카테고리별 금액과 비중
  function categoryShares(list) {
    const total = B.sumAmount(list);
    return B.CATEGORIES.map((c) => {
      const amount = B.sumAmount(list.filter((e) => categoryOf(e) === c.id));
      return { id: c.id, name: c.name, emoji: c.emoji, amount, share: total > 0 ? amount / total : 0 };
    });
  }

  // report: cycleReport 결과, prevCycle: 바로 전 주기 (없으면 가장 많이 쓴 카테고리로 정한다)
  function makeAvatar(report, expenses, prevCycle) {
    const variableOf = (cycle, lastDay) =>
      (expenses || []).filter((e) => !e.planned && B.isInCycle(e.date, cycle) && e.date <= lastDay);
    const variable = variableOf(report.cycle, report.lastDay);
    const mood = moodOf(report.budget ? report.budget.paceRatio : null, report.isCurrent);

    if (B.sumAmount(variable) === 0) {
      return {
        empty: true,
        character: CHARACTER,
        props: ['🌱'],
        title: '기록을 기다리는 중',
        description: '지출을 기록하면 이번 주기의 내가 나타나요.',
        mood: null,
      };
    }

    const now = categoryShares(variable);
    // 가장 많이 쓴 카테고리 (금액이 같으면 CATEGORIES 순서가 앞인 것)
    const top = now.reduce((best, c) => (c.amount > best.amount ? c : best), now[0]);

    // 지난 주기보다 비중이 가장 많이 늘어난 카테고리
    let pick = top;
    let reason = 'top';
    let prevShare = null;
    if (prevCycle) {
      const before = variableOf(prevCycle, prevCycle.end);
      if (B.sumAmount(before) > 0) {
        const then = categoryShares(before);
        const rises = now.map((c, i) => ({ ...c, prevShare: then[i].share, rise: c.share - then[i].share }));
        const best = rises.reduce((a, c) => (c.rise > a.rise ? c : a), rises[0]);
        if (best.rise >= RISE_MIN) {
          pick = best;
          reason = 'rise';
          prevShare = best.prevShare;
        }
      }
    }

    let style = STYLES[pick.id];
    let deliveryShare = 0;
    if (pick.id === 'food') {
      const delivery = variable.filter((e) => categoryOf(e) === 'food' && /배달/.test(e.memo || ''));
      deliveryShare = B.sumAmount(delivery) / pick.amount;
      if (deliveryShare >= DELIVERY_SHARE) style = DELIVERY_STYLE;
    }

    const pct = (x) => Math.round(x * 100) + '%';
    const description =
      reason === 'rise'
        ? `${pick.emoji} ${pick.name} 비중이 지난 주기보다 늘었어요 (${pct(prevShare)} → ${pct(pick.share)})`
        : `${pick.emoji} ${pick.name}에 가장 많이 썼어요 (계획 지출 제외 ${pct(pick.share)})`;

    return {
      empty: false,
      character: mood ? mood.face : CHARACTER,
      props: style.props,
      title: (mood && mood.level === 'relaxed' ? '알뜰한 ' : '') + style.title,
      reason,
      pick: { id: pick.id, name: pick.name, emoji: pick.emoji, amount: pick.amount, share: pick.share, prevShare },
      topCategory: { id: top.id, name: top.name, emoji: top.emoji, amount: top.amount, share: top.share },
      deliveryShare,
      description,
      mood,
    };
  }

  const ReportCalc = { cycleReport, compareWithPrevious, makeAvatar, STYLES, DELIVERY_STYLE, DELIVERY_SHARE, RISE_MIN, MOODS };

  global.ReportCalc = ReportCalc;
  if (typeof module !== 'undefined' && module.exports) module.exports = ReportCalc;
})(typeof window !== 'undefined' ? window : globalThis);
