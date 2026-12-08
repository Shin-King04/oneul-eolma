/*
 * 오늘얼마 — 정산 회고 화면 (reflect-ui.js, PRD F12)
 *   리포트 페이지의 탭 ② "정산 회고"를 그린다.
 *   - 시작 화면 → 문제 하나씩 ("꼭 필요한 지출이었나요?" + 아까우면 이유) → 결과와 다짐 → 저장
 *   - 저장한 회고가 있으면 결과를 보여주고 [다시 하기]
 *   - 지난 회고 기록 목록
 * 문제 만들기와 결과 계산은 reflection.js가 하고, 이 파일은 화면만 맡는다.
 */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const won = App.won;
  const esc = App.escapeHtml;
  const PLEDGE_MAX = 40;

  // ctx: 리포트 페이지가 넘겨주는 지금 보고 있는 주기 정보
  //   { cycle, isCurrent, lastDay, dailyBudget, avatar, settings, onSelectCycle }
  let ctx = null;
  // quiz: 진행 중인 회고 { questions, answers, index, step: 'question' | 'result' }
  let quiz = null;

  const rangeOf = (c) => `${App.formatShort(c.start || c.cycleStart)} ~ ${App.formatShort(c.end || c.cycleEnd)}`;
  const findVerdict = (id) => Reflection.VERDICTS.find((v) => v.id === id);
  const findReason = (id) => Reflection.REASONS.find((r) => r.id === id);

  function render(context) {
    ctx = context;
    quiz = null;
    draw();
    drawHistory();
  }

  function draw() {
    if (quiz) {
      if (quiz.step === 'result') drawResult();
      else drawQuestion();
      return;
    }
    const saved = Store.getReflection(ctx.cycle.start);
    if (saved) drawSaved(saved);
    else drawIntro();
  }

  function makeQuestions() {
    return Reflection.buildQuiz({
      cycle: ctx.cycle,
      expenses: Store.getExpenses(),
      lastDay: ctx.lastDay,
      dailyBudget: ctx.dailyBudget,
    });
  }

  // 이 주기에 지키기로 한 다짐 = 바로 전 주기 회고에서 남긴 다짐
  function pledgeForThisCycle() {
    const prev = Budget.prevCycle(ctx.cycle, ctx.settings.startDay);
    const r = Store.getReflection(prev.start);
    return r && r.pledge ? r.pledge : '';
  }

  // ---------------------------------------------------------------
  // 시작 화면
  // ---------------------------------------------------------------
  function drawIntro() {
    const questions = makeQuestions();
    const pledge = pledgeForThisCycle();
    const pledgeLine = pledge ? `<p class="pledge-line">📌 이 주기의 다짐: “${esc(pledge)}”</p>` : '';

    if (questions.length === 0) {
      $('reflect-area').innerHTML = `
        <section class="card reflect-intro">
          ${pledgeLine}
          <p class="empty-state">이 주기(${rangeOf(ctx.cycle)})에는 돌아볼 지출 기록이 없어요.<br>지출을 기록하면 회고 문제가 만들어져요.</p>
        </section>`;
      return;
    }

    const title = ctx.isCurrent ? '🔍 지금까지 점검하기' : `📝 ${rangeOf(ctx.cycle)} 주기 돌아보기`;
    const lead = ctx.isCurrent
      ? `주기가 끝나기 전에 지금까지의 큰 지출을 돌아봐요. 주기가 끝나면 다시 할 수 있어요.`
      : `이 주기의 큰 지출을 하나씩 보며 답해 주세요.`;
    $('reflect-area').innerHTML = `
      <section class="card reflect-intro">
        <div class="coming-emoji" aria-hidden="true">🤔</div>
        <h2>${title}</h2>
        <p class="lead-q">"꼭 필요한 지출이었나요?"</p>
        <p class="hint">${lead}<br>문제 ${questions.length}개 · 1~2분이면 끝나요.</p>
        ${pledgeLine}
        <button type="button" class="btn btn-primary" id="reflect-start">회고 시작하기</button>
        <p class="hint reflect-note">계획 지출은 미리 계획한 돈이라 문제에서 빠져요.</p>
      </section>`;
    $('reflect-start').addEventListener('click', () => start(questions));
  }

  function start(questions, answers = {}) {
    quiz = { questions, answers, index: 0, step: 'question' };
    draw();
    $('reflect-area').scrollIntoView({ block: 'start' });
  }

  // ---------------------------------------------------------------
  // 문제 화면 (한 번에 하나)
  // ---------------------------------------------------------------
  function questionBody(q) {
    const c = Budget.findCategory(q.category);
    if (q.kind === 'expense') {
      return `
        <p class="quiz-kind">💳 큰 지출</p>
        <h2 class="quiz-title">${c.emoji} ${q.memo ? esc(q.memo) : c.name}</h2>
        <p class="quiz-amount">${won(q.amount)}</p>
        <p class="hint">${App.formatDateKo(q.date)} · ${c.name}</p>`;
    }
    const items = q.items
      .map((it) => {
        const ic = Budget.findCategory(it.category);
        return `<li><span>${ic.emoji} ${it.memo ? esc(it.memo) : ic.name}</span><span>${won(it.amount)}</span></li>`;
      })
      .join('');
    return `
      <p class="quiz-kind">📅 하루 예산을 크게 넘긴 날</p>
      <h2 class="quiz-title">${App.formatDateKo(q.date)} 하루</h2>
      <p class="quiz-amount">${won(q.amount)}</p>
      <p class="hint">하루 예산 ${won(q.dailyBudget)}보다 <strong>${won(q.wasteAmount)}</strong> 더 썼어요. 아까웠다면 넘은 만큼을 아까운 돈으로 셀게요.</p>
      <ul class="quiz-items">${items}${q.count > q.items.length ? `<li class="hint">외 ${q.count - q.items.length}건</li>` : ''}</ul>`;
  }

  function drawQuestion() {
    const { questions, answers, index } = quiz;
    const q = questions[index];
    const a = answers[q.id] || {};
    const last = index === questions.length - 1;
    const answered = a.verdict && (a.verdict !== 'waste' || a.reason);
    const pct = Math.round(((index + 1) / questions.length) * 100);

    $('reflect-area').innerHTML = `
      <section class="card quiz-card">
        <div class="quiz-progress">
          <div class="meter-label"><span>${rangeOf(ctx.cycle)} 회고</span><span>${index + 1} / ${questions.length}</span></div>
          <div class="meter-bar" role="progressbar" aria-valuemin="1" aria-valuemax="${questions.length}" aria-valuenow="${index + 1}" aria-label="회고 진행"><span style="width:${pct}%"></span></div>
        </div>
        ${questionBody(q)}
        <p class="quiz-question" id="quiz-q">꼭 필요한 지출이었나요?</p>
        <div class="verdict-row" role="group" aria-labelledby="quiz-q">
          ${Reflection.VERDICTS.map(
            (v) => `<button type="button" class="verdict-btn verdict-${v.id}" data-verdict="${v.id}" aria-pressed="${a.verdict === v.id}">
                      <span aria-hidden="true">${v.emoji}</span>${v.label}</button>`
          ).join('')}
        </div>
        <div class="reason-box" ${a.verdict === 'waste' ? '' : 'hidden'}>
          <p class="quiz-question" id="quiz-r">왜 아까웠나요?</p>
          <div class="chips" role="group" aria-labelledby="quiz-r">
            ${Reflection.REASONS.map(
              (r) => `<button type="button" class="filter-chip" data-reason="${r.id}" aria-pressed="${a.reason === r.id}">${r.label}</button>`
            ).join('')}
          </div>
        </div>
        <div class="btn-row quiz-nav">
          <button type="button" class="btn btn-light" id="quiz-prev">${index === 0 ? '그만하기' : '← 이전'}</button>
          <button type="button" class="btn btn-primary" id="quiz-next" ${answered ? '' : 'disabled'}>${last ? '결과 보기' : '다음 →'}</button>
        </div>
      </section>`;

    const area = $('reflect-area');
    area.querySelectorAll('[data-verdict]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const verdict = btn.dataset.verdict;
        // 아까워요 → 이유를 다시 고르게, 그 밖에는 이유를 지운다
        answers[q.id] = verdict === 'waste' ? { verdict, reason: a.verdict === 'waste' ? a.reason : '' } : { verdict };
        drawQuestion();
        const focusTarget = verdict === 'waste' ? area.querySelector('[data-reason]') : $('quiz-next');
        if (focusTarget) focusTarget.focus();
      })
    );
    area.querySelectorAll('[data-reason]').forEach((btn) =>
      btn.addEventListener('click', () => {
        answers[q.id] = { verdict: 'waste', reason: btn.dataset.reason };
        drawQuestion();
        $('quiz-next').focus();
      })
    );
    $('quiz-prev').addEventListener('click', () => {
      if (index === 0) {
        if (Object.keys(answers).length && !confirm('회고를 그만할까요? 지금까지 고른 답은 저장되지 않아요.')) return;
        quiz = null;
        draw();
        return;
      }
      quiz.index -= 1;
      drawQuestion();
    });
    $('quiz-next').addEventListener('click', () => {
      if (last) quiz.step = 'result';
      else quiz.index += 1;
      draw();
      $('reflect-area').scrollIntoView({ block: 'start' });
    });
  }

  // ---------------------------------------------------------------
  // 결과 (저장 전에는 다짐 입력, 저장 후에는 다짐 표시)
  // ---------------------------------------------------------------
  function resultHtml(questions, answers, result, saved) {
    const tone = ctx.settings.tone;
    const conv = [];
    if (result.units > 0) conv.push(`${esc(result.unitName)} × ${result.units}`);
    if (result.hours > 0) conv.push(`알바 ${result.hours}시간`);
    const partialNote =
      saved && saved.partial
        ? `<p class="hint">주기 중간(${App.formatShort(saved.lastDay)}까지)에 한 점검이에요.${
            ctx.isCurrent ? '' : ' 주기가 끝났으니 [다시 하기]로 전체를 돌아봐요.'
          }</p>`
        : '';

    const answerList = questions
      .map((q) => {
        const a = answers[q.id] || {};
        const v = findVerdict(a.verdict) || { emoji: '', label: '' };
        const c = Budget.findCategory(q.category);
        const title = q.kind === 'expense' ? (q.memo ? esc(q.memo) : c.name) : `${App.formatShort(q.date)} 하루`;
        const reason = a.reason ? ` · ${findReason(a.reason).label}` : '';
        return `<li><span>${c.emoji} ${title} <small>${won(q.kind === 'expense' ? q.amount : q.wasteAmount)}${q.kind === 'day' ? ' 초과' : ''}</small></span><span>${v.emoji} ${v.label}${reason}</span></li>`;
      })
      .join('');

    const av = ctx.avatar && !ctx.avatar.empty ? ctx.avatar : null;

    return `
      <p class="avatar-who">${rangeOf(ctx.cycle)} 주기 ${(saved ? saved.partial : ctx.isCurrent) ? '중간 점검' : '회고'} 결과</p>
      ${partialNote}
      <p class="coach">💬 ${esc(Messages.reflectMessage(result, tone))}</p>
      <div class="waste-box ${result.wasteTotal > 0 ? '' : 'is-zero'}">
        <span>아까운 지출</span>
        <strong>${won(result.wasteTotal)}</strong>
        ${result.wasteTotal > 0 && conv.length ? `<span class="waste-conv">= ${conv.join(' = ')}</span>` : ''}
      </div>
      <div class="verdict-count">
        <div><span>👍 필요했어요</span><strong>${result.needCount}</strong></div>
        <div><span>🤔 애매해요</span><strong>${result.unsureCount}</strong></div>
        <div><span>💸 아까워요</span><strong>${result.wasteCount}</strong></div>
      </div>
      ${
        result.topCategory
          ? `<p class="result-line">가장 후회한 카테고리: <strong>${result.topCategory.emoji} ${result.topCategory.name}</strong> (${won(result.topCategory.amount)})</p>
             <p class="result-line">가장 많았던 이유: <strong>${result.topReason.label}</strong></p>`
          : ''
      }
      ${av ? `<p class="result-line">이 주기의 나: <strong>${av.character} ${av.title}</strong> <button type="button" class="link-btn" id="to-avatar">아바타 보기</button></p>` : ''}
      <details class="answer-review"><summary>내 답 다시 보기</summary><ul class="change-list">${answerList}</ul></details>`;
  }

  function bindAvatarLink() {
    const btn = $('to-avatar');
    if (btn) btn.addEventListener('click', () => ctx.onShowAvatar());
  }

  function drawResult() {
    const { questions, answers } = quiz;
    const result = Reflection.summarize(questions, answers, ctx.settings);
    const suggestions = Reflection.pledgeSuggestions(result);

    $('reflect-area').innerHTML = `
      <section class="card reflect-result">
        ${resultHtml(questions, answers, result, null)}
        <div class="field pledge-field">
          <label for="pledge">다음 주기 다짐 <span class="optional">(선택, ${PLEDGE_MAX}자 이내)</span></label>
          <input type="text" id="pledge" maxlength="${PLEDGE_MAX}" placeholder="예: ${esc(suggestions[0])}">
          <div class="chips pledge-chips" aria-label="다짐 예시">
            ${suggestions.map((s) => `<button type="button" class="filter-chip" data-pledge="${esc(s)}">${esc(s)}</button>`).join('')}
          </div>
          <p class="error" id="pledge-error"></p>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-light" id="result-back">← 답 고치기</button>
          <button type="button" class="btn btn-primary" id="result-save">회고 저장하기</button>
        </div>
      </section>`;

    bindAvatarLink();
    document.querySelectorAll('[data-pledge]').forEach((btn) =>
      btn.addEventListener('click', () => {
        $('pledge').value = btn.dataset.pledge;
        $('pledge').focus();
      })
    );
    $('result-back').addEventListener('click', () => {
      quiz.step = 'question';
      quiz.index = questions.length - 1;
      draw();
    });
    $('result-save').addEventListener('click', () => {
      const pledge = $('pledge').value.trim();
      if (pledge.length > PLEDGE_MAX) {
        App.showErrors('', ['pledge'], { pledge: `다짐은 ${PLEDGE_MAX}자 이내로 적어 주세요.` });
        return;
      }
      Store.saveReflection({
        cycleStart: ctx.cycle.start,
        cycleEnd: ctx.cycle.end,
        partial: ctx.isCurrent,
        lastDay: ctx.lastDay,
        savedAt: Date.now(),
        questions,
        answers,
        result,
        pledge,
      });
      quiz = null;
      App.toast(ctx.isCurrent ? '📝 점검 결과를 저장했어요' : '📝 회고를 저장했어요. 다음 주기 홈에 다짐이 보여요');
      draw();
      drawHistory();
    });
  }

  // 저장한 회고 보기
  function drawSaved(saved) {
    const added = Reflection.addedSince(saved, Store.getExpenses());
    $('reflect-area').innerHTML = `
      <section class="card reflect-result">
        ${resultHtml(saved.questions, saved.answers, saved.result, saved)}
        ${saved.pledge ? `<p class="pledge-line">📌 다음 주기 다짐: “${esc(saved.pledge)}”</p>` : ''}
        ${added > 0 ? `<p class="hint">회고 이후 이 주기에 지출 ${added}건이 더 기록됐어요. 다시 하면 새 기록까지 반영돼요.</p>` : ''}
        <div class="btn-row">
          <button type="button" class="btn btn-light" id="reflect-redo">다시 하기</button>
        </div>
      </section>`;
    bindAvatarLink();
    $('reflect-redo').addEventListener('click', () => {
      const questions = makeQuestions();
      if (questions.length === 0) {
        App.toast('돌아볼 지출 기록이 없어요');
        return;
      }
      // 같은 문제는 지난 답을 미리 골라 두어 빨리 다시 할 수 있게 한다
      const answers = {};
      questions.forEach((q) => {
        if (saved.answers[q.id]) answers[q.id] = { ...saved.answers[q.id] };
      });
      start(questions, answers);
    });
  }

  // ---------------------------------------------------------------
  // 지난 회고 기록
  // ---------------------------------------------------------------
  function drawHistory() {
    const list = Object.values(Store.getReflections()).sort((a, b) => (a.cycleStart < b.cycleStart ? 1 : -1));
    if (list.length === 0) {
      $('reflect-history').hidden = true;
      return;
    }
    $('reflect-history').hidden = false;
    $('reflect-history-list').innerHTML = list
      .map(
        (r) => `
        <li>
          <button type="button" class="history-item ${r.cycleStart === ctx.cycle.start ? 'is-current' : ''}" data-cycle="${r.cycleStart}">
            <span class="history-range">${rangeOf(r)}${r.partial ? ' <small>(중간 점검)</small>' : ''}</span>
            <span>아까운 지출 <strong>${won(r.result.wasteTotal)}</strong></span>
            ${r.pledge ? `<span class="history-pledge">📌 ${esc(r.pledge)}</span>` : ''}
          </button>
        </li>`
      )
      .join('');
    $('reflect-history-list')
      .querySelectorAll('[data-cycle]')
      .forEach((btn) => btn.addEventListener('click', () => ctx.onSelectCycle(btn.dataset.cycle)));
  }

  global.ReflectionUI = { render };
})(window);
