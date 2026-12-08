import assert from 'node:assert/strict';
import test from 'node:test';
import {
  accountTabCookie,
  accountTabHref,
  parseAccountTab,
  parseSettingsSection,
  settingsSectionCookie,
  settingsSectionHref,
} from './settingsSection.ts';

test('a settings address names the pane', () => {
  assert.equal(settingsSectionHref('account'), '/account?tab=settings&section=account');
  assert.equal(settingsSectionHref('review'), '/account?tab=settings&section=review');
});

test('only the four panes are sections', () => {
  assert.equal(parseSettingsSection('appearance'), 'appearance');
  assert.equal(parseSettingsSection('notifications'), 'notifications');
  assert.equal(parseSettingsSection(undefined), null);
  assert.equal(parseSettingsSection('stats'), null);
});

test('a stats address names the stats tab', () => {
  assert.equal(accountTabHref('stats', 'review'), '/account?tab=stats');
  assert.equal(accountTabHref('friends', 'account'), '/account?tab=friends');
  assert.equal(
    accountTabHref('settings', 'appearance'),
    '/account?tab=settings&section=appearance',
  );
});

test('only the profile tabs are remembered', () => {
  assert.equal(parseAccountTab('stats'), 'stats');
  assert.equal(parseAccountTab('settings'), 'settings');
  assert.equal(parseAccountTab('review'), null);
});

test('the remembered tab is stored in a cookie', () => {
  assert.equal(
    accountTabCookie('stats'),
    'account-tab=stats; Path=/; Max-Age=31536000; SameSite=Lax',
  );
});

test('the remembered pane is stored in a cookie', () => {
  assert.equal(
    settingsSectionCookie('review'),
    'settings-section=review; Path=/; Max-Age=31536000; SameSite=Lax',
  );
});
