/*
 * 오늘얼마 — 리포트 페이지 (report.js)
 *   - 탭 ① 주기 리포트 (F11): 주기 고르기, 요약, 카테고리별 막대그래프, 일별 추이, 지난 주기 비교
 *   - 이번 주기의 나 (F13): 소비 습관 아바타
 *   - 탭 ② 정산 회고 (F12): reflect-ui.js가 그린다 (주기 고르기는 두 탭이 함께 쓴다)
 * 숫자 계산은 report-calc.js가 하고, 이 파일은 화면에 그리기만 한다.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const won = App.won;

  let state = null; // getAppState() 결과
  let viewCycle = null; // 지금 보고 있는 주기

  // 고를 수 있는 가장 오래된 주기: 첫 기록(또는 처음 설정한 날)이 있는 주기, 최대 1년 전까지
  function oldestCycle() {
    const { settings, v } = state;
    const dates = Store.getExpenses().map((e) => e.date);
    if (settings.startedAt) dates.push(settings.startedAt);
    const yearAgo = Budget.addDays(v.today, -365);
    const first = dates.filter((d) => d >= yearAgo).sort()[0] || v.today;
    return Budget.getCycle(first, settings.startDay);
  }

  function render() {
    const { settings, v } = state;
    const expenses = Store.getExpenses();
    const isCurrent = viewCycle.start === v.cycle.start;

    $('report-cycle-label').textContent =
      `${App.formatShort(viewCycle.start)} ~ ${App.formatShort(viewCycle.end)}` + (isCurrent ? ' (이번 주기)' : '');
    $('report-next').disabled = isCurrent;
    $('report-prev').disabled = viewCycle.start <= oldestCycle().start;

    const report = ReportCalc.cycleReport({
      cycle: viewCycle,
      snapshot: Store.peekSnapshot(viewCycle.start),
      expenses,
      plans: Store.getPlans(),
      today: v.today,
    });

    // 첫 주기(그 전 기록 없음)면 makeAvatar가 알아서 가장 많이 쓴 카테고리로 정한다
    const avatar = ReportCalc.makeAvatar(report, expenses, Budget.prevCycle(viewCycle, settings.startDay));
    renderAvatar(avatar, report);
    renderSummary(report);
    renderCategories(report);
    renderDaily(report);
    renderCompare(
      ReportCalc.compareWithPrevious({ cycle: viewCycle, startDay: settings.startDay, expenses, today: v.today })
    );

    // 탭 ② 정산 회고: 지난 주기는 마지막 날까지, 이번 주기는 오늘까지 돌아본다
    ReflectionUI.render({
      cycle: viewCycle,
      isCurrent,
      lastDay: report.lastDay,
      dailyBudget: report.budget && report.budget.available > 0 ? report.budget.dailyBudget : 0,
      avatar,
      settings,
      onSelectCycle: (start) => {
        if (showCycle(start)) $('report-cycle-label').scrollIntoView({ block: 'nearest' });
      },
      onShowAvatar: () => {
        selectTab('cycle');
        $('avatar').scrollIntoView({ block: 'start' });
      },
    });
  }

  // 특정 주기로 이동 (지난 회고 기록 목록, 홈 알림의 ?cycle= 링크)
  function showCycle(start) {
    const target = Budget.getCycle(start, state.settings.startDay);
    if (target.start > state.v.cycle.start || target.start < oldestCycle().start) return false;
    viewCycle = target;
    render();
    return true;
  }

  // ---------------------------------------------------------------
  // 이번 주기의 나 (F13)
  // ---------------------------------------------------------------
  function renderAvatar(a, report) {
    const who = report.isCurrent ? '이번 주기의 나' : `${App.formatShort(report.cycle.start)} ~ ${App.formatShort(report.cycle.end)} 주기의 나`;
    const props = a.props.map((p, i) => `<span class="avatar-prop prop-${i + 1}">${p}</span>`).join('');
    const m = a.mood;
    const moodBadge = m ? `<p class="avatar-wallet is-${m.tone}"><span aria-hidden="true">${m.wallet}</span> ${m.label}</p>` : '';

    // 보조 설명: 늘어난 카테고리를 보여줄 때는 가장 많이 쓴 카테고리도 함께 알려준다
    const extra = [];
    if (!a.empty && a.reason === 'rise' && a.topCategory.id !== a.pick.id) {
      extra.push(`가장 많이 쓴 건 ${a.topCategory.emoji} ${a.topCategory.name}(${Math.round(a.topCategory.share * 100)}%)예요.`);
    }
    if (!a.empty && a.props.includes('🛵')) extra.push(`식비 중 배달이 ${Math.round(a.deliveryShare * 100)}%예요.`);

    $('avatar').innerHTML = `
      <div class="avatar-stage" aria-hidden="true">
        <span class="avatar-char">${a.character}</span>
        ${props}
        ${m ? `<span class="avatar-prop prop-wallet">${m.wallet}</span>` : ''}
      </div>
      <div class="avatar-info">
        <p class="avatar-who">${who}</p>
        <h2 class="avatar-title">${a.title}</h2>
        <p class="avatar-desc">${a.description}</p>
        ${moodBadge}
        ${extra.map((t) => `<p class="hint">${t}</p>`).join('')}
        ${a.empty ? '' : `
        <details class="avatar-how">
          <summary>아바타는 이렇게 정해져요</summary>
          <ul>
            <li><strong>소품·칭호:</strong> 지난 주기보다 비중이 가장 많이 늘어난 카테고리 (5%p 이상 늘어난 게 없거나 첫 주기면 가장 많이 쓴 카테고리)</li>
            <li><strong>표정:</strong> 기간 대비 예산을 쓴 속도 😎 80% 이하 · 🙂 100% 이하 · 😅 120% 이하 · 🥲 그 이상</li>
            <li>계획 지출은 빼고 평소 습관만 봐요.</li>
          </ul>
        </details>`}
      </div>
    `;
  }

  // ---------------------------------------------------------------
  // 요약: 쓴 돈, 하루 평균, 예산 대비
  // ---------------------------------------------------------------
  function renderSummary(r) {
    const b = r.budget;
    let budgetBox = '';
    let meters = '';
    let notes = '';

    if (b && b.available > 0) {
      if (r.isCurrent) {
        budgetBox = `<div><span>남은 생활비</span><strong>${b.left < 0 ? '−' + won(-b.left) : won(b.left)}</strong></div>`;
      } else {
        budgetBox =
          b.left >= 0
            ? `<div><span>예산 결과</span><strong class="good">${won(b.left)} 남김</strong></div>`
            : `<div><span>예산 결과</span><strong class="bad">${won(-b.left)} 초과</strong></div>`;
      }
      const elapsed = Math.round(b.elapsedRatio * 100);
      const used = Math.round(b.usedRatio * 100);
      const fast = b.usedRatio > b.elapsedRatio + 0.05;
      meters = `
        <div class="meter">
          <div class="meter-label"><span>기간 경과</span><span>${elapsed}%</span></div>
          <div class="meter-bar" role="img" aria-label="기간 경과 ${elapsed}%"><span style="width:${elapsed}%"></span></div>
        </div>
        <div class="meter">
          <div class="meter-label"><span>생활비 사용 (${won(b.spent)} / ${won(b.available)})</span><span>${used}%</span></div>
          <div class="meter-bar ${fast ? 'is-fast' : ''}" role="img" aria-label="생활비 사용 ${used}%"><span style="width:${Math.min(100, used)}%"></span></div>
        </div>`;
      if (b.spentBeforeSetup > 0) {
        notes += `<p class="hint">설정하기 전에 쓴 ${won(b.spentBeforeSetup)}은 생활비 사용에 들어 있지만, 카테고리를 몰라서 그래프에는 없어요.</p>`;
      }
    } else if (b) {
      notes += '<p class="hint">⚙️ 이 주기는 고정지출·저축 목표가 예산보다 커서 예산 비교를 할 수 없어요.</p>';
    } else {
      notes += '<p class="hint">이 주기는 오늘얼마를 쓰기 전이라 예산 비교 없이 기록한 지출만 보여요.</p>';
    }

    $('summary').innerHTML = `
      <h2>${r.isCurrent ? `지금까지 ${r.daysElapsed}일 동안` : `${r.daysElapsed}일 동안`} 쓴 돈</h2>
      <p class="report-total">${won(r.total)}</p>
      ${r.plannedPaid > 0 ? `<p class="hint">🗓️ 계획 지출 ${won(r.plannedPaid)} 포함</p>` : ''}
      <div class="today-sub report-sub">
        <div><span>하루 평균 (계획 지출 제외)</span><strong>${won(r.dailyAverage)}</strong></div>
        ${budgetBox}
      </div>
      ${meters}
      ${notes}
    `;
  }

  // ---------------------------------------------------------------
  // 카테고리별 막대그래프 (가로 막대: 긴 카테고리 이름도 잘리지 않고, 모바일에서 읽기 쉽다)
  // ---------------------------------------------------------------
  function renderCategories(r) {
    if (r.byCategory.length === 0) {
      $('category-chart').innerHTML = '<p class="empty-state">이 주기에는 기록한 지출이 없어요.</p>';
      return;
    }
    const max = r.byCategory[0].amount;
    $('category-chart').innerHTML = `
      <ul class="bar-list">
        ${r.byCategory
          .map(
            (c) => `
          <li>
            <div class="bar-label">
              <span>${c.emoji} ${c.name} <small>${c.count}건</small></span>
              <span><strong>${won(c.amount)}</strong> <small>${Math.round(c.share * 100)}%</small></span>
            </div>
            <div class="bar-track" role="img" aria-label="${c.name} ${won(c.amount)}, 전체의 ${Math.round(c.share * 100)}%">
              <span style="width:${Math.max(2, (c.amount / max) * 100)}%"></span>
            </div>
            ${c.planned > 0 ? `<p class="bar-note">🗓️ 계획 지출 ${won(c.planned)} 포함</p>` : ''}
          </li>`
          )
          .join('')}
      </ul>`;
  }

  // ---------------------------------------------------------------
  // 일별 지출 (SVG 막대그래프) + 하루 예산 기준선
  // ---------------------------------------------------------------
  function renderDaily(r) {
    const days = r.daily;
    const dailyBudget = r.budget && r.budget.available > 0 ? r.budget.dailyBudget : 0;
    const past = days.filter((d) => !d.future);
    const peak = Math.max(...past.map((d) => d.amount), dailyBudget, 1);

    const W = 320;
    const H = 160;
    const top = 14;
    const bottom = 22; // 아래 날짜 글자 자리
    const chartH = H - top - bottom;
    const step = W / days.length;
    const barW = Math.max(3, step * 0.66);
    const y = (amount) => top + chartH - (amount / peak) * chartH;

    const bars = days
      .map((d, i) => {
        const x = i * step + (step - barW) / 2;
        const label = `${App.formatShort(d.date)} ${won(d.amount)}`;
        if (d.future) {
          return `<rect class="bar-future" x="${x}" y="${top + chartH - 2}" width="${barW}" height="2"><title>${App.formatShort(d.date)} 아직</title></rect>`;
        }
        const h = Math.max(d.amount > 0 ? 2 : 0, (d.amount / peak) * chartH);
        const over = dailyBudget > 0 && d.amount > dailyBudget;
        return `<rect class="${over ? 'bar-over' : 'bar-normal'}" x="${x}" y="${top + chartH - h}" width="${barW}" height="${h}" rx="1.5"><title>${label}</title></rect>`;
      })
      .join('');

    // 아래 날짜: 첫날, 가운데, 마지막 날
    const ticks = [0, Math.floor((days.length - 1) / 2), days.length - 1]
      .map((i) => {
        const anchor = i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle';
        const x = i === 0 ? 0 : i === days.length - 1 ? W : i * step + step / 2;
        return `<text x="${x}" y="${H - 6}" text-anchor="${anchor}">${App.formatShort(days[i].date)}</text>`;
      })
      .join('');

    const budgetLine =
      dailyBudget > 0
        ? `<line class="budget-line" x1="0" x2="${W}" y1="${y(dailyBudget)}" y2="${y(dailyBudget)}"></line>
           <text class="budget-label" x="${W}" y="${y(dailyBudget) - 4}" text-anchor="end">하루 예산 ${won(dailyBudget)}</text>`
        : '';

    const overDays = dailyBudget > 0 ? past.filter((d) => d.amount > dailyBudget).length : 0;
    // 지출 0원인 날은 처음 설정한 날부터만 센다 (그 전에는 기록을 안 했을 뿐 안 쓴 게 아니므로)
    // 오늘은 아직 끝나지 않았으니 세지 않는다
    const since = state.settings.startedAt || r.cycle.start;
    const noSpend = past.filter((d) => d.amount === 0 && d.date >= since && d.date < state.v.today).length;
    const biggest = past.reduce((a, d) => (d.amount > a.amount ? d : a), { amount: 0 });

    const summary = [
      biggest.amount > 0 ? `가장 많이 쓴 날은 ${App.formatDateKo(biggest.date)} ${won(biggest.amount)}` : '',
      dailyBudget > 0 ? `하루 예산을 넘은 날 ${overDays}일` : '',
      since < state.v.today && since <= r.lastDay ? `지출 0원인 날 ${noSpend}일${since > r.cycle.start ? ' (처음 설정한 날부터)' : ''}` : '',
    ].filter(Boolean);

    $('daily-chart').innerHTML = `
      <svg class="daily-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="일별 지출 그래프. ${summary.join(', ')}">
        ${bars}
        ${budgetLine}
        ${ticks}
      </svg>
      <div class="chart-legend">
        <span><i class="dot dot-normal"></i>하루 지출</span>
        ${dailyBudget > 0 ? '<span><i class="dot dot-over"></i>하루 예산을 넘은 날</span><span><i class="dash"></i>하루 예산</span>' : ''}
      </div>
      <ul class="daily-facts">${summary.map((s) => `<li>${s}</li>`).join('')}</ul>
      <p class="hint">계획 지출은 미리 빼 둔 돈이라 이 그래프에서 빠져 있어요.</p>
    `;
  }

  // ---------------------------------------------------------------
  // 지난 주기와 비교 (계획 지출 제외)
  // ---------------------------------------------------------------
  function renderCompare(c) {
    const prevLabel = `${App.formatShort(c.prev.start)} ~ ${App.formatShort(c.prev.end)}`;
    if (!c.hasPrevData) {
      $('compare').innerHTML = `<p class="empty-state">지난 주기(${prevLabel}) 기록이 없어서 비교할 수 없어요.${c.partial ? '<br>다음 주기부터 비교해 드릴게요.' : ''}</p>`;
      return;
    }
    const range = c.partial ? `지난 주기 같은 기간(첫 ${c.days}일)` : '지난 주기';
    let headline;
    if (c.diff > 0) headline = `📈 ${range}보다 <strong>${won(c.diff)} 더</strong> 썼어요`;
    else if (c.diff < 0) headline = `📉 ${range}보다 <strong>${won(-c.diff)} 덜</strong> 썼어요`;
    else headline = `${range}와 똑같이 썼어요`;

    const changes = c.categories.slice(0, 3).map(
      (x) => `
        <li>
          <span>${x.emoji} ${x.name}</span>
          <span class="${x.diff > 0 ? 'up' : 'down'}">${x.diff > 0 ? '▲ ' + won(x.diff) + ' 더' : '▼ ' + won(-x.diff) + ' 덜'}</span>
        </li>`
    );

    $('compare').innerHTML = `
      <p class="compare-headline">${headline}</p>
      <div class="today-sub report-sub">
        <div><span>이번 주기${c.partial ? ` (${c.days}일)` : ''}</span><strong>${won(c.curTotal)}</strong></div>
        <div><span>지난 주기${c.partial ? ` (${App.formatShort(c.prev.start)} ~ ${App.formatShort(c.prevLast)})` : ''}</span><strong>${won(c.prevTotal)}</strong></div>
      </div>
      ${changes.length ? `<p class="sub-head-text">가장 많이 달라진 카테고리</p><ul class="change-list">${changes.join('')}</ul>` : ''}
      <p class="hint">계획 지출은 빼고 비교했어요.</p>
    `;
  }

  // ---------------------------------------------------------------
  // 탭 전환 (화살표 키로도 이동: WAI-ARIA 탭 패턴)
  // ---------------------------------------------------------------
  function selectTab(name) {
    ['cycle', 'reflect'].forEach((t) => {
      const on = t === name;
      $('tab-' + t).setAttribute('aria-selected', String(on));
      $('tab-' + t).tabIndex = on ? 0 : -1;
      $('panel-' + t).hidden = !on;
    });
    history.replaceState(null, '', name === 'reflect' ? '#reflect' : location.pathname + location.search);
  }

  function initTabs() {
    $('tab-cycle').addEventListener('click', () => selectTab('cycle'));
    $('tab-reflect').addEventListener('click', () => selectTab('reflect'));
    document.querySelector('.tabs').addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const next = $('tab-cycle').getAttribute('aria-selected') === 'true' ? 'reflect' : 'cycle';
      selectTab(next);
      $('tab-' + next).focus();
    });
    if (location.hash === '#reflect') selectTab('reflect');
  }

  document.addEventListener('DOMContentLoaded', () => {
    state = App.getAppState();
    if (!state) {
      $('report-empty').hidden = false;
      $('btn-sample').addEventListener('click', () => {
        Sample.loadSampleData();
        location.reload();
      });
      return;
    }

    $('report-main').hidden = false;
    viewCycle = state.v.cycle;
    initTabs();

    $('report-prev').addEventListener('click', () => {
      viewCycle = Budget.prevCycle(viewCycle, state.settings.startDay);
      render();
    });
    $('report-next').addEventListener('click', () => {
      viewCycle = Budget.nextCycle(viewCycle, state.settings.startDay);
      render();
    });

    // report.html?cycle=YYYY-MM-DD 로 들어오면 그 주기를 연다 (홈의 "지난 주기 회고하기" 알림)
    const param = new URLSearchParams(location.search).get('cycle');
    if (!(Budget.isValidDateStr(param) && showCycle(param))) render();
  });
})();
