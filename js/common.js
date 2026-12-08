/*
 * 오늘얼마 — 모든 페이지가 함께 쓰는 기능 (common.js)
 *   - 금액·날짜 표시 형식
 *   - 현재 상태 계산 (설정 + 지출 → 오늘 권장액)
 *   - "오늘 써도 되는 돈" 카드 그리기 (홈과 트래커가 같이 사용)
 *   - 내비게이션 현재 페이지 표시, 예시 데이터 안내 띠, 토스트 알림
 */
(function (global) {
  'use strict';

  const won = Messages.won;

  // 사용자가 입력한 글자(메모 등)를 innerHTML로 넣을 때 HTML 태그로 실행되지 않게 바꾼다 (XSS 방지)
  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  // '2026-12-05' → '12월 5일 (토)'
  function formatDateKo(dateStr) {
    const d = Budget.parseDate(dateStr);
    return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
  }

  // '2026-12-05' → '12.5'
  function formatShort(dateStr) {
    const d = Budget.parseDate(dateStr);
    return `${d.getMonth() + 1}.${d.getDate()}`;
  }

  // 상태 표시: 색만으로 전달하지 않도록 아이콘과 글자를 함께 쓴다 (PRD UX 원칙 4)
  const STATUS_META = {
    ok: { icon: '✅', label: '여유' },
    caution: { icon: '⚠️', label: '주의' },
    over: { icon: '🚨', label: '초과' },
    empty: { icon: '🚨', label: '예산 소진' },
    invalid: { icon: '⚙️', label: '설정 확인' },
  };

  // 설정과 저장된 기록으로 오늘 상태를 계산한다. 설정이 없으면(첫 방문) null
  function getAppState() {
    const settings = Store.getSettings();
    if (!settings) return null;
    const today = Budget.todayStr();
    // 리마인더 기능 이전에 만든 설정에는 처음 설정한 날이 없으므로 오늘로 채운다
    if (!settings.startedAt) {
      settings.startedAt = today;
      Store.saveSettings(settings);
    }
    const cycle = Budget.getCycle(today, settings.startDay);
    const snapshot = Store.getSnapshot(cycle.start, settings);
    const v = Budget.calcToday({
      startDay: settings.startDay,
      snapshot,
      expenses: Store.getExpenses(),
      plans: Store.getPlans(),
      today,
    });
    return { settings, v };
  }

  // "오늘 써도 되는 돈" 카드
  function renderTodayCard(el, state) {
    const { settings, v } = state;
    const meta = STATUS_META[v.status];
    const leftText = v.todayLeft < 0 ? '−' + won(-v.todayLeft) : won(v.todayLeft);

    el.className = 'card today-card status-' + v.status;
    el.innerHTML = `
      <div class="today-top">
        <span class="today-label">오늘 써도 되는 돈</span>
        <span class="status-badge">${meta.icon} ${meta.label}</span>
      </div>
      <p class="today-amount">${won(v.dailyAllowance)}</p>
      <div class="today-sub">
        <div><span>오늘 쓴 돈</span><strong>${won(v.spentToday)}</strong></div>
        <div><span>오늘 남은 돈</span><strong class="left">${leftText}</strong></div>
      </div>
      <p class="coach">💬 ${escapeHtml(Messages.coachMessage(v, settings.tone))}</p>
    `;
  }

  // 주기 진행 카드: 기간 경과와 예산 사용을 나란히 보여줘 페이스를 비교하게 한다
  function renderCycleCard(el, state) {
    const { v } = state;
    const elapsed = Math.round(v.elapsedRatio * 100);
    const spent = Math.min(100, Math.round(v.spentRatio * 100));
    const fast = v.spentRatio > v.elapsedRatio + 0.05;
    el.innerHTML = `
      <div class="cycle-head">
        <div>
          <p class="cycle-period">${formatShort(v.cycle.start)} ~ ${formatShort(v.cycle.end)} 주기</p>
          <p class="cycle-dday">다음 돈 받는 날까지 <strong>D-${v.daysToNext}</strong></p>
        </div>
      </div>
      <div class="meter">
        <div class="meter-label"><span>기간 경과</span><span>${elapsed}%</span></div>
        <div class="meter-bar" role="img" aria-label="기간 경과 ${elapsed}%"><span style="width:${elapsed}%"></span></div>
      </div>
      <div class="meter">
        <div class="meter-label"><span>예산 사용</span><span>${spent}%</span></div>
        <div class="meter-bar ${fast ? 'is-fast' : ''}" role="img" aria-label="예산 사용 ${spent}%"><span style="width:${spent}%"></span></div>
      </div>
      <p class="hint">${
        fast
          ? '🏃 기간보다 돈을 빨리 쓰고 있어요. 페이스를 조금 늦춰 볼까요?'
          : '👍 기간에 맞춰 잘 쓰고 있어요.'
      }</p>
      ${upcomingPlanHtml(v)}
    `;
  }

  // 이번 주기에 아직 결제하지 않은 가장 가까운 계획 지출 (F10) — 미리 빼 두었다는 것을 상기시킨다
  function upcomingPlanHtml(v) {
    const next = Store.getPlans()
      .filter((p) => !p.paid && Budget.isInCycle(p.date, v.cycle) && p.date >= v.today)
      .sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    if (!next) return '';
    const n = Budget.diffDays(next.date, v.today);
    return `
      <p class="upcoming-plan">🗓️ 다가오는 계획: <strong>${escapeHtml(next.name)}</strong>
        ${formatShort(next.date)} (${n === 0 ? '오늘' : 'D-' + n}) · ${won(next.amount)}
        <span>예산에서 미리 빼 뒀어요</span></p>`;
  }

  // 빈 날 안내 (F19): 최근 며칠 중 기록이 하나도 없는 날을 하나씩 알려준다
  //   [기록하기] → 트래커 기록 폼을 그 날짜로 열기 / [안 썼어요] → 무지출 날로 표시
  function renderMissingBanner(el, state) {
    const today = state.v.today;
    const missing = Reminder.findMissingDays({
      expenses: Store.getExpenses(),
      noSpendDays: Store.getNoSpendDays(),
      today,
      since: state.settings.startedAt,
    });
    if (missing.length === 0) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    const date = missing[0];
    const label = (date === Budget.addDays(today, -1) ? '어제 ' : '') + formatDateKo(date);
    el.hidden = false;
    el.innerHTML = `
      <div class="missing-text">
        <strong>📝 ${label} 기록이 비어 있어요</strong>
        <span>깜빡한 지출이 있나요? 안 썼다면 무지출 날로 표시해 주세요.${
          missing.length > 1 ? ` (최근 3일 중 빈 날 ${missing.length}일)` : ''
        }</span>
      </div>
      <div class="btn-row">
        <a class="btn btn-primary btn-small" href="tracker.html?date=${date}">기록하기</a>
        <button type="button" class="btn btn-light btn-small" data-no-spend="${date}">안 썼어요</button>
      </div>
    `;
    el.querySelector('[data-no-spend]').addEventListener('click', () => {
      Store.addNoSpendDay(date);
      toast(`👏 ${formatDateKo(date)}, 무지출 날로 표시했어요`); // 요일에 따라 조사(을/를)가 달라지므로 쉼표로 띄움
      renderMissingBanner(el, state);
    });
  }

  // 화면 아래에 잠깐 떴다 사라지는 알림
  let toastTimer = null;
  function toast(message) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // 현재 페이지 메뉴 강조
  function initNav() {
    const page = document.body.dataset.page;
    document.querySelectorAll('.nav a').forEach((a) => {
      if (a.dataset.page === page) {
        a.classList.add('active');
        a.setAttribute('aria-current', 'page');
      }
    });
  }

  // 예시 데이터를 보고 있을 때 화면 위에 안내 띠를 보여준다
  function initSampleBanner() {
    const banner = document.getElementById('sample-banner');
    if (!banner || !Store.isSample()) return;
    banner.hidden = false;
    banner.innerHTML = `
      <div class="sample-text">
        <strong>👀 지금은 예시 데이터를 보고 있어요</strong>
        <span>둘러봤다면 내 용돈 정보로 시작해 보세요. 예시 데이터는 지워져요.</span>
      </div>
      <a class="btn btn-primary sample-cta" href="tracker.html#setup">내 데이터로 시작하기 →</a>
    `;
  }

  // 지출 한 줄 (홈의 오늘 기록, 트래커의 지출 목록이 같이 사용)
  // withActions가 true면 수정·삭제 버튼을 붙인다
  function expenseItemHtml(e, withActions) {
    const c = Budget.findCategory(e.category);
    const title = e.memo ? escapeHtml(e.memo) : c.name;
    const actions = withActions
      ? `<div class="expense-actions">
           <button type="button" class="icon-btn" data-action="edit" data-id="${e.id}" aria-label="수정">✏️</button>
           <button type="button" class="icon-btn" data-action="delete" data-id="${e.id}" aria-label="삭제">🗑️</button>
         </div>`
      : '';
    return `
      <div class="expense-item">
        <span class="expense-emoji" aria-hidden="true">${c.emoji}</span>
        <div class="expense-main">
          <div class="expense-memo">${title}</div>
          <div class="expense-cat">${c.name}${e.planned ? '<span class="tag-planned">계획 지출</span>' : ''}</div>
        </div>
        <span class="expense-amount">${won(e.amount)}</span>
        ${actions}
      </div>`;
  }

  // 오류 문구 표시: errors = { 필드이름: '문구' }, prefix + 필드이름 = 입력칸 id
  function showErrors(prefix, fields, errors) {
    fields.forEach((field) => {
      const input = document.getElementById(prefix + field);
      const errorEl = document.getElementById(prefix + field + '-error');
      const message = errors[field] || '';
      if (errorEl) errorEl.textContent = message;
      if (input) {
        input.classList.toggle('has-error', Boolean(message));
        input.setAttribute('aria-invalid', message ? 'true' : 'false');
      }
    });
    // 첫 번째 오류 칸으로 커서를 옮겨 바로 고칠 수 있게 한다
    const first = fields.find((field) => errors[field]);
    if (first) {
      const input = document.getElementById(prefix + first);
      if (input && input.focus) input.focus();
    }
  }

  // 숫자 입력칸 값 읽기: 비어 있으면 '' (검증에서 "입력해 주세요"로 처리)
  function readNumber(input) {
    return input.value.trim() === '' ? '' : Number(input.value);
  }

  // 카테고리 선택 버튼(라디오) 묶음 만들기
  function renderCategoryChips(container, name, selectedId) {
    container.innerHTML = Budget.CATEGORIES.map(
      (c) => `
      <label class="chip">
        <input type="radio" name="${name}" value="${c.id}" ${c.id === selectedId ? 'checked' : ''}>
        <span>${c.emoji} ${c.name}</span>
      </label>`
    ).join('');
  }

  document.addEventListener('DOMContentLoaded', () => {
    initNav();
    initSampleBanner();
  });

  global.App = {
    won,
    escapeHtml,
    formatDateKo,
    formatShort,
    STATUS_META,
    getAppState,
    renderTodayCard,
    renderCycleCard,
    renderMissingBanner,
    renderCategoryChips,
    expenseItemHtml,
    showErrors,
    readNumber,
    toast,
  };
})(window);
