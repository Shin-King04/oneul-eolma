/*
 * 오늘얼마 — 코치 문장 사전 (messages.js)
 *
 * 사용자가 고른 말투(해요체 / 반말 / 정보형)에 따라 코치가 하는 말만 바꾼다. (PRD F15)
 * 메뉴·버튼 같은 화면 글자는 바꾸지 않는다.
 * 구조: MESSAGES[말투][상황] = 계산 결과(v)를 받아 문장을 돌려주는 함수
 */
(function (global) {
  'use strict';

  function won(n) {
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  const MESSAGES = {
    haeyo: {
      ok: (v) => `오늘은 ${won(v.todayLeft)} 더 써도 괜찮아요!`,
      caution: (v) => `오늘은 ${won(v.todayLeft)}만 남았어요. 조금만 아껴 볼까요?`,
      over: (v) => `오늘 ${won(-v.todayLeft)} 넘었어요. 내일은 ${won(v.tomorrowAllowance)}이에요.`,
      overLastDay: (v) => `오늘 ${won(-v.todayLeft)} 넘었어요. 내일부터 새 주기가 시작돼요!`,
      empty: (v) => `이번 주기 예산을 다 썼어요. 다음 돈 받는 날까지 ${v.daysToNext}일, 힘내요!`,
      invalid: () => '고정지출과 저축 목표가 예산보다 커요. 설정을 조정해 주세요.',
    },
    banmal: {
      ok: (v) => `오늘 ${won(v.todayLeft)} 더 써도 괜찮아!`,
      caution: (v) => `오늘 ${won(v.todayLeft)}밖에 안 남았어. 조금만 아껴 보자!`,
      over: (v) => `오늘 ${won(-v.todayLeft)} 넘었어! 내일은 ${won(v.tomorrowAllowance)}이야.`,
      overLastDay: (v) => `오늘 ${won(-v.todayLeft)} 넘었어! 내일부터 새 주기 시작이야.`,
      empty: (v) => `이번 주기 예산 다 썼어. 돈 받는 날까지 ${v.daysToNext}일, 버텨 보자!`,
      invalid: () => '고정지출이랑 저축 목표가 예산보다 커. 설정을 바꿔 줘.',
    },
    info: {
      ok: (v) => `오늘 남은 금액: ${won(v.todayLeft)}`,
      caution: (v) => `주의 / 오늘 남은 금액: ${won(v.todayLeft)}`,
      over: (v) => `초과 ${won(-v.todayLeft)} / 내일 권장: ${won(v.tomorrowAllowance)}`,
      overLastDay: (v) => `초과 ${won(-v.todayLeft)} / 내일 새 주기 시작`,
      empty: (v) => `예산 소진 / 다음 지급일까지 ${v.daysToNext}일`,
      invalid: () => '설정 오류: 고정지출 + 저축 목표가 예산보다 큼',
    },
  };

  const TONES = [
    { id: 'haeyo', name: '해요체 (다정하게)' },
    { id: 'banmal', name: '반말 (친구처럼)' },
    { id: 'info', name: '정보형 (숫자만)' },
  ];

  // 정산 회고 결과 한마디 (F12, 말투 설정 적용)
  const REFLECT_MESSAGES = {
    haeyo: {
      waste: (r) => `아까운 지출 ${won(r.wasteTotal)}을 찾았어요. 다음 주기엔 이만큼 아낄 수 있어요!`,
      none: () => '모두 필요한 지출이었어요. 지금처럼만 써요!',
    },
    banmal: {
      waste: (r) => `아까운 지출 ${won(r.wasteTotal)} 찾았어! 다음 주기엔 이만큼 아껴 보자!`,
      none: () => '전부 필요한 지출이었네. 잘하고 있어!',
    },
    info: {
      waste: (r) => `아까운 지출 합계: ${won(r.wasteTotal)}`,
      none: () => '아까운 지출 없음',
    },
  };

  function reflectMessage(result, tone) {
    const set = REFLECT_MESSAGES[tone] || REFLECT_MESSAGES.haeyo;
    return result.wasteTotal > 0 ? set.waste(result) : set.none(result);
  }

  function coachMessage(v, tone) {
    const set = MESSAGES[tone] || MESSAGES.haeyo;
    if (v.status === 'over' && v.tomorrowAllowance === null) return set.overLastDay(v);
    return set[v.status](v);
  }

  global.Messages = { TONES, coachMessage, reflectMessage, won };
})(window);
