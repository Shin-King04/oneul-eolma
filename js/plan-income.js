/*
 * 오늘얼마 — 트래커의 계획 지출(F10)·추가 수입(F9) 패널 (plan-income.js)
 *
 * 계산은 budget.js, 저장은 storage.js가 맡고 여기서는 화면만 다룬다.
 * 값이 바뀌면 tracker.js가 넘겨준 onChange()를 불러 오늘 권장액·목록을 다시 그린다.
 */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  let onChange = () => {};

  // 오늘 기준 이번 주기와, 추가 수입을 넣을 수 있는 가장 이른 날
  function context() {
    const state = App.getAppState();
    const v = state.v;
    const snap = Store.peekSnapshot(v.cycle.start) || {};
    // 주기 중간에 시작했다면 설정한 날부터 (그 전 수입은 설정 때 적은 남은 돈에 이미 들어 있음)
    const minIncomeDate = v.hasOpening ? snap.openingDate : v.cycle.start;
    return { state, v, snap, minIncomeDate };
  }

  // 'D-5' / '오늘' / '날짜 지남'
  function dday(date, today) {
    const n = Budget.diffDays(date, today);
    if (n > 0) return `D-${n}`;
    if (n === 0) return '오늘';
    return '날짜 지남';
  }

  // =================================================================
  // 계획 지출 (F10)
  // =================================================================
  function planItemHtml(p, today) {
    const c = Budget.findCategory(p.category);
    const name = App.escapeHtml(p.name);
    let status;
    let actions;
    if (p.paid) {
      status = `<span class="plan-status is-paid">✅ ${App.formatShort(p.paidDate)} 결제 완료</span>`;
      actions = `<button type="button" class="btn btn-light btn-small" data-plan-action="unpay" data-id="${p.id}">되돌리기</button>`;
    } else {
      const late = p.date < today;
      status = `<span class="plan-status ${late ? 'is-late' : ''}">${App.formatShort(p.date)} · ${dday(p.date, today)}${
        late ? ' · 결제했다면 눌러 주세요' : ''
      }</span>`;
      actions = `<button type="button" class="btn btn-primary btn-small" data-plan-action="pay" data-id="${p.id}">결제 완료</button>`;
    }
    return `
      <div class="plan-item ${p.paid ? 'paid' : ''}">
        <span class="expense-emoji" aria-hidden="true">${c.emoji}</span>
        <div class="expense-main">
          <div class="expense-memo">${name}</div>
          ${status}
        </div>
        <span class="expense-amount">${App.won(p.amount)}</span>
        <div class="plan-actions">
          ${actions}
          <button type="button" class="icon-btn" data-plan-action="delete" data-id="${p.id}" aria-label="${name} 삭제">🗑️</button>
        </div>
      </div>`;
  }

  function renderPlans(v) {
    const today = v.today;
    const all = Store.getPlans();
    // 이번 주기에 속한 계획 + 아직 결제 전인 다음 주기 이후 계획 (지난 주기 계획은 기록으로만 남김)
    const current = all.filter((p) => Budget.isInCycle(Budget.planDate(p), v.cycle));
    const later = all.filter((p) => !p.paid && p.date > v.cycle.end);
    const byDate = (a, b) => (Budget.planDate(a) < Budget.planDate(b) ? -1 : 1);

    // 접힌 상태에서도 보이는 요약 (모바일에서 한 줄에 들어가게 짧게)
    $('plan-meta').textContent = current.length ? `${current.length}건 · ${App.won(Budget.sumAmount(current))}` : '';

    let html = '';
    if (current.length) {
      html += `<p class="sub-head">이번 주기 <span>예산에서 미리 뺀 돈 ${App.won(Budget.sumAmount(current))}</span></p>`;
      html += current.sort(byDate).map((p) => planItemHtml(p, today)).join('');
    }
    if (later.length) {
      html += `<p class="sub-head">다음 주기 이후 <span>그 주기가 되면 빠져요</span></p>`;
      html += later.sort(byDate).map((p) => planItemHtml(p, today)).join('');
    }
    $('plan-list').innerHTML = html || '<p class="empty-state">아직 등록한 계획 지출이 없어요.<br>여행 예약처럼 큰돈이 나갈 일을 미리 적어 두세요.</p>';
  }

  function resetPlanForm(v) {
    $('p-name').value = '';
    $('p-amount').value = '';
    $('p-date').value = '';
    $('p-date').min = v.cycle.start;
    $('p-date').max = Budget.addDays(v.today, 365);
    App.showErrors('p-', ['name', 'amount', 'category', 'date'], {});
  }

  function onPlanSubmit(event) {
    event.preventDefault();
    const { v } = context();
    const data = {
      name: $('p-name').value.trim(),
      amount: App.readNumber($('p-amount')),
      category: $('p-category').value,
      date: $('p-date').value,
    };
    const result = Budget.validatePlan(data, v.today, v.cycle.start);
    App.showErrors('p-', ['name', 'amount', 'category', 'date'], result.errors);
    if (!result.ok) return;

    Store.savePlans([...Store.getPlans(), { id: Store.newId(), ...data, paid: false }]);
    resetPlanForm(v);
    onChange();
    const inThisCycle = Budget.isInCycle(data.date, v.cycle);
    App.toast(inThisCycle ? `🗓️ 계획 추가! 이번 주기 예산에서 ${App.won(data.amount)}을 미리 빼 뒀어요` : '🗓️ 계획 추가! 그 주기가 되면 예산에서 빠져요');
  }

  function onPlanAction(event) {
    const button = event.target.closest('button[data-plan-action]');
    if (!button) return;
    const { v } = context();
    const plan = Store.getPlans().find((p) => p.id === button.dataset.id);
    if (!plan) return;
    const action = button.dataset.planAction;

    if (action === 'pay') {
      // 다음 주기로 잡은 계획을 지금 결제하면, 돈이 실제로 나간 이번 주기 예산에서 빠진다
      if (plan.date > v.cycle.end) {
        const ok = confirm(
          `"${plan.name}" 계획은 다음 주기(${App.formatShort(plan.date)})로 계획한 지출이에요.\n` +
            `오늘 결제하면 이번 주기 예산에서 ${App.won(plan.amount)}이 빠져서 하루 권장액이 줄어들어요.\n\n계속할까요?`
        );
        if (!ok) return;
      }
      Store.payPlan(plan.id, v.today);
      onChange();
      App.toast(
        plan.date > v.cycle.end
          ? `✅ "${plan.name}" 결제 완료! 이번 주기 예산에 반영했어요`
          : `✅ "${plan.name}" 결제 완료! 미리 빼 둔 돈이라 오늘 권장액은 그대로예요`
      );
    }

    if (action === 'unpay') {
      if (!confirm(`"${plan.name}" 계획을 결제 전으로 되돌릴까요?\n지출 목록의 결제 기록도 함께 지워져요.`)) return;
      Store.unpayPlan(plan.id);
      onChange();
      App.toast('결제 전으로 되돌렸어요');
    }

    if (action === 'delete') {
      const message = plan.paid
        ? `"${plan.name}" 계획을 삭제할까요?\n이미 결제한 계획이라 지출 목록의 결제 기록도 함께 지워져요.`
        : `"${plan.name}" 계획을 삭제할까요?\n미리 빼 둔 ${App.won(plan.amount)}이 다시 예산으로 돌아와요.`;
      if (!confirm(message)) return;
      Store.deletePlan(plan.id);
      onChange();
      App.toast('계획을 삭제했어요');
    }
  }

  // =================================================================
  // 추가 수입 (F9)
  // =================================================================
  function renderIncomes(v, snap) {
    const list = (snap.extraIncomes || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const total = Budget.sumAmount(list);
    $('income-meta').textContent = list.length ? `+${App.won(total)}` : '';
    $('income-list').innerHTML = list.length
      ? list
          .map(
            (i) => `
          <div class="plan-item">
            <span class="expense-emoji" aria-hidden="true">💵</span>
            <div class="expense-main">
              <div class="expense-memo">${App.escapeHtml(i.name || '추가 수입')}</div>
              <span class="plan-status">${App.formatDateKo(i.date)}</span>
            </div>
            <span class="expense-amount income">+${App.won(i.amount)}</span>
            <div class="plan-actions">
              <button type="button" class="icon-btn" data-income-id="${i.id}" aria-label="${App.escapeHtml(i.name || '추가 수입')} 삭제">🗑️</button>
            </div>
          </div>`
          )
          .join('')
      : '<p class="empty-state">이번 주기에 더한 수입이 없어요.</p>';
  }

  function resetIncomeForm(v, minDate) {
    $('i-name').value = '';
    $('i-amount').value = '';
    $('i-date').value = v.today;
    $('i-date').min = minDate;
    $('i-date').max = v.today;
    App.showErrors('i-', ['name', 'amount', 'date'], {});
  }

  function onIncomeSubmit(event) {
    event.preventDefault();
    const { state, v, minIncomeDate } = context();
    const data = {
      name: $('i-name').value.trim(),
      amount: App.readNumber($('i-amount')),
      date: $('i-date').value,
    };
    const result = Budget.validateIncome(data, v.today, minIncomeDate, v.hasOpening);
    App.showErrors('i-', ['name', 'amount', 'date'], result.errors);
    if (!result.ok) return;

    const before = v.dailyAllowance;
    Store.addExtraIncome(v.cycle.start, state.settings, { ...data, name: data.name || '추가 수입' });
    resetIncomeForm(v, minIncomeDate);
    onChange();
    const after = App.getAppState().v.dailyAllowance;
    App.toast(`💵 ${App.won(data.amount)} 추가! 오늘 써도 되는 돈 ${App.won(before)} → ${App.won(after)}`);
  }

  function onIncomeDelete(event) {
    const button = event.target.closest('button[data-income-id]');
    if (!button) return;
    const { v, snap } = context();
    const income = (snap.extraIncomes || []).find((i) => i.id === button.dataset.incomeId);
    if (!income) return;
    if (!confirm(`"${income.name}" ${App.won(income.amount)}을 지울까요?\n하루 권장액이 다시 줄어들어요.`)) return;
    Store.removeExtraIncome(v.cycle.start, income.id);
    onChange();
    App.toast('추가 수입을 지웠어요');
  }

  // =================================================================
  // 공개 함수
  // =================================================================
  function render() {
    const { v, snap } = context();
    renderPlans(v);
    renderIncomes(v, snap);
  }

  // 폼 초기화 (트래커 화면을 처음 열 때, 설정이 바뀐 뒤)
  function resetForms() {
    const { v, minIncomeDate } = context();
    resetPlanForm(v);
    resetIncomeForm(v, minIncomeDate);
  }

  function init(options) {
    onChange = options.onChange;
    $('p-category').innerHTML = Budget.CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === 'leisure' ? 'selected' : ''}>${c.emoji} ${c.name}</option>`).join('');
    $('plan-form').addEventListener('submit', onPlanSubmit);
    $('plan-list').addEventListener('click', onPlanAction);
    $('income-form').addEventListener('submit', onIncomeSubmit);
    $('income-list').addEventListener('click', onIncomeDelete);
  }

  global.PlanIncome = { init, render, resetForms };
})(window);
