import { hasAnalyticsConsent, hasBeenAskedConsent } from '../analytics';

jest.mock('../firebase', () => ({ database: {}, ensureFirebaseUser: jest.fn() }));

afterEach(() => localStorage.clear());

it('asks previous opt-in users to consent to the new identifier', () => {
  localStorage.setItem('easyeditor-analytics-consent', 'true');
  expect(hasAnalyticsConsent()).toBe(false);
  expect(hasBeenAskedConsent()).toBe(false);
});

it('preserves a previous opt-out without prompting again', () => {
  localStorage.setItem('easyeditor-analytics-consent', 'false');
  expect(hasAnalyticsConsent()).toBe(false);
  expect(hasBeenAskedConsent()).toBe(true);
});
