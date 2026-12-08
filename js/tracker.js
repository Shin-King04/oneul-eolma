/*
 * 오늘얼마 — 페이스 트래커 페이지 (tracker.js)
 *   - 설정 마법사 3단계 (F1)
 *   - 지출 기록·수정·삭제 (F3, F4)
 *   - 주기별 지출 목록과 카테고리 필터 (F5)
 *   - 예산·설정 변경, 예시 데이터, 전체 초기화 (F1, F8)
 *   - 계획 지출·추가 수입 패널은 plan-income.js (F9, F10)
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  // 화면 상태
  let wizardStep = 1;
  let wizardFixed = null; // 마법사의 고정지출 편집기
  let settingsFixed = null; // 설정 패널의 고정지출 편집기
  let editingId = null; // 수정 중인 지출 id (없으면 새 기록)
  let filter = 'all'; // 카테고리 필터
  let viewCycle = null; // 목록에서 보고 있는 주기

  // =================================================================
  // 고정지출 편집기: 마법사와 설정 패널에서 같이 쓰는 작은 부품
  // =================================================================
  function createFixedEditor(container, initialList) {
    let list = initialList.map((f) => ({ ...f }));

    container.innerHTML = `
      <ul class="fixed-list"></ul>
      <div class="fixed-add">
        <input type="text" maxlength="15" placeholder="예: 통신비" aria-label="고정지출 이름">
        <div class="money-input"><input type="number" inputmode="numeric" min="1" step="1" placeholder="금액" aria-label="고정지출 금액"></div>
        <button type="button" class="btn btn-light btn-small">추가</button>
      </div>
      <p class="error"></p>`;

    const ul = container.querySelector('.fixed-list');
    const [nameInput, amountInput] = container.querySelectorAll('input');
    const addButton = container.querySelector('button');
    const errorEl = container.querySelector('.error');

    function draw() {
      ul.innerHTML = list.length
        ? list
            .map(
              (f) => `<li>
                <span>${App.escapeHtml(f.name)}</span>
                <span>${App.won(f.amount)}
                  <button type="button" class="icon-btn" data-id="${f.id}" aria-label="${App.escapeHtml(f.name)} 삭제">✕</button>
                </span>
              </li>`
            )
            .join('')
        : '<li class="hint">아직 등록한 고정지출이 없어요.</li>';
    }

    // 입력칸에 적힌 고정지출을 목록에 넣는다. 성공(또는 적힌 게 없음)이면 true
    function addPending() {
      const name = nameInput.value.trim();
      const amount = App.readNumber(amountInput);
      if (name === '' && amount === '') {
        errorEl.textContent = '';
        return true;
      }
      const error = name === '' ? '고정지출 이름을 적어 주세요.' : Budget.checkMoney(amount, { label: '고정지출 금액' });
      errorEl.textContent = error || '';
      if (error) return false;
      list.push({ id: Store.newId(), name, amount });
      nameInput.value = '';
      amountInput.value = '';
      draw();
      return true;
    }

    addButton.addEventListener('click', () => {
      if (addPending()) nameInput.focus();
    });
    // 입력칸에서 Enter를 누르면 바깥 폼이 제출되지 않고 "추가"가 되게 한다
    [nameInput, amountInput].forEach((input) =>
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          addButton.click();
        }
      })
    );
    ul.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-id]');
      if (!button) return;
      list = list.filter((f) => f.id !== button.dataset.id);
      draw();
    });

    draw();
    return {
      getList: () => list.map((f) => ({ ...f })),
      addPending, // 저장 전에 "추가"를 깜빡하고 적어만 둔 항목을 넣기 위해 사용
    };
  }

  // 설정 저장: 기본 설정과 이번 주기 보관본을 함께 바꾼다
  function applySettings(settings) {
    Store.saveSettings(settings);
    const cycle = Budget.getCycle(Budget.todayStr(), settings.startDay);
    Store.updateSnapshot(cycle.start, settings);
  }

  // =================================================================
  // 설정 마법사 (F1)
  // =================================================================
  function showSetup() {
    $('setup').hidden = false;
    $('main').hidden = true;
    $('sample-banner').hidden = true; // 설정 중에는 "내 데이터로 시작하기" 안내가 필요 없으니 숨긴다

    // 이미 내 설정이 있으면 그 값을 채워 두고, 예시 데이터라면 빈 칸으로 시작
    const saved = Store.isSample() ? null : Store.getSettings();
    $('w-start-day').value = saved ? saved.startDay : '';
    $('w-budget').value = saved ? saved.baseBudget : '';
    $('w-savings').value = saved && saved.savingsGoal ? saved.savingsGoal : '';
    // 다시 하는 경우, 이번 주기에 저장해 둔 "남아 있던 돈"이 있으면 채워 둔다
    const snap = saved ? Store.peekSnapshot(Budget.getCycle(Budget.todayStr(), saved.startDay).start) : null;
    $('w-opening').value = snap && typeof snap.openingBalance === 'number' ? snap.openingBalance : '';
    wizardFixed = createFixedEditor($('w-fixed'), saved ? saved.fixedExpenses : []);
    $('w-sample-note').hidden = !Store.isSample();
    App.showErrors('w-', ['start-day', 'budget', 'opening', 'savings'], {});
    goStep(1);
  }

  // 입력한 시작일 기준으로 오늘이 주기 첫날이 아니면(= 주기 중간에 시작) 이번 주기 정보를 돌려준다
  function midCycleInfo() {
    const today = Budget.todayStr();
    const cycle = Budget.getCycle(today, Number($('w-start-day').value));
    return cycle.start === today ? null : cycle;
  }

  // 2단계: 주기 중간에 시작하는 경우에만 "지금 남아 있는 돈"을 물어본다
  function updateOpeningField() {
    const cycle = midCycleInfo();
    $('w-opening-field').hidden = !cycle;
    if (cycle) {
      const passed = Budget.diffDays(Budget.todayStr(), cycle.start);
      $('w-opening-hint').textContent =
        `이번 주기(${App.formatShort(cycle.start)} ~ ${App.formatShort(cycle.end)})가 이미 ${passed}일 지났어요. ` +
        '이번 주기 돈 중에 지금 남아 있는 금액을 적어 주세요. 그동안 쓴 돈을 빼고 정확하게 계산해 드려요.';
    }
  }

  function goStep(n) {
    wizardStep = n;
    document.querySelectorAll('.wizard-step').forEach((el) => {
      el.hidden = Number(el.dataset.step) !== n;
    });
    document.querySelectorAll('.wizard-steps span').forEach((bar, i) => bar.classList.toggle('done', i < n));

    // 1단계의 "이전"은 이미 설정이 있을 때만 "취소"로 보여준다
    const canCancel = n === 1 && Store.getSettings() && !Store.isSample();
    $('w-prev').textContent = n === 1 ? '취소' : '이전';
    $('w-prev').style.visibility = n > 1 || canCancel ? 'visible' : 'hidden';
    $('w-skip').hidden = n !== 3;
    $('w-next').textContent = n === 3 ? '완료' : '다음';
    if (n === 2) updateOpeningField();

    const firstInput = document.querySelector(`.wizard-step[data-step="${n}"] input`);
    if (firstInput) firstInput.focus();
  }

  function onWizardSubmit(event) {
    event.preventDefault();

    if (wizardStep === 1) {
      const error = Budget.validateStartDay(App.readNumber($('w-start-day')));
      App.showErrors('w-', ['start-day'], { 'start-day': error });
      if (!error) goStep(2);
      return;
    }

    if (wizardStep === 2) {
      const budget = App.readNumber($('w-budget'));
      const errors = { budget: Budget.checkMoney(budget, { label: '기본 예산' }) };
      if (!$('w-opening-field').hidden && !errors.budget) {
        errors.opening = Budget.validateOpeningBalance(App.readNumber($('w-opening')), budget);
      }
      App.showErrors('w-', ['budget', 'opening'], errors);
      if (!errors.budget && !errors.opening) goStep(3);
      return;
    }

    // 3단계: 저축 목표는 비워 두면 0원
    const savingsRaw = App.readNumber($('w-savings'));
    const savings = savingsRaw === '' ? 0 : savingsRaw;
    const error = Budget.checkMoney(savings, { min: 0, label: '저축 목표' });
    App.showErrors('w-', ['savings'], { savings: error });
    if (error || !wizardFixed.addPending()) return;
    finishWizard(wizardFixed.getList(), savings);
  }

  function finishWizard(fixedExpenses, savingsGoal) {
    if (Store.isSample()) Store.clearAll(); // 예시 데이터는 지우고 내 데이터로 새로 시작

    const old = Store.getSettings() || Store.DEFAULT_SETTINGS;
    const today = Budget.todayStr();
    const settings = {
      ...Store.DEFAULT_SETTINGS,
      ...old,
      // 처음 설정한 날 (빈 날 안내는 이 날 이전을 보지 않는다). 다시 하는 경우에는 그대로 둔다
      startedAt: old.startedAt || today,
      startDay: Number($('w-start-day').value),
      baseBudget: Number($('w-budget').value),
      fixedExpenses,
      savingsGoal,
    };
    applySettings(settings);

    // 주기 중간에 시작했다면 "지금 남아 있는 돈"을 이번 주기에 기록, 첫날이면 지운다
    const cycle = Budget.getCycle(today, settings.startDay);
    const midCycle = cycle.start !== today;
    Store.setOpening(cycle.start, midCycle ? Number($('w-opening').value) : null, today);

    $('sample-banner').hidden = true;
    history.replaceState(null, '', 'tracker.html'); // 주소의 #setup 지우기
    showMain();
    App.toast('설정 완료! 오늘 써도 되는 돈을 확인해 보세요');
  }

  function onWizardPrev() {
    if (wizardStep > 1) {
      goStep(wizardStep - 1);
      return;
    }
    history.replaceState(null, '', 'tracker.html');
    showMain();
  }

  // =================================================================
  // 트래커 본문
  // =================================================================
  function showMain() {
    $('setup').hidden = true;
    $('main').hidden = false;
    $('sample-banner').hidden = !Store.isSample();
    viewCycle = null;
    fillSettingsForm();
    fillReminder();
    resetExpenseForm();
    PlanIncome.resetForms();
    renderAll();
  }

  function renderAll() {
    const state = App.getAppState();
    App.renderMissingBanner($('missing-banner'), state);
    App.renderTodayCard($('today-card'), state);
    PlanIncome.render();
    renderCalc(state);
    if (!viewCycle) viewCycle = state.v.cycle;
    renderList(state);
  }

  // 이번 주기 계산 내역: 오늘 권장액이 어떻게 나왔는지 그대로 보여준다
  function renderCalc(state) {
    const v = state.v;
    const row = (label, amount, sign) =>
      `<tr><td>${label}</td><td class="${sign === '−' ? 'minus' : ''}">${sign || ''} ${App.won(amount)}</td></tr>`;

    $('calc-body').innerHTML = `
      <table class="calc-table">
        ${row('기본 예산', v.baseBudget)}
        ${v.extraIncome ? row('추가 수입', v.extraIncome, '+') : ''}
        ${row('고정지출', v.fixedTotal, '−')}
        ${row('저축 목표', v.savingsGoal, '−')}
        ${v.plannedTotal ? row('계획 지출', v.plannedTotal, '−') : ''}
        <tr class="total"><td>쓸 수 있는 돈</td><td>${App.won(v.available)}</td></tr>
        ${v.hasOpening ? row('설정 전에 쓴 돈 (예산 − 설정 때 남은 돈)', v.spentBeforeSetup, '−') : ''}
        ${row(v.hasOpening ? '설정 후 어제까지 쓴 돈' : '어제까지 쓴 돈', v.spentBefore - v.spentBeforeSetup, '−')}
        <tr class="total"><td>오늘 아침 남은 돈</td><td>${App.won(Math.max(0, v.remainingBefore))}</td></tr>
        <tr><td>남은 날 (오늘 포함)</td><td>${v.remainingDays}일</td></tr>
        <tr class="total"><td>오늘 써도 되는 돈</td><td>${App.won(v.dailyAllowance)}</td></tr>
      </table>
      <p class="hint" style="margin-top:8px">오늘 써도 되는 돈 = 오늘 아침 남은 돈 ÷ 남은 날 (10원 단위 내림)</p>`;
  }

  function renderList(state) {
    const today = Budget.todayStr();
    const current = state.v.cycle;
    const isCurrent = viewCycle.start === current.start;

    $('cycle-label').textContent =
      `${App.formatShort(viewCycle.start)} ~ ${App.formatShort(viewCycle.end)}` + (isCurrent ? ' (이번)' : '');
    $('cycle-next').disabled = viewCycle.start >= current.start;
    $('cycle-prev').disabled = viewCycle.start <= Budget.addDays(today, -365);

    // 필터 버튼
    const chips = [{ id: 'all', emoji: '', name: '전체' }, ...Budget.CATEGORIES];
    $('filters').innerHTML = chips
      .map(
        (c) =>
          `<button type="button" class="filter-chip ${filter === c.id ? 'active' : ''}" data-filter="${c.id}" aria-pressed="${filter === c.id}">${c.emoji} ${c.name}</button>`
      )
      .join('');

    const inCycle = Store.getExpenses().filter((e) => Budget.isInCycle(e.date, viewCycle));
    const shown = filter === 'all' ? inCycle : inCycle.filter((e) => e.category === filter);
    const shownTotal = Budget.sumAmount(shown);

    if (filter === 'all') {
      $('filter-total').innerHTML = `이 주기 지출 합계 <strong>${App.won(shownTotal)}</strong> (${shown.length}건)`;
    } else {
      const c = Budget.findCategory(filter);
      const all = Budget.sumAmount(inCycle);
      const percent = all > 0 ? Math.round((shownTotal / all) * 100) : 0;
      $('filter-total').innerHTML = `${c.emoji} ${c.name} 합계 <strong>${App.won(shownTotal)}</strong> (${shown.length}건) · 전체의 ${percent}%`;
    }

    if (!shown.length) {
      $('expense-list').innerHTML = `<p class="empty-state">${
        filter === 'all' ? '이 주기에는 아직 기록이 없어요.' : '이 카테고리 기록이 없어요.'
      }</p>`;
      return;
    }

    // 날짜별로 묶기 (최신 날짜 먼저, 같은 날은 나중에 기록한 것 먼저)
    const sorted = shown.slice().sort((a, b) => (a.date === b.date ? (b.createdAt || 0) - (a.createdAt || 0) : a.date < b.date ? 1 : -1));
    const groups = [];
    sorted.forEach((e) => {
      const last = groups[groups.length - 1];
      if (last && last.date === e.date) last.items.push(e);
      else groups.push({ date: e.date, items: [e] });
    });

    $('expense-list').innerHTML = groups
      .map(
        (g) => `
        <div class="day-group">
          <div class="day-head"><span>${App.formatDateKo(g.date)}${g.date === today ? ' · 오늘' : ''}</span><span>${App.won(Budget.sumAmount(g.items))}</span></div>
          ${g.items.map((e) => App.expenseItemHtml(e, true)).join('')}
        </div>`
      )
      .join('');
  }

  // ---------- 지출 입력 폼 ----------
  function resetExpenseForm() {
    const today = Budget.todayStr();
    editingId = null;
    $('e-amount').value = '';
    $('e-memo').value = '';
    $('e-date').value = today;
    $('e-date').max = today;
    $('e-date').min = Budget.addDays(today, -365);
    $('form-title').textContent = '지출 기록하기';
    $('e-submit').textContent = '기록하기';
    $('e-cancel').hidden = true;
    App.showErrors('e-', ['amount', 'category', 'memo', 'date'], {});
  }

  function onExpenseSubmit(event) {
    event.preventDefault();
    const today = Budget.todayStr();
    const data = {
      amount: App.readNumber($('e-amount')),
      category: $('e-category').value,
      memo: $('e-memo').value.trim(),
      date: $('e-date').value,
    };

    const result = Budget.validateExpense(data, today);
    App.showErrors('e-', ['amount', 'category', 'memo', 'date'], result.errors);
    if (!result.ok) return;

    const list = Store.getExpenses();
    const index = editingId ? list.findIndex((e) => e.id === editingId) : -1;
    let message;
    if (index >= 0) {
      list[index] = { ...list[index], ...data };
      message = '수정했어요';
      // 계획 지출의 결제 기록이면 계획 금액·날짜도 같이 맞춘다 (실제 결제 금액이 달랐던 경우)
      if (list[index].planId) {
        Store.syncPlanFromExpense(list[index]);
        message = '수정했어요. 계획 지출 금액에도 반영했어요';
      }
    } else {
      list.push({ id: Store.newId(), ...data, planned: false, createdAt: Date.now() });
      message = '기록했어요';
    }
    Store.saveExpenses(list);

    // 지난 주기 날짜로 기록했다면 목록을 그 주기로 옮겨서 바로 보이게 한다
    if (!Budget.isInCycle(data.date, viewCycle)) {
      viewCycle = Budget.getCycle(data.date, Store.getSettings().startDay);
      message += ` (${App.formatShort(viewCycle.start)} ~ ${App.formatShort(viewCycle.end)} 주기)`;
    }

    resetExpenseForm();
    renderAll();
    App.toast(message);
  }

  function startEdit(id) {
    const expense = Store.getExpenses().find((e) => e.id === id);
    if (!expense) return;
    editingId = id;
    $('e-amount').value = expense.amount;
    $('e-category').value = expense.category;
    $('e-memo').value = expense.memo || '';
    $('e-date').value = expense.date;
    $('form-title').textContent = '지출 수정하기';
    $('e-submit').textContent = '수정 완료';
    $('e-cancel').hidden = false;
    $('expense-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('e-amount').focus({ preventScroll: true });
  }

  function deleteExpense(id) {
    const list = Store.getExpenses();
    const expense = list.find((e) => e.id === id);
    if (!expense) return;
    const c = Budget.findCategory(expense.category);
    const ok = confirm(
      `이 지출을 삭제할까요?\n\n${App.formatDateKo(expense.date)} · ${expense.memo || c.name} · ${App.won(expense.amount)}` +
        (expense.planId ? '\n\n계획 지출의 결제 기록이에요. 삭제하면 계획은 결제 전으로 돌아가요.' : '')
    );
    if (!ok) return;
    Store.saveExpenses(list.filter((e) => e.id !== id));
    Store.detachPlanFromExpense(expense);
    if (editingId === id) resetExpenseForm();
    renderAll();
    App.toast('삭제했어요');
  }

  // ---------- 설정 패널 ----------
  function fillSettingsForm() {
    const s = Store.getSettings();
    $('s-start-day').value = s.startDay;
    $('s-budget').value = s.baseBudget;
    $('s-savings').value = s.savingsGoal;
    settingsFixed = createFixedEditor($('s-fixed'), s.fixedExpenses);
    $('s-tone').innerHTML = Messages.TONES.map(
      (t) => `<option value="${t.id}" ${t.id === s.tone ? 'selected' : ''}>${t.name}</option>`
    ).join('');
    $('s-unit-name').value = s.unitName;
    $('s-unit-price').value = s.unitPrice;
    $('s-wage').value = s.hourlyWage;
    App.showErrors('s-', ['start-day', 'budget', 'savings', 'unit', 'wage'], {});
  }

  function onSettingsSubmit(event) {
    event.preventDefault();
    const startDay = App.readNumber($('s-start-day'));
    const budget = App.readNumber($('s-budget'));
    const savingsRaw = App.readNumber($('s-savings'));
    const savings = savingsRaw === '' ? 0 : savingsRaw;
    const unitName = $('s-unit-name').value.trim();
    const unitPrice = App.readNumber($('s-unit-price'));
    const wage = App.readNumber($('s-wage'));

    const errors = {
      'start-day': Budget.validateStartDay(startDay),
      budget: Budget.checkMoney(budget, { label: '기본 예산' }),
      savings: Budget.checkMoney(savings, { min: 0, label: '저축 목표' }),
      // 가격이 0원이면 "몇 개" 계산에서 0으로 나누게 되므로 100원 이상만 받는다
      unit:
        unitName === ''
          ? '환산 품목 이름을 적어 주세요.'
          : Budget.checkMoney(unitPrice, { min: 100, label: '환산 품목 가격' }) &&
            '가격은 100원 이상이어야 해요. 무료라면 다른 품목을 기준으로 골라 보세요. (예: 치킨 한 마리)',
      wage: Budget.checkMoney(wage, { min: 100, label: '알바 시급' }),
    };
    App.showErrors('s-', ['start-day', 'budget', 'savings', 'wage'], errors);
    $('s-unit-error').textContent = errors.unit || '';
    const hasError = Object.values(errors).some(Boolean);
    if (hasError || !settingsFixed.addPending()) return;

    const old = Store.getSettings();

    // 주기 중간에 돈 받는 날을 바꾸면 주기가 새로 계산된다는 것을 먼저 알려준다
    if (old.startDay !== startDay) {
      const today = Budget.todayStr();
      const next = Budget.getCycle(today, startDay);
      const message =
        `돈 받는 날을 매달 ${startDay}일로 바꾸면 이번 주기가 ` +
        `${App.formatShort(next.start)} ~ ${App.formatShort(next.end)}로 새로 계산돼요.` +
        (next.start !== today
          ? '\n\n이미 지난 날에 쓴 돈까지 정확히 반영하려면, 저장한 뒤 [설정 마법사 다시 하기]에서 지금 남아 있는 돈을 적어 주세요.'
          : '') +
        '\n\n계속할까요?';
      if (!confirm(message)) return;
    }
    applySettings({
      ...old,
      startDay,
      baseBudget: budget,
      savingsGoal: savings,
      fixedExpenses: settingsFixed.getList(),
      tone: $('s-tone').value,
      unitName,
      unitPrice,
      hourlyWage: wage,
    });

    viewCycle = null; // 시작일이 바뀌었을 수 있으니 이번 주기로 다시 맞춘다
    renderAll();
    PlanIncome.resetForms(); // 주기가 바뀌었으면 날짜 범위도 바뀐다
    App.toast(old.startDay !== startDay ? `돈 받는 날을 매달 ${startDay}일로 바꿨어요` : '설정을 저장했어요');
  }

  // ---------- 기록 리마인더 (F19) ----------
  // 캘린더 일정의 설명에 넣을 사이트 주소 (배포하면 Vercel 주소가 된다)
  function siteUrl() {
    return new URL('index.html', location.href).href;
  }

  function reminderOptions() {
    return {
      time: $('r-time').value,
      startDate: Budget.todayStr(),
      url: siteUrl(),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  }

  function fillReminder() {
    const s = Store.getSettings();
    $('r-time').value = s.reminderTime;
    updateGoogleLink();
    renderReminderStatus();
  }

  function renderReminderStatus() {
    const s = Store.getSettings();
    $('r-status').hidden = !s.reminderAddedAt;
    if (s.reminderAddedAt) {
      // 사용자가 캘린더 화면에서 실제로 저장했는지는 알 수 없으므로 "버튼을 눌렀다"까지만 말한다
      $('r-status').textContent = `✅ ${App.formatDateKo(s.reminderAddedAt)}에 매일 ${s.reminderTime} 알림 추가를 시작했어요. 캘린더에 일정이 들어갔는지 확인해 보세요.`;
    }
  }

  function updateGoogleLink() {
    if (Reminder.isValidTime($('r-time').value)) $('r-google').href = Reminder.buildGoogleUrl(reminderOptions());
  }

  // 시간을 바꾸면 바로 저장해 두고, 구글 캘린더 주소도 새 시간으로 바꾼다
  function onReminderTimeChange() {
    const error = Reminder.validateTime($('r-time').value);
    $('r-time-error').textContent = error;
    if (error) return;
    Store.saveSettings({ ...Store.getSettings(), reminderTime: $('r-time').value });
    updateGoogleLink();
  }

  // 버튼을 누를 때 시간을 다시 확인하고, 추가한 날을 기록한다 (홈 안내 숨기기)
  function beforeAddReminder(event) {
    const error = Reminder.validateTime($('r-time').value);
    $('r-time-error').textContent = error;
    if (error) {
      if (event) event.preventDefault();
      $('r-time').focus();
      return false;
    }
    Store.saveSettings({ ...Store.getSettings(), reminderTime: $('r-time').value, reminderAddedAt: Budget.todayStr() });
    renderReminderStatus();
    return true;
  }

  function onGoogleClick(event) {
    if (!beforeAddReminder(event)) return;
    $('r-google').href = Reminder.buildGoogleUrl(reminderOptions()); // 새 창은 링크가 그대로 연다
  }

  function onIcsClick() {
    if (!beforeAddReminder()) return;
    const ics = Reminder.buildIcs(reminderOptions());
    // 서버 없이 브라우저 안에서 파일을 만들어 내려받게 한다
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'oneul-eolma-reminder.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    App.toast('📥 파일을 열어 캘린더에 추가해 주세요');
  }

  function openReminderPanel() {
    $('reminder').open = true;
    $('reminder').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // 빈 날 안내의 [기록하기]로 들어오면(tracker.html?date=...) 그 날짜로 기록 폼을 연다
  function applyDateParam() {
    const date = new URLSearchParams(location.search).get('date');
    if (!date) return;
    history.replaceState(null, '', 'tracker.html' + location.hash); // 새로고침해도 다시 적용되지 않게
    const today = Budget.todayStr();
    if (!Budget.isValidDateStr(date) || date >= today || date < Budget.addDays(today, -365)) return;
    $('e-date').value = date;
    $('expense-section').scrollIntoView({ block: 'start' });
    $('e-amount').focus();
    App.toast(`${App.formatDateKo(date)} 지출을 기록해 주세요`);
  }

  function onSampleClick() {
    const hasMyData = Store.getSettings() && !Store.isSample();
    if (hasMyData && !confirm('예시 데이터를 불러오면 지금까지의 설정과 기록이 모두 지워져요. 계속할까요?')) return;
    Sample.loadSampleData();
    location.href = 'tracker.html';
  }

  function onResetClick() {
    if (!confirm('모든 설정과 기록을 지울까요?\n지운 데이터는 되돌릴 수 없어요.')) return;
    Store.clearAll();
    location.href = 'index.html';
  }

  // =================================================================
  // 시작
  // =================================================================
  document.addEventListener('DOMContentLoaded', () => {
    // 카테고리 선택 목록
    $('e-category').innerHTML = Budget.CATEGORIES.map((c) => `<option value="${c.id}">${c.emoji} ${c.name}</option>`).join('');

    // 이벤트 연결 (한 번만)
    $('wizard').addEventListener('submit', onWizardSubmit);
    $('w-prev').addEventListener('click', onWizardPrev);
    $('w-skip').addEventListener('click', () => finishWizard([], 0));

    $('expense-form').addEventListener('submit', onExpenseSubmit);
    $('e-cancel').addEventListener('click', resetExpenseForm);

    $('expense-list').addEventListener('click', (event) => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      if (button.dataset.action === 'edit') startEdit(button.dataset.id);
      if (button.dataset.action === 'delete') deleteExpense(button.dataset.id);
    });

    $('filters').addEventListener('click', (event) => {
      const button = event.target.closest('button[data-filter]');
      if (!button) return;
      filter = button.dataset.filter;
      renderList(App.getAppState());
    });

    $('cycle-prev').addEventListener('click', () => {
      viewCycle = Budget.prevCycle(viewCycle, Store.getSettings().startDay);
      renderList(App.getAppState());
    });
    $('cycle-next').addEventListener('click', () => {
      viewCycle = Budget.nextCycle(viewCycle, Store.getSettings().startDay);
      renderList(App.getAppState());
    });

    $('settings-form').addEventListener('submit', onSettingsSubmit);
    $('btn-rewizard').addEventListener('click', () => {
      location.hash = 'setup'; // hashchange → showSetup()
      window.scrollTo(0, 0);
    });
    PlanIncome.init({ onChange: renderAll });

    $('r-time').addEventListener('change', onReminderTimeChange);
    $('r-google').addEventListener('click', onGoogleClick);
    $('r-ics').addEventListener('click', onIcsClick);

    $('btn-sample').addEventListener('click', onSampleClick);
    $('btn-reset').addEventListener('click', onResetClick);

    // 같은 페이지에서 #setup 링크를 눌렀을 때 (예시 데이터 안내 띠)
    window.addEventListener('hashchange', () => {
      if (location.hash === '#setup') showSetup();
      if (location.hash === '#reminder') openReminderPanel();
    });

    if (!Store.getSettings() || location.hash === '#setup') {
      showSetup();
    } else {
      showMain();
      applyDateParam();
      if (location.hash === '#reminder') openReminderPanel();
    }
  });
})();
