import assert from 'node:assert/strict';
import test from 'node:test';

import { buildAppointmentWhere } from './schedule.service';

test('agenda filtra por consultor e usa limite final exclusivo', () => {
  const where = buildAppointmentWhere({
    consultantId: 'consultant-1',
    from: '2026-07-15T00:00:00.000Z',
    to: '2026-07-16T00:00:00.000Z',
  });

  assert.deepEqual(where, {
    consultantId: 'consultant-1',
    date: {
      gte: new Date('2026-07-15T00:00:00.000Z'),
      lt: new Date('2026-07-16T00:00:00.000Z'),
    },
  });
});
