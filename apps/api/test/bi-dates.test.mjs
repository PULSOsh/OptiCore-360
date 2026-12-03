import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DATABASE_URL = 'postgresql://127.0.0.1:1/bi_dates_test';
process.env.REDIS_URL = 'redis://127.0.0.1:1';
process.env.JWT_SECRET = 'bi-dates-local-test-only';
process.env.COOKIE_SECRET = 'bi-dates-local-test-only';

const {
  businessDayStart,
  businessHour,
  businessIsoString,
  businessWeekday,
  dayKey,
  isValidCalendarDate,
  monthRange,
  resolveBiPeriod,
} = await import('../src/routes/bi.ts');

test('um dia de BI termina no último milissegundo de Fortaleza', () => {
  const { from, toExclusive } = resolveBiPeriod('2026-09-30', '2026-09-30');

  assert.equal(from.toISOString(), '2026-09-30T03:00:00.000Z');
  assert.equal(toExclusive.toISOString(), '2026-10-01T03:00:00.000Z');
  assert.equal(new Date(toExclusive.getTime() - 1).toISOString(), '2026-10-01T02:59:59.999Z');
  assert.equal(businessIsoString(from), '2026-09-30T00:00:00.000-03:00');
  assert.equal(businessIsoString(new Date(toExclusive.getTime() - 1)), '2026-09-30T23:59:59.999-03:00');
  assert.equal(new Date(businessIsoString(new Date(toExclusive.getTime() - 1))).getTime(), toExclusive.getTime() - 1);
  assert.equal(new Date('2026-10-01T02:59:59.999Z') < toExclusive, true);
  assert.equal(new Date('2026-10-01T03:00:00.000Z') < toExclusive, false);
});

test('o mês padrão segue a data de Fortaleza ao cruzar a meia-noite UTC', () => {
  const before = resolveBiPeriod(undefined, undefined, new Date('2026-10-01T02:59:59.999Z'));
  const after = resolveBiPeriod(undefined, undefined, new Date('2026-10-01T03:00:00.000Z'));

  assert.equal(before.from.toISOString(), '2026-09-01T03:00:00.000Z');
  assert.equal(before.toExclusive.toISOString(), '2026-10-01T03:00:00.000Z');
  assert.equal(after.from.toISOString(), '2026-10-01T03:00:00.000Z');
  assert.equal(after.toExclusive.toISOString(), '2026-11-01T03:00:00.000Z');
});

test('a tendência inclui o mês final mesmo quando o período acaba no início dele', () => {
  const period = resolveBiPeriod('2026-08-31', '2026-09-01');
  assert.deepEqual(monthRange(period.from, period.toExclusive).map((month) => month.key), ['2026-08', '2026-09']);

  const oneDay = resolveBiPeriod('2026-09-15', '2026-09-15');
  assert.deepEqual(monthRange(oneDay.from, oneDay.toExclusive).map((month) => month.key), ['2026-09']);
});

test('fim de fevereiro bissexto avança para março sem estender o filtro', () => {
  const period = resolveBiPeriod('2028-02-29', '2028-02-29');
  assert.equal(period.from.toISOString(), '2028-02-29T03:00:00.000Z');
  assert.equal(period.toExclusive.toISOString(), '2028-03-01T03:00:00.000Z');
  assert.deepEqual(monthRange(period.from, period.toExclusive).map((month) => month.key), ['2028-02']);
});

test('dia, dia da semana e hora de atividade seguem Fortaleza', () => {
  const beforeMidnight = new Date('2026-10-01T02:59:59.999Z');
  const afterMidnight = new Date('2026-10-01T03:00:00.000Z');

  assert.equal(dayKey(beforeMidnight), '2026-09-30');
  assert.equal(dayKey(afterMidnight), '2026-10-01');
  assert.equal(businessWeekday(beforeMidnight), 3);
  assert.equal(businessHour(beforeMidnight), 23);
  assert.equal(businessHour(afterMidnight), 0);
  assert.equal(businessDayStart('2026-10-01').toISOString(), afterMidnight.toISOString());
});

test('datas impossíveis não são aceitas como filtros', () => {
  assert.equal(isValidCalendarDate('2028-02-29'), true);
  assert.equal(isValidCalendarDate('2026-02-29'), false);
  assert.equal(isValidCalendarDate('2026-09-31'), false);
  assert.equal(isValidCalendarDate('2026-9-30'), false);
});
