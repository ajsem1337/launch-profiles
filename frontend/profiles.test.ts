import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { appId, combineOptions, installLaunchHook, launchWith, readSettings, restoreAll } from './profiles.ts';
import type { Journal, Profile, RunGame, SteamOptions } from './profiles.ts';

const profile = { name: 'Alternate', args: '--alternate "two words"' };
const shortcutId = '2800000000';
const gameId = ((BigInt(shortcutId) << 32n) | 0x02000000n).toString();
const fail = (error: unknown) => assert.fail(String(error));

function fakeSteam(options: string) {
  const state = { options, journal: {} as Awaited<ReturnType<Journal['read']>> };
  const steam: SteamOptions = {
    get: async () => state.options,
    set: async (_id, value) => { state.options = value; },
  };
  const journal: Journal = {
    read: async () => state.journal,
    write: async entries => { state.journal = entries; },
  };
  return { state, steam, journal };
}

test('ordinary AppIDs and shortcut game IDs resolve without numeric precision loss', () => {
  assert.equal(appId('730'), '730');
  assert.equal(appId(gameId), shortcutId);
  assert.equal(appId('18446744073709551616'), undefined);
  assert.equal(appId('1;2'), undefined);
  assert.equal(appId('0'), undefined);
});

test('settings are read back unchanged and damaged ones are refused', () => {
  const settings = { [shortcutId]: [profile, { name: 'Plain', args: '' }] };
  assert.deepEqual(readSettings(structuredClone(settings)), settings);
  assert.deepEqual(readSettings(null), {});
  assert.deepEqual(readSettings({ 730: [] }), {});
  assert.throws(() => readSettings({ 730: [null] }));
  assert.throws(() => readSettings({ 730: [{ name: ' ', args: '' }] }));
  assert.throws(() => readSettings({ nonsense: [profile] }));
});

test('arguments extend the saved options unless the profile brings its own command line', () => {
  assert.equal(combineOptions('', '--a'), '--a');
  assert.equal(combineOptions('wrapper %command% --play', '--a'), 'wrapper %command% --play --a');
  assert.equal(combineOptions('wrapper %command%', 'other %command% --a'), 'other %command% --a');
  assert.equal(combineOptions('--saved', ''), '--saved');
});

test('the title starts with the profile and gets its saved options back', async () => {
  const { state, steam, journal } = fakeSteam('--saved');
  await launchWith(steam, journal, '730', '--a', async () => {
    assert.equal(state.options, '--saved --a');
    assert.deepEqual(state.journal, { 730: { saved: '--saved', used: '--saved --a' } });
  });
  assert.equal(state.options, '--saved');
  assert.deepEqual(state.journal, {});
});

test('a failed start also puts the saved options back', async () => {
  const { state, steam, journal } = fakeSteam('--saved');
  await assert.rejects(launchWith(steam, journal, '730', '--a', async () => { throw new Error('no start'); }), /no start/);
  assert.equal(state.options, '--saved');
  assert.deepEqual(state.journal, {});
});

test('options left behind by an interrupted start are put back, edited ones are kept', async () => {
  const interrupted = fakeSteam('--saved --a');
  interrupted.state.journal = { 730: { saved: '--saved', used: '--saved --a' } };
  await restoreAll(interrupted.steam, interrupted.journal);
  assert.equal(interrupted.state.options, '--saved');
  assert.deepEqual(interrupted.state.journal, {});

  const edited = fakeSteam('--mine');
  edited.state.journal = { 730: { saved: '--saved', used: '--saved --a' } };
  await restoreAll(edited.steam, edited.journal);
  assert.equal(edited.state.options, '--mine');
  assert.deepEqual(edited.state.journal, {});
});

test('a profile without arguments leaves the options alone', async () => {
  const { state, steam, journal } = fakeSteam('--saved');
  steam.set = async () => assert.fail('Unexpected change');
  let started = 0;
  await launchWith(steam, journal, '730', '', async () => { started++; });
  assert.equal(started, 1);
  assert.deepEqual(state.journal, {});
});

test('unconfigured games pass through with the same receiver and arguments', () => {
  let ran = 0;
  const apps: { RunGame: RunGame<number> } = { RunGame(...args) {
    assert.equal(this, apps);
    assert.deepEqual(args, ['730', '--existing', 2, 100]);
    ran++;
  } };
  const original = apps.RunGame;
  const uninstall = installLaunchHook(apps, () => undefined, () => assert.fail('Unexpected picker'),
    () => assert.fail('Unexpected launch'), fail);
  apps.RunGame('730', '--existing', 2, 100);
  assert.equal(ran, 1);
  uninstall();
  assert.equal(apps.RunGame, original);
});

test('a configured title asks once and starts under its original game ID', async () => {
  const calls: unknown[][] = [];
  const apps: { RunGame: RunGame<number> } = { RunGame(...args) { calls.push(args); } };
  let asked = 0;
  installLaunchHook(apps, id => id === shortcutId ? [profile] : undefined, async (id, profiles) => {
    asked++;
    assert.equal(id, shortcutId);
    return profiles[0];
  }, async (id, chosen, run) => {
    assert.equal(id, shortcutId);
    assert.equal(chosen, profile);
    run();
  }, fail);
  apps.RunGame(gameId, '', -1, 100);
  apps.RunGame(gameId, '', -1, 100);
  await setImmediate();
  assert.equal(asked, 1);
  assert.deepEqual(calls, [[gameId, '', -1, 100]]);
});

test('cancellation and unloading an open picker never start the game', async () => {
  const apps: { RunGame: RunGame<number> } = { RunGame() { assert.fail('Unexpected launch'); } };
  let select: ((value: Profile | undefined) => void) | undefined;
  const uninstall = installLaunchHook(apps, () => [profile],
    () => new Promise(resolve => { select = resolve; }), () => assert.fail('Unexpected launch'), fail);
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
