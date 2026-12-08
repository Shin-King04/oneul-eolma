/*
 * 기록 리마인더 테스트 (PRD F19)
 * 실행: node --test tests/
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const Reminder = require('../js/reminder.js');

const URL_ = 'https://oneul-eolma.vercel.app/index.html';

// ---------------------------------------------------------------
// 시간 검증
// ---------------------------------------------------------------
test('알림 시간: HH:MM 형식만 허용', () => {
  assert.equal(Reminder.validateTime('21:30'), '');
  assert.equal(Reminder.validateTime('00:00'), '');
  assert.equal(Reminder.validateTime('23:59'), '');
  assert.notEqual(Reminder.validateTime(''), '');
  assert.notEqual(Reminder.validateTime('24:00'), '');
  assert.notEqual(Reminder.validateTime('9:30'), '');
  assert.notEqual(Reminder.validateTime(undefined), '');
});

// ---------------------------------------------------------------
// .ics 파일
// ---------------------------------------------------------------
test('.ics: 매일 반복, 시작·끝 시각, 알림, 사이트 주소가 들어 있다', () => {
  const ics = Reminder.buildIcs({ time: '21:30', startDate: '2026-12-08', url: URL_, now: new Date(Date.UTC(2026, 11, 8, 3, 0, 0)), uid: 'test' });
  const text = ics.replace(/\r\n /g, ''); // 접힌 줄을 다시 붙여서 확인
  assert.match(text, /^BEGIN:VCALENDAR\r\n/);
  assert.match(text, /END:VCALENDAR\r\n$/);
  assert.match(text, /\r\nDTSTART:20261208T213000\r\n/);
  assert.match(text, /\r\nDTEND:20261208T214000\r\n/);
  assert.match(text, /\r\nRRULE:FREQ=DAILY\r\n/);
  assert.match(text, /\r\nDTSTAMP:20261208T030000Z\r\n/);
  assert.match(text, /\r\nUID:test@oneul-eolma\r\n/);
  assert.match(text, /BEGIN:VALARM\r\nACTION:DISPLAY/);
  assert.ok(text.includes('SUMMARY:💰 오늘얼마: 오늘 지출 기록하기'));
  assert.ok(text.includes('URL:' + URL_));
});

test('.ics: 줄바꿈은 모두 CRLF이고, 한 줄은 75바이트를 넘지 않는다', () => {
  const ics = Reminder.buildIcs({ time: '21:30', startDate: '2026-12-08', url: URL_ });
  assert.ok(!/[^\r]\n/.test(ics), 'LF만 있는 줄바꿈이 있음');
  ics.split('\r\n').forEach((line) => {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, `75바이트 초과: ${line}`);
  });
});

test('.ics: 줄을 접어도 한글이 중간에 잘리지 않는다', () => {
  const long = 'DESCRIPTION:' + '가나다라마바사'.repeat(10);
  const folded = Reminder.foldLine(long);
  assert.equal(folded.replace(/\r\n /g, ''), long);
  assert.ok(!folded.includes('�'));
});

test('.ics: 쉼표·세미콜론·줄바꿈은 규칙대로 바꾼다', () => {
  assert.equal(Reminder.escapeIcsText('a,b;c\nd\\e'), 'a\\,b\\;c\\nd\\\\e');
});

test('.ics: 자정 가까운 시간이면 끝 시각이 다음 날로 넘어간다', () => {
  const ics = Reminder.buildIcs({ time: '23:55', startDate: '2026-12-31', url: '' });
  assert.match(ics, /DTSTART:20261231T235500/);
  assert.match(ics, /DTEND:20270101T000500/);
  assert.ok(!ics.includes('URL:'), '주소가 없으면 URL 줄을 넣지 않음');
});

// ---------------------------------------------------------------
// 구글 캘린더 주소
// ---------------------------------------------------------------
test('구글 캘린더 주소: 제목, 시간, 매일 반복, 시간대가 들어 있다', () => {
  const link = new URL(Reminder.buildGoogleUrl({ time: '21:30', startDate: '2026-12-08', url: URL_, timeZone: 'Asia/Seoul' }));
  assert.equal(link.origin + link.pathname, 'https://calendar.google.com/calendar/render');
  assert.equal(link.searchParams.get('action'), 'TEMPLATE');
  assert.equal(link.searchParams.get('text'), Reminder.EVENT_TITLE);
  assert.equal(link.searchParams.get('dates'), '20261208T213000/20261208T214000');
  assert.equal(link.searchParams.get('recur'), 'RRULE:FREQ=DAILY');
  assert.equal(link.searchParams.get('ctz'), 'Asia/Seoul');
  assert.ok(link.searchParams.get('details').includes(URL_));
  assert.ok(!link.search.includes('+'), '공백은 %20으로');
});

// ---------------------------------------------------------------
// 빈 날 찾기
// ---------------------------------------------------------------
const exp = (date) => ({ date, amount: 1000, category: 'food' });

test('빈 날: 어제 기록이 없으면 어제를 알려준다 (오늘은 보지 않음)', () => {
  const days = Reminder.findMissingDays({
    expenses: [exp('2026-12-05'), exp('2026-12-06')],
    noSpendDays: [],
    today: '2026-12-08',
    since: '2026-12-01',
  });
  assert.deepEqual(days, ['2026-12-07']);
});

test('빈 날: 최근 날짜부터, 최대 3일 전까지만 본다', () => {
  const days = Reminder.findMissingDays({ expenses: [], noSpendDays: [], today: '2026-12-08', since: '2026-11-01' });
  assert.deepEqual(days, ['2026-12-07', '2026-12-06', '2026-12-05']);
});

test('빈 날: [안 썼어요]로 표시한 날은 빼고, 처음 설정한 날 이전은 보지 않는다', () => {
  const days = Reminder.findMissingDays({
    expenses: [],
    noSpendDays: ['2026-12-07'],
    today: '2026-12-08',
    since: '2026-12-06',
  });
  assert.deepEqual(days, ['2026-12-06']);
});

test('빈 날: 오늘 처음 설정했다면 빈 날이 없다', () => {
  const days = Reminder.findMissingDays({ expenses: [], noSpendDays: [], today: '2026-12-08', since: '2026-12-08' });
  assert.deepEqual(days, []);
});

test('빈 날: 월·연도가 바뀌는 날짜도 정확히 센다', () => {
  const days = Reminder.findMissingDays({ expenses: [exp('2026-12-31')], noSpendDays: [], today: '2027-01-02', since: '2026-12-01' });
  assert.deepEqual(days, ['2027-01-01', '2026-12-30']);
});
