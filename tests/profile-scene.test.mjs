import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPersonalScene } from '../app/area/profile-scene.ts';
const account = { id: 'synthetic-one', email_confirmed_at: '2026-01-01T00:00:00Z', app_metadata: {nutrifit360_scene: 'custom_01'} };
test('shows the personal scene only to its verified account', () => {
  assert.equal(hasPersonalScene(account, 'synthetic-one'), true);
  assert.equal(hasPersonalScene(account, 'synthetic-two'), false);
  assert.equal(hasPersonalScene({...account, email_confirmed_at: null}, 'synthetic-one'), false);
  assert.equal(hasPersonalScene({...account, app_metadata: {}, user_metadata: account.app_metadata}, 'synthetic-one'), false);
  assert.equal(hasPersonalScene(null, 'synthetic-one'), false);
  assert.equal(hasPersonalScene(account, ''), false);
});
