/*
 * 오늘얼마 — 예산 계산 엔진 (budget.js)
 *
 * 화면(DOM)과 저장소(localStorage)를 전혀 모르는 "순수 계산 함수"만 모아 둔 파일이다.
 * 입력이 같으면 결과도 항상 같기 때문에 브라우저 없이 Node.js로도 테스트할 수 있다.
 *   - 날짜 도우미: 'YYYY-MM-DD' 문자열로 날짜를 다룬다
 *   - 주기 계산: 사용자가 정한 시작일(돈 받는 날) 기준으로 한 주기를 구한다
 *   - 오늘 권장액 계산: PRD 7장의 핵심 계산 규칙
 *   - 입력 검증: 지출·설정 값이 올바른지 확인한다
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------
  // 카테고리 (PRD 5장: 고정 7개)
  // 지출에는 id만 저장하고, 화면에 보여줄 때 이름과 이모지를 찾아 쓴다.
  // ---------------------------------------------------------------
  const CATEGORIES = [
    { id: 'food', name: '식비', emoji: '🍚' },
    { id: 'cafe', name: '카페·간식', emoji: '☕' },
    { id: 'transport', name: '교통', emoji: '🚌' },
    { id: 'shopping', name: '쇼핑·뷰티', emoji: '🛍️' },
    { id: 'leisure', name: '문화·여가', emoji: '🎮' },
    { id: 'study', name: '학업', emoji: '📚' },
    { id: 'etc', name: '기타', emoji: '📦' },
  ];

  function findCategory(id) {
    return CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
  }

  // ---------------------------------------------------------------
  // 날짜 도우미
  // Date 객체를 그대로 저장하면 시간대(UTC/KST) 때문에 날짜가 하루 밀리는 문제가 생길 수 있다.
  // 그래서 저장은 'YYYY-MM-DD' 문자열로 하고, 계산할 때만 "그 날 0시" Date로 바꾼다.
  // 이 형식은 글자 순서 = 날짜 순서라서 문자열 비교(<, >)로 날짜를 비교할 수 있다.
  // ---------------------------------------------------------------
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toDateStr(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function parseDate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function todayStr() {
    return toDateStr(new Date());
  }

  function addDays(str, n) {
    const date = parseDate(str);
    date.setDate(date.getDate() + n);
    return toDateStr(date);
  }

  // a - b 가 며칠인지 (a가 더 나중이면 양수)
  function diffDays(a, b) {
    return Math.round((parseDate(a) - parseDate(b)) / 86400000);
  }

  function isValidDateStr(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    return toDateStr(parseDate(str)) === str; // 2026-02-30 같은 없는 날짜 걸러내기
  }

  // ---------------------------------------------------------------
  // 주기 계산
  // 한 주기 = 시작일부터 다음 시작일 전날까지.
  // 그 달에 없는 날짜(예: 2월 30일)는 그 달의 마지막 날로 처리한다.
  // ---------------------------------------------------------------
  function daysInMonth(year, month0) {
    return new Date(year, month0 + 1, 0).getDate(); // 다음 달 0일 = 이번 달 마지막 날
  }

  // year년 month0월(0부터 시작)의 주기 시작 날짜
  function cycleStartIn(year, month0, startDay) {
    const day = Math.min(startDay, daysInMonth(year, month0));
    return toDateStr(new Date(year, month0, day));
  }

  // dateStr이 속한 주기를 구한다
  function getCycle(dateStr, startDay) {
    const date = parseDate(dateStr);
    let year = date.getFullYear();
    let month0 = date.getMonth();

    let start = cycleStartIn(year, month0, startDay);
    if (dateStr < start) {
      // 이번 달 시작일 전이라면 지난달 시작일부터가 지금 주기다
      month0 -= 1;
      if (month0 < 0) {
        month0 = 11;
        year -= 1;
      }
      start = cycleStartIn(year, month0, startDay);
    }

    let nextYear = year;
    let nextMonth0 = month0 + 1;
    if (nextMonth0 > 11) {
      nextMonth0 = 0;
      nextYear += 1;
    }
    const nextStart = cycleStartIn(nextYear, nextMonth0, startDay);

    return {
      start, // 주기 첫날
      end: addDays(nextStart, -1), // 주기 마지막 날
      nextStart, // 다음 돈 받는 날
      totalDays: diffDays(nextStart, start),
    };
  }

  function prevCycle(cycle, startDay) {
    return getCycle(addDays(cycle.start, -1), startDay);
  }

  function nextCycle(cycle, startDay) {
    return getCycle(cycle.nextStart, startDay);
  }

  function isInCycle(dateStr, cycle) {
    return dateStr >= cycle.start && dateStr <= cycle.end;
  }

  // ---------------------------------------------------------------
  // 금액 도우미
  // ---------------------------------------------------------------
  function sumAmount(list) {
    return list.reduce((total, item) => total + (Number(item.amount) || 0), 0);
  }

  // 10원 단위 내림 (PRD 부록 A: 권장액은 10원 단위에서 내림)
  function floor10(value) {
    return Math.floor(value / 10) * 10;
  }

  // 계획 지출이 어느 주기에 속하는지 정하는 날짜 (PRD F10)
  //   결제 전: 계획한 날 / 결제 후: 실제로 결제한 날
  //   예) 다음 주기 여행을 이번 주기에 미리 결제하면, 돈이 실제로 나간 이번 주기에서 뺀다
  function planDate(plan) {
    return plan.paid && plan.paidDate ? plan.paidDate : plan.date;
  }

  // ---------------------------------------------------------------
  // 오늘 권장액 계산 (PRD 7장 핵심 계산 규칙)
  //
  //   쓸 수 있는 돈 = 기본 예산 + 추가 수입 − 고정지출 − 저축 목표 − 계획 지출
  //   오늘 써도 되는 돈 = (쓸 수 있는 돈 − 어제까지 쓴 변동지출) ÷ 남은 일수(오늘 포함)
  //   오늘 남은 금액 = 오늘 써도 되는 돈 − 오늘 쓴 변동지출
  //
  // "어제까지" 쓴 돈을 기준으로 나누기 때문에, 오늘 지출을 기록해도 오늘 권장액은 바뀌지 않고
  // "오늘 남은 금액"만 줄어든다. (하루 동안 기준이 흔들리지 않게 하려는 설계)
  //
  // input = { startDay, snapshot, expenses, plans, today }
  //   snapshot: 이번 주기의 설정 보관본
  //     { baseBudget, fixedExpenses, savingsGoal, extraIncomes, openingBalance?, openingDate? }
  //
  // [주기 중간에 시작한 경우]
  //   주기 중간에 처음 설정하면, 그 전에 쓴 돈은 기록이 없다. 그래서 설정할 때 "지금 남아 있는 돈"
  //   (openingBalance)을 받아 "기본 예산 − 남은 돈"을 설정 전에 이미 쓴 돈으로 본다.
  //   설정한 날(openingDate) 이전 날짜의 지출 기록은 이미 남은 돈에 반영되어 있으므로
  //   두 번 빼지 않도록 계산에서 제외한다. (기록 자체는 리포트에서 볼 수 있게 남겨 둔다)
  //   고정지출은 아직 나가지 않은 것으로 보고 그대로 뺀다. (권장액을 넉넉하게 잡지 않는 쪽)
  // ---------------------------------------------------------------
  function calcToday(input) {
    const { startDay, snapshot, today } = input;
    const expenses = input.expenses || [];
    const plans = input.plans || [];
    const cycle = getCycle(today, startDay);

    const hasOpening =
      typeof snapshot.openingBalance === 'number' &&
      typeof snapshot.openingDate === 'string' &&
      isInCycle(snapshot.openingDate, cycle);
    const spentBeforeSetup = hasOpening ? (Number(snapshot.baseBudget) || 0) - snapshot.openingBalance : 0;

    const extraIncome = sumAmount(snapshot.extraIncomes || []);
    const fixedTotal = sumAmount(snapshot.fixedExpenses || []);
    const savingsGoal = Number(snapshot.savingsGoal) || 0;
    // 계획 지출은 결제 여부와 관계없이 처음부터 뺀다 (결제했다면 결제한 날의 주기에서 뺀다)
    const plannedTotal = sumAmount(plans.filter((p) => isInCycle(planDate(p), cycle)));

    const available = (Number(snapshot.baseBudget) || 0) + extraIncome - fixedTotal - savingsGoal - plannedTotal;

    // 변동지출: 이번 주기 지출 중 "결제 완료된 계획 지출"을 뺀 것 (이미 위에서 뺐으므로 두 번 빼지 않기)
    const variable = expenses.filter(
      (e) => isInCycle(e.date, cycle) && !e.planned && !(hasOpening && e.date < snapshot.openingDate)
    );
    const spentBefore = spentBeforeSetup + sumAmount(variable.filter((e) => e.date < today));
    const spentToday = sumAmount(variable.filter((e) => e.date === today));

    const remainingDays = diffDays(cycle.end, today) + 1; // 오늘 포함
    const remainingBefore = available - spentBefore; // 오늘 아침 기준 남은 돈
    const dailyAllowance = remainingBefore > 0 ? floor10(remainingBefore / remainingDays) : 0;
    const todayLeft = dailyAllowance - spentToday;
    const remainingAfterToday = remainingBefore - spentToday;
    // 오늘이 주기 마지막 날이면 "내일"은 새 주기라서 계산하지 않는다
    const tomorrowAllowance =
      remainingDays > 1 ? Math.max(0, floor10(remainingAfterToday / (remainingDays - 1))) : null;

    // 상태: 오늘 남은 금액이 권장액의 30% 초과면 여유, 30% 이하면 주의, 0원 미만이면 초과
    let status;
    if (available <= 0) status = 'invalid'; // 고정지출·저축이 예산보다 크다
    else if (dailyAllowance <= 0) status = 'empty'; // 이번 주기 예산을 이미 다 썼다
    else if (todayLeft < 0) status = 'over';
    else if (todayLeft <= dailyAllowance * 0.3) status = 'caution';
    else status = 'ok';

    const spentTotal = spentBefore + spentToday;

    return {
      today,
      cycle,
      extraIncome,
      fixedTotal,
      savingsGoal,
      plannedTotal,
      baseBudget: Number(snapshot.baseBudget) || 0,
      available,
      hasOpening,
      spentBeforeSetup, // 주기 중간에 시작한 경우, 설정 전에 이미 쓴 돈
      spentBefore, // 어제까지 쓴 돈 (설정 전에 쓴 돈 포함)
      spentToday,
      spentTotal,
      remainingDays,
      remainingBefore,
      remainingAfterToday,
      dailyAllowance,
      todayLeft,
      tomorrowAllowance,
      status,
      daysToNext: diffDays(cycle.nextStart, today), // 다음 돈 받는 날까지 D-n
      elapsedRatio: (cycle.totalDays - remainingDays + 1) / cycle.totalDays, // 기간 경과 비율
      spentRatio: available > 0 ? spentTotal / available : 1, // 예산 사용 비율
    };
  }

  // ---------------------------------------------------------------
  // 입력 검증 (PRD 부록 A "입력 검증")
  // 결과: { ok: true/false, errors: { 필드이름: '오류 문구' } }
  // ---------------------------------------------------------------
  const MAX_MONEY = 100000000; // 1억 원: 실수로 0을 너무 많이 누른 경우를 막기 위한 상한

  // 한국어 조사 고르기: 마지막 글자에 받침이 있으면 '을/은/이', 없으면 '를/는/가'
  // (예: '금액을', '저축 목표를')
  function josa(word, withBatchim, withoutBatchim) {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    const hasBatchim = code >= 0 && code <= 11171 && code % 28 !== 0;
    return word + (hasBatchim ? withBatchim : withoutBatchim);
  }

  function checkMoney(value, { min = 1, label = '금액' } = {}) {
    if (value === '' || value === null || value === undefined) return josa(label, '을', '를') + ' 입력해 주세요.';
    const num = Number(value);
    if (!Number.isFinite(num) || !Number.isInteger(num)) return josa(label, '은', '는') + ' 원 단위 정수로 입력해 주세요.';
    if (num < min) return josa(label, '은', '는') + ' ' + min.toLocaleString('ko-KR') + '원 이상이어야 해요.';
    if (num > MAX_MONEY) return josa(label, '이', '가') + ' 너무 커요. 다시 확인해 주세요.';
    return null;
  }

  function validateExpense(data, today) {
    const errors = {};

    const amountError = checkMoney(data.amount);
    if (amountError) errors.amount = amountError;

    if (!CATEGORIES.some((c) => c.id === data.category)) errors.category = '카테고리를 골라 주세요.';

    if (!isValidDateStr(data.date)) {
      errors.date = '날짜를 확인해 주세요.';
    } else if (data.date > today) {
      errors.date = '미래 날짜는 기록할 수 없어요.';
    } else if (data.date < addDays(today, -365)) {
      errors.date = '1년 이내의 날짜만 기록할 수 있어요.';
    }

    if (data.memo && data.memo.length > 30) errors.memo = '메모는 30자 이내로 적어 주세요.';

    return { ok: Object.keys(errors).length === 0, errors };
  }

  // 계획 지출 (F10): 이름·금액·카테고리·날짜
  //   날짜는 이번 주기 첫날부터 1년 뒤까지. 지난 주기 날짜는 이미 쓴 돈이므로 지출로 기록하게 한다
  function validatePlan(data, today, cycleStart) {
    const errors = {};
    const name = (data.name || '').trim();
    if (name === '') errors.name = '무엇에 쓸 돈인지 적어 주세요.';
    else if (name.length > 20) errors.name = '이름은 20자 이내로 적어 주세요.';

    const amountError = checkMoney(data.amount);
    if (amountError) errors.amount = amountError;

    if (!CATEGORIES.some((c) => c.id === data.category)) errors.category = '카테고리를 골라 주세요.';

    if (!data.date) errors.date = '결제 예정일을 골라 주세요.';
    else if (!isValidDateStr(data.date)) errors.date = '날짜를 확인해 주세요.';
    else if (data.date < cycleStart) errors.date = '지난 주기 날짜예요. 이미 쓴 돈은 지출로 기록해 주세요.';
    else if (data.date > addDays(today, 365)) errors.date = '1년 이내의 날짜만 계획할 수 있어요.';

    return { ok: Object.keys(errors).length === 0, errors };
  }

  // 추가 수입 (F9): 이름(선택)·금액·날짜
  //   날짜는 minDate(이번 주기 첫날, 주기 중간에 시작했다면 설정한 날)부터 오늘까지
  //   → 설정 전에 받은 돈은 "지금 남아 있는 돈"에 이미 들어 있으므로 두 번 더하지 않는다
  function validateIncome(data, today, minDate, fromOpening) {
    const errors = {};
    if ((data.name || '').trim().length > 20) errors.name = '이름은 20자 이내로 적어 주세요.';

    const amountError = checkMoney(data.amount, { label: '수입 금액' });
    if (amountError) errors.amount = amountError;

    if (!isValidDateStr(data.date)) errors.date = '날짜를 확인해 주세요.';
    else if (data.date > today) errors.date = '미래 날짜는 넣을 수 없어요. 돈을 받은 날 더해 주세요.';
    else if (data.date < minDate) {
      const d = parseDate(minDate);
      const label = `${d.getMonth() + 1}월 ${d.getDate()}일`;
      errors.date = fromOpening
        ? `처음 설정한 ${label}부터 넣을 수 있어요. 그 전에 받은 돈은 설정 때 적은 남은 돈에 이미 들어 있어요.`
        : `이번 주기(${label}부터) 날짜만 넣을 수 있어요.`;
    }

    return { ok: Object.keys(errors).length === 0, errors };
  }

  // 주기 중간에 시작할 때 받는 "지금 남아 있는 돈": 0원 이상, 기본 예산 이하
  function validateOpeningBalance(value, baseBudget) {
    const error = checkMoney(value, { min: 0, label: '지금 남아 있는 돈' });
    if (error) return error;
    if (Number(value) > Number(baseBudget)) {
      return '기본 예산보다 많을 수 없어요. 지난 주기에서 남은 돈이 있다면 기본 예산에 더해 주세요.';
    }
    return null;
  }

  function validateStartDay(value) {
    const num = Number(value);
    if (value === '' || !Number.isInteger(num) || num < 1 || num > 31) return '1일부터 31일 사이로 골라 주세요.';
    return null;
  }

  const Budget = {
    CATEGORIES,
    findCategory,
    toDateStr,
    parseDate,
    todayStr,
    addDays,
    diffDays,
    isValidDateStr,
    getCycle,
    prevCycle,
    nextCycle,
    isInCycle,
    sumAmount,
    floor10,
    planDate,
    calcToday,
    josa,
    checkMoney,
    validateExpense,
    validateOpeningBalance,
    validateStartDay,
    validatePlan,
    validateIncome,
  };

  global.Budget = Budget;
  // Node.js 테스트에서 require로 불러올 수 있게 한다 (브라우저에서는 무시됨)
  if (typeof module !== 'undefined' && module.exports) module.exports = Budget;
})(typeof window !== 'undefined' ? window : globalThis);
