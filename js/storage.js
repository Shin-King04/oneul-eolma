/*
 * 오늘얼마 — 데이터 저장소 (storage.js)
 *
 * 모든 데이터는 브라우저의 localStorage에만 저장한다. (서버 없음, PRD 목표 G5)
 * localStorage는 문자열만 저장할 수 있어서 JSON.stringify / JSON.parse로 바꿔 넣고 꺼낸다.
 *
 * 저장 키 (앞에 'oneul.'을 붙여 다른 사이트 데이터와 섞이지 않게 함)
 *   settings : 기본 설정 { startDay, baseBudget, fixedExpenses, savingsGoal, tone, unitName, unitPrice, hourlyWage,
 *                         reminderTime, reminderAddedAt, startedAt }
 *   cycles   : 주기별 설정 보관본 { '주기 시작일': { baseBudget, fixedExpenses, savingsGoal, extraIncomes } }
 *              extraIncomes: 추가 수입 [{ id, name, amount, date }] (F9)
 *   expenses : 지출 목록 [{ id, date, amount, category, memo, planned, planId, createdAt }]
 *              (planned·planId: 계획 지출을 [결제 완료]해서 만든 기록)
 *   plans    : 계획 지출 목록 [{ id, name, amount, category, date, paid, paidDate, expenseId }] (F10)
 *   noSpendDays : [안 썼어요]로 표시한 무지출 날짜 목록 (F19 빈 날 안내에서 제외)
 *   reflections : 주기별 정산 회고 결과 { '주기 시작일': { cycleStart, cycleEnd, partial, lastDay, savedAt, questions, answers, result, pledge } } (F12)
 *   isSample : 예시 데이터를 보고 있는지 여부
 */
(function (global) {
  'use strict';

  const PREFIX = 'oneul.';

  // 기본 설정값 (설정 마법사에서 입력하지 않는 항목들)
  const DEFAULT_SETTINGS = {
    startDay: 1,
    baseBudget: 0,
    fixedExpenses: [],
    savingsGoal: 0,
    tone: 'haeyo', // 코치 말투: haeyo(해요체) / banmal(반말) / info(정보형)
    unitName: '학식 한 끼', // 환산 기준 품목 (PRD F12-1)
    unitPrice: 5000,
    hourlyWage: 10320, // 2026년 최저시급
    reminderTime: '21:30', // 기록 리마인더 시간 (PRD F19)
    reminderAddedAt: null, // 캘린더 추가 버튼을 누른 날 (홈 안내를 숨기는 데 사용)
    startedAt: null, // 처음 설정한 날: 이 날 이전은 빈 날 안내에서 보지 않는다
  };

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw === null) return fallback;
      const value = JSON.parse(raw);
      // 형식이 다르면(예: 목록이어야 하는데 객체) 쓰지 않는다 — 형식이 틀린 값으로 .filter()를 부르면 앱이 멈춘다
      if (Array.isArray(fallback) && !Array.isArray(value)) throw new Error('목록 형식이 아님');
      if (fallback && typeof fallback === 'object' && !Array.isArray(fallback) && (typeof value !== 'object' || value === null || Array.isArray(value))) {
        throw new Error('객체 형식이 아님');
      }
      return value;
    } catch (error) {
      // 저장된 값이 깨져 있으면 앱이 멈추지 않도록 기본값을 돌려준다
      console.warn('[오늘얼마] 저장된 데이터를 읽지 못했어요:', key, error);
      return fallback;
    }
  }

  function save(key, value) {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  }

  function copyList(list) {
    return (list || []).map((item) => ({ ...item }));
  }

  const Store = {
    DEFAULT_SETTINGS,

    newId() {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    },

    // ---------- 설정 ----------
    getSettings() {
      const saved = load('settings', null);
      // null = 아직 설정 전 (첫 방문). 시작일이 없는 깨진 설정도 첫 방문으로 본다
      if (!saved || typeof saved !== 'object' || !Number.isInteger(saved.startDay)) return null;
      return { ...DEFAULT_SETTINGS, ...saved };
    },
    saveSettings(settings) {
      save('settings', settings);
    },

    // ---------- 지출 ----------
    getExpenses() {
      return load('expenses', []);
    },
    saveExpenses(list) {
      save('expenses', list);
    },

    // ---------- 계획 지출 ----------
    getPlans() {
      return load('plans', []);
    },
    savePlans(list) {
      save('plans', list);
    },

    // ---------- 추가 수입 (F9): 그 주기 보관본에 저장한다 ----------
    addExtraIncome(cycleStart, settings, income) {
      this.getSnapshot(cycleStart, settings); // 보관본이 아직 없으면 만든다
      const cycles = this.getCycles();
      const snap = cycles[cycleStart];
      snap.extraIncomes = [...(snap.extraIncomes || []), { id: this.newId(), ...income }];
      this.saveCycles(cycles);
    },
    removeExtraIncome(cycleStart, id) {
      const cycles = this.getCycles();
      const snap = cycles[cycleStart];
      if (!snap) return;
      snap.extraIncomes = (snap.extraIncomes || []).filter((i) => i.id !== id);
      this.saveCycles(cycles);
    },

    // ---------- 계획 지출 결제 (F10) ----------
    // [결제 완료]: "계획 지출" 표시가 붙은 지출 기록을 만들고 계획과 서로 연결한다.
    // 이 기록은 처음부터 예산에서 빼 둔 돈이라 계산 엔진이 변동지출에서 제외한다 (두 번 빼지 않기)
    payPlan(planId, date) {
      const plans = this.getPlans();
      const plan = plans.find((p) => p.id === planId);
      if (!plan || plan.paid) return null;
      const expense = {
        id: this.newId(),
        date,
        amount: plan.amount,
        category: plan.category,
        memo: plan.name,
        planned: true,
        planId: plan.id,
        createdAt: Date.now(),
      };
      this.saveExpenses([...this.getExpenses(), expense]);
      Object.assign(plan, { paid: true, paidDate: date, expenseId: expense.id });
      this.savePlans(plans);
      return expense;
    },

    // [되돌리기]: 연결된 지출 기록을 지우고 결제 전으로 돌린다
    unpayPlan(planId) {
      const plans = this.getPlans();
      const plan = plans.find((p) => p.id === planId);
      if (!plan) return;
      this.saveExpenses(this.getExpenses().filter((e) => e.planId !== planId));
      plan.paid = false;
      delete plan.paidDate;
      delete plan.expenseId;
      this.savePlans(plans);
    },

    // 계획 삭제: 결제한 계획이면 연결된 지출 기록도 같이 지운다
    deletePlan(planId) {
      this.saveExpenses(this.getExpenses().filter((e) => e.planId !== planId));
      this.savePlans(this.getPlans().filter((p) => p.id !== planId));
    },

    // 계획 지출 기록을 지출 목록에서 수정하면(실제 결제 금액이 달랐던 경우 등) 계획에도 반영한다
    syncPlanFromExpense(expense) {
      if (!expense.planId) return;
      const plans = this.getPlans();
      const plan = plans.find((p) => p.id === expense.planId);
      if (!plan) return;
      Object.assign(plan, { amount: expense.amount, category: expense.category, paidDate: expense.date });
      this.savePlans(plans);
    },

    // 계획 지출 기록을 지출 목록에서 지우면 계획은 결제 전으로 돌아간다
    detachPlanFromExpense(expense) {
      if (!expense.planId) return;
      const plans = this.getPlans();
      const plan = plans.find((p) => p.id === expense.planId);
      if (!plan) return;
      plan.paid = false;
      delete plan.paidDate;
      delete plan.expenseId;
      this.savePlans(plans);
    },

    // ---------- 무지출 날 (F19) ----------
    getNoSpendDays() {
      return load('noSpendDays', []);
    },
    addNoSpendDay(date) {
      const list = this.getNoSpendDays();
      if (!list.includes(date)) list.push(date);
      save('noSpendDays', list);
    },

    // ---------- 정산 회고 (F12): 주기마다 하나, 다시 하면 덮어쓴다 ----------
    getReflections() {
      return load('reflections', {});
    },
    getReflection(cycleStart) {
      return this.getReflections()[cycleStart] || null;
    },
    saveReflection(reflection) {
      const all = this.getReflections();
      all[reflection.cycleStart] = reflection;
      save('reflections', all);
    },

    // ---------- 주기별 설정 보관본 ----------
    getCycles() {
      return load('cycles', {});
    },
    saveCycles(cycles) {
      save('cycles', cycles);
    },

    // 보관본을 읽기만 한다 (없으면 null) — 지난 주기를 볼 때 사용
    peekSnapshot(cycleStart) {
      return this.getCycles()[cycleStart] || null;
    },

    // 이번 주기 보관본을 가져온다. 처음 보는 주기라면 현재 설정을 복사해서 만든다.
    // → 시작일이 지나 새 주기가 되면 자동으로 새 보관본이 생긴다 (PRD F7 주기 자동 전환)
    getSnapshot(cycleStart, settings) {
      const cycles = this.getCycles();
      if (!cycles[cycleStart]) {
        cycles[cycleStart] = {
          baseBudget: settings.baseBudget,
          fixedExpenses: copyList(settings.fixedExpenses),
          savingsGoal: settings.savingsGoal,
          extraIncomes: [],
        };
        this.saveCycles(cycles);
      }
      return cycles[cycleStart];
    },

    // 주기 중간에 설정을 바꾸면 이번 주기 보관본에도 반영한다 (추가 수입은 유지)
    updateSnapshot(cycleStart, settings) {
      const cycles = this.getCycles();
      const old = cycles[cycleStart] || { extraIncomes: [] };
      cycles[cycleStart] = {
        ...old,
        baseBudget: settings.baseBudget,
        fixedExpenses: copyList(settings.fixedExpenses),
        savingsGoal: settings.savingsGoal,
      };
      this.saveCycles(cycles);
    },

    // 주기 중간에 시작할 때 받은 "지금 남아 있는 돈" 저장 (balance가 null이면 지움)
    setOpening(cycleStart, balance, date) {
      const cycles = this.getCycles();
      const snap = cycles[cycleStart];
      if (!snap) return;
      if (balance === null) {
        delete snap.openingBalance;
        delete snap.openingDate;
      } else {
        snap.openingBalance = balance;
        snap.openingDate = date;
      }
      this.saveCycles(cycles);
    },

    // ---------- 예시 데이터 표시 ----------
    isSample() {
      return load('isSample', false) === true;
    },
    setSample(flag) {
      save('isSample', flag);
    },

    // 오늘얼마 데이터만 모두 지운다 (다른 사이트 데이터는 건드리지 않음)
    clearAll() {
      Object.keys(localStorage)
        .filter((key) => key.startsWith(PREFIX))
        .forEach((key) => localStorage.removeItem(key));
    },
  };

  global.Store = Store;
  // Node.js 테스트에서 require로 불러올 수 있게 한다 (테스트에서는 가짜 localStorage를 넣어 사용)
  if (typeof module !== 'undefined' && module.exports) module.exports = Store;
})(typeof window !== 'undefined' ? window : globalThis);
