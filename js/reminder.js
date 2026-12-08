/*
 * 오늘얼마 — 기록 리마인더 (reminder.js, PRD F19)
 *
 * 카드 연동은 금융기관 승인과 서버가 필요해서 하지 않고(PRD 3장 Non-goals),
 * "기록을 깜빡하는 문제"를 서버 없이 두 가지 방법으로 해결한다.
 *   ① 매일 반복되는 "오늘 지출 기록하기" 일정을 휴대폰 캘린더에 추가한다.
 *      알림은 캘린더 앱이 보내므로 사이트를 닫아 둬도 온다. (웹 푸시는 서버가 필요함)
 *   ② 최근 며칠 중 기록이 하나도 없는 "빈 날"을 찾아 사이트 안에서 알려준다.
 *
 * budget.js처럼 화면(DOM)을 모르는 순수 함수만 두어 Node.js로 테스트한다.
 */
(function (global) {
  'use strict';

  const EVENT_TITLE = '💰 오늘얼마: 오늘 지출 기록하기';
  const EVENT_MINUTES = 10; // 캘린더에 보이는 일정 길이
  const DEFAULT_LOOKBACK = 3; // 빈 날을 찾을 기간 (어제부터 3일 전까지)

  // ---------------------------------------------------------------
  // 시간·날짜 도우미
  // ---------------------------------------------------------------
  function isValidTime(time) {
    return typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  }

  function validateTime(time) {
    return isValidTime(time) ? '' : '알림 시간을 골라 주세요.';
  }

  const pad = (n) => String(n).padStart(2, '0');

  // '2026-12-08' + '21:30' + 10분 → Date (휴대폰의 현지 시간 기준)
  function toLocalDate(dateStr, time, plusMinutes) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const [hh, mm] = time.split(':').map(Number);
    return new Date(y, m - 1, d, hh, mm + (plusMinutes || 0));
  }

  // Date → '20261208T213000' (시간대 표시 없는 "현지 시간")
  function formatLocal(date) {
    return (
      `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
      `T${pad(date.getHours())}${pad(date.getMinutes())}00`
    );
  }

  // Date → '20261208T123000Z' (세계 표준시, 파일을 만든 시각 표시용)
  function formatUtc(date) {
    return (
      `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
      `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
    );
  }

  // '2026-12-08'에서 n일 더하기 (시간대 영향을 받지 않게 UTC로 계산)
  function addDays(dateStr, n) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d + n));
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }

  function eventDetails(url) {
    return '오늘 쓴 돈을 기록하고 내일 써도 되는 돈을 확인해 보세요.' + (url ? '\n' + url : '');
  }

  // ---------------------------------------------------------------
  // ① 캘린더 일정
  // ---------------------------------------------------------------

  // .ics 글자 규칙: 역슬래시, 세미콜론, 쉼표, 줄바꿈은 앞에 \를 붙여야 한다
  function escapeIcsText(text) {
    return String(text)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  // 글자 하나가 UTF-8로 몇 바이트인지 (한글은 3바이트, 이모지는 4바이트)
  function utf8Bytes(char) {
    const code = char.codePointAt(0);
    if (code < 0x80) return 1;
    if (code < 0x800) return 2;
    if (code < 0x10000) return 3;
    return 4;
  }

  // .ics 규칙: 한 줄은 75바이트까지. 넘으면 줄을 바꾸고 다음 줄을 공백으로 시작한다.
  // 한글이 중간에 잘리면 글자가 깨지므로 글자 단위로 나눈다.
  function foldLine(line) {
    const parts = [];
    let current = '';
    let bytes = 0;
    let limit = 75;
    for (const char of line) {
      const size = utf8Bytes(char);
      if (bytes + size > limit) {
        parts.push(current);
        current = '';
        bytes = 0;
        limit = 74; // 이어지는 줄은 맨 앞 공백 1바이트를 빼고 74바이트
      }
      current += char;
      bytes += size;
    }
    parts.push(current);
    return parts.join('\r\n ');
  }

  // 매일 반복되는 리마인더 일정 파일(.ics) 내용을 만든다
  //   time: '21:30', startDate: '2026-12-08', url: 사이트 주소, now: 만든 시각(Date)
  function buildIcs({ time, startDate, url, now, uid }) {
    const start = toLocalDate(startDate, time);
    const end = toLocalDate(startDate, time, EVENT_MINUTES);
    const created = now || new Date();
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//oneul-eolma//reminder//KO',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${uid || 'reminder-' + created.getTime()}@oneul-eolma`,
      `DTSTAMP:${formatUtc(created)}`,
      // 시간대를 적지 않은 "현지 시간"이라 휴대폰이 있는 곳의 21:30에 울린다
      `DTSTART:${formatLocal(start)}`,
      `DTEND:${formatLocal(end)}`,
      'RRULE:FREQ=DAILY',
      `SUMMARY:${escapeIcsText(EVENT_TITLE)}`,
      `DESCRIPTION:${escapeIcsText(eventDetails(url))}`,
    ];
    if (url) lines.push(`URL:${url}`);
    lines.push(
      // 일정 시작 시각에 바로 알림
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(EVENT_TITLE)}`,
      'TRIGGER:PT0S',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    );
    return lines.map(foldLine).join('\r\n') + '\r\n';
  }

  // 구글 캘린더 "일정 추가" 화면 주소. 사용자가 그 화면에서 [저장]을 눌러야 추가된다.
  // 주소에는 일정 제목·설명·시간만 들어가고 금액 같은 개인 정보는 넣지 않는다.
  function buildGoogleUrl({ time, startDate, url, timeZone }) {
    const start = formatLocal(toLocalDate(startDate, time));
    const end = formatLocal(toLocalDate(startDate, time, EVENT_MINUTES));
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: EVENT_TITLE,
      details: eventDetails(url),
      dates: `${start}/${end}`,
      recur: 'RRULE:FREQ=DAILY',
    });
    if (timeZone) params.set('ctz', timeZone);
    // URLSearchParams는 공백을 '+'로 바꾸는데, 어디서나 확실히 공백으로 읽히도록 %20으로 바꾼다
    return 'https://calendar.google.com/calendar/render?' + params.toString().replace(/\+/g, '%20');
  }

  // ---------------------------------------------------------------
  // ② 빈 날 찾기
  // ---------------------------------------------------------------

  // 어제부터 lookback일 전까지 중에서 기록도 없고 [안 썼어요] 표시도 없는 날 (최근 날짜 먼저)
  //   since: 처음 설정한 날. 그 전 날짜는 서비스를 쓰기 전이므로 보지 않는다
  //   오늘은 아직 하루가 끝나지 않았으므로 보지 않는다
  function findMissingDays({ expenses, noSpendDays, today, since, lookback }) {
    const recorded = new Set((expenses || []).map((e) => e.date));
    const checked = new Set(noSpendDays || []);
    const days = lookback || DEFAULT_LOOKBACK;
    const result = [];
    for (let i = 1; i <= days; i += 1) {
      const date = addDays(today, -i);
      if (since && date < since) break;
      if (!recorded.has(date) && !checked.has(date)) result.push(date);
    }
    return result;
  }

  const Reminder = {
    EVENT_TITLE,
    isValidTime,
    validateTime,
    escapeIcsText,
    foldLine,
    buildIcs,
    buildGoogleUrl,
    findMissingDays,
  };

  global.Reminder = Reminder;
  if (typeof module !== 'undefined' && module.exports) module.exports = Reminder;
})(typeof window !== 'undefined' ? window : globalThis);
