import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { appId, installLaunchHook, readSettings } from './profiles.ts';
import type { Profile, RunGame } from './profiles.ts';

const profile = { id: 'alternate', name: 'Alternate', args: '--alternate "two words"' };
const title = { defaultId: profile.id, profiles: [profile] };
const shortcutId = '2800000000';
const gameId = ((BigInt(shortcutId) << 32n) | 0x02000000n).toString();
const fail = (error: unknown) => assert.fail(String(error));

test('ordinary AppIDs and shortcut game IDs resolve without numeric precision loss', () => {
  assert.equal(appId('730'), '730');
  assert.equal(appId(gameId), shortcutId);
  assert.equal(appId('18446744073709551616'), undefined);
  assert.equal(appId('1;2'), undefined);
  assert.equal(appId('0'), undefined);
});

test('stored defaults survive reload and a missing default selects the first profile', () => {
  const second = { id: 'second', name: 'Second', args: '' };
  const config = { [shortcutId]: { defaultId: second.id, profiles: [profile, second] } };
  assert.deepEqual(readSettings(structuredClone(config)), config);
  config[shortcutId].defaultId = 'deleted';
  assert.equal(readSettings(config)[shortcutId].defaultId, profile.id);
  assert.throws(() => readSettings({ 730: { profiles: [null] } }));
});

test('unconfigured games pass through with the same receiver and arguments', () => {
  const apps: { RunGame: RunGame<number> } = { RunGame(...args) {
    assert.equal(this, apps);
    assert.deepEqual(args, ['730', '--existing', 2, 100]);
    ran++;
  } };
  let ran = 0;
  const original = apps.RunGame;
  const uninstall = installLaunchHook(apps, () => undefined, () => assert.fail('Unexpected picker'), fail);
  apps.RunGame('730', '--existing', 2, 100);
  assert.equal(ran, 1);
  uninstall();
  assert.equal(apps.RunGame, original);
});

test('configured play preserves the original game ID and options, with only one picker', async () => {
  const calls: unknown[][] = [];
  const apps: { RunGame: RunGame<number> } = { RunGame(...args) { calls.push(args); } };
  let picked = 0;
  installLaunchHook(apps, id => id === shortcutId ? title : undefined, async entry => {
    picked++;
    assert.equal(entry.defaultId, profile.id);
    return profile;
  }, fail);
  apps.RunGame(gameId, '--existing', -1, 100);
  apps.RunGame(gameId, '', -1, 100);
  await setImmediate();
  assert.equal(picked, 1);
  assert.deepEqual(calls, [[gameId, '--existing --alternate "two words"', -1, 100]]);
});

test('cancellation and unloading an open picker never start the game', async () => {
  const apps: { RunGame: RunGame<number> } = { RunGame() { assert.fail('Unexpected launch'); } };
  let select: ((value: Profile | undefined) => void) | undefined;
  const uninstall = installLaunchHook(apps, () => title,
    () => new Promise(resolve => { select = resolve; }), fail);
  apps.RunGame(gameId, '', -1, 100);
  await setImmediate();
  select?.(undefined);
  await setImmediate();
  apps.RunGame(gameId, '', -1, 100);
  await setImmediate();
  uninstall();
  select?.(profile);
  await setImmediate();
});
