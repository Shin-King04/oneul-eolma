/*
 * 오늘얼마 — 홈 페이지 (home.js)
 *   - 처음 방문(설정 없음): 서비스 소개 + [3단계로 시작하기] / [예시 데이터로 둘러보기]
 *   - 다시 방문: 오늘 써도 되는 돈 카드, 주기 진행, 빠른 기록, 오늘 기록
 *   - 새 주기 첫 7일: 지난 주기 정산 회고(F12) 알림 / 지난 회고에서 남긴 다짐 보여주기
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  function render() {
    const state = App.getAppState();

    if (!state) {
      $('welcome').hidden = false;
      $('dashboard').hidden = true;
      return;
    }

    $('welcome').hidden = true;
    $('dashboard').hidden = false;
    App.renderMissingBanner($('missing-banner'), state);
    // 아직 캘린더 리마인더를 추가하지 않았다면 빠른 기록 아래에 안내를 보여준다
    $('reminder-tip').hidden = Boolean(state.settings.reminderAddedAt);
    App.renderTodayCard($('today-card'), state);
    App.renderCycleCard($('cycle-card'), state);
    renderReflectBanner(state);
    renderPledge(state);
    renderTodayList(state.v.today);
  }

  const REFLECT_NOTICE_DAYS = 7; // 새 주기가 시작되고 7일 동안만 알린다

  // 새 주기가 시작됐는데 지난 주기 회고를 아직 안 했으면 알린다
  // (지난 주기에 계획 지출이 아닌 기록이 있고, 회고가 없거나 주기 중간에 한 점검뿐일 때)
  function renderReflectBanner(state) {
    const { v, settings } = state;
    const el = $('reflect-banner');
    const day = v.cycle.totalDays - v.remainingDays + 1; // 이번 주기 며칠째
    const prev = Budget.prevCycle(v.cycle, settings.startDay);
    const saved = Store.getReflection(prev.start);
    const hasRecords = Store.getExpenses().some((e) => !e.planned && Budget.isInCycle(e.date, prev));
    const show = day <= REFLECT_NOTICE_DAYS && hasRecords && (!saved || saved.partial);
    el.hidden = !show;
    if (!show) return;
    el.innerHTML = `
      <div class="missing-text">
        <strong>📝 새 주기가 시작됐어요! 지난 주기를 돌아볼까요?</strong>
        <span>${App.formatShort(prev.start)} ~ ${App.formatShort(prev.end)} 주기의 큰 지출에 "꼭 필요했나요?"로 답해 보세요. 1~2분이면 끝나요.</span>
      </div>
      <div class="btn-row">
        <a class="btn btn-primary btn-small" href="report.html?cycle=${prev.start}#reflect">회고하기</a>
      </div>`;
  }

  // 지난 주기 회고에서 남긴 다짐을 주기 카드 아래에 보여준다
  function renderPledge(state) {
    const prev = Budget.prevCycle(state.v.cycle, state.settings.startDay);
    const saved = Store.getReflection(prev.start);
    if (!saved || !saved.pledge) return;
    $('cycle-card').insertAdjacentHTML(
      'beforeend',
      `<p class="pledge-line">📌 이번 주기 다짐: “${App.escapeHtml(saved.pledge)}”</p>`
    );
  }

  function renderTodayList(today) {
    const list = Store.getExpenses()
      .filter((e) => e.date === today)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    $('today-list').innerHTML = list.length
      ? list.map((e) => App.expenseItemHtml(e, false)).join('') +
        '<p class="hint" style="margin-top:10px"><a href="tracker.html">전체 기록 보기·수정하기 →</a></p>'
      : '<p class="empty-state">아직 오늘 기록이 없어요.<br>결제하고 바로 적어 보세요!</p>';
  }

  // 빠른 기록: 금액과 카테고리만 입력 (PRD 목표 G2: 입력 2개, 10초)
  function onQuickSubmit(event) {
    event.preventDefault();
    const today = Budget.todayStr();
    const checked = document.querySelector('input[name="quick-category"]:checked');
    const data = {
      amount: App.readNumber($('quick-amount')),
      category: checked ? checked.value : '',
      date: today,
      memo: '',
    };

    const result = Budget.validateExpense(data, today);
    App.showErrors('quick-', ['amount', 'category'], result.errors);
    if (!result.ok) return;

    const expenses = Store.getExpenses();
    expenses.push({ id: Store.newId(), ...data, planned: false, createdAt: Date.now() });
    Store.saveExpenses(expenses);

    $('quick-amount').value = '';
    render();
    // 빠른 기록 칸은 화면 아래쪽이라 위의 카드가 안 보일 수 있어서, 알림에 남은 돈을 같이 보여준다
    const c = Budget.findCategory(data.category);
    const left = App.getAppState().v.todayLeft;
    App.toast(
      `${c.emoji} ${App.won(data.amount)} 기록! ` +
        (left >= 0 ? `오늘 남은 돈 ${App.won(left)}` : `오늘 ${App.won(-left)} 초과`)
    );
  }

  function onSampleClick() {
    Sample.loadSampleData();
    location.reload(); // 예시 데이터 안내 띠까지 새로 그리기 위해 다시 불러온다
  }

  document.addEventListener('DOMContentLoaded', () => {
    App.renderCategoryChips($('quick-categories'), 'quick-category', 'food');
    $('quick-form').addEventListener('submit', onQuickSubmit);
    $('btn-sample').addEventListener('click', onSampleClick);
    render();
  });
})();
