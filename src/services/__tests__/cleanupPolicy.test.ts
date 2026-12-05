import { isIdleRoom } from '../../../functions/src/easyTeamCleanupPolicy';

it('expires rooms only after their last activity reaches the cutoff', () => {
  expect(isIdleRoom({ meta: { lastActivity: 100 } }, 100)).toBe(true);
  expect(isIdleRoom({ meta: { lastActivity: 101 } }, 100)).toBe(false);
  expect(isIdleRoom({ meta: {} }, 100)).toBe(false);
  expect(isIdleRoom(null, 100)).toBe(false);
});
