import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';
import {
  FEATURE,
  buildDiscoveredDevices,
  buildStates,
  createPoller,
  summarizeStop,
  testConnection,
} from '../src/stops.js';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const config = normalizeConfig({
  api_key: 'k',
  stop_areas: 'stop_area:SNCF:87271007|Gare de Lyon, stop_area:SNCF:87686006',
  poll_frequency: 300,
});

test('one device per configured stop area, accepted by Gladys', async () => {
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, config);
  assert.equal(devices.length, 2);
  assert.equal(devices[0].name, 'Gare de Lyon');
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
});

test('every feature carries the columns Gladys needs to create it', () => {
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const f of device.features) {
      assert.ok(f.name, 'name');
      assert.ok(Number.isFinite(f.min) && Number.isFinite(f.max) && f.min <= f.max);
      assert.equal(typeof f.read_only, 'boolean');
      assert.equal(typeof f.has_feedback, 'boolean');
    }
  }
});

test('buildStates publishes minutes and texts, skipping past departures', () => {
  const gladys = createFakeGladys();
  const now = new Date('2026-01-01T10:00:00Z');
  const states = buildStates(
    gladys,
    'stop_area:X',
    {
      departures: [
        { at: new Date('2026-01-01T09:50:00Z'), line: 'B', direction: 'Old' },
        { at: new Date('2026-01-01T10:05:00Z'), line: 'B', direction: 'Mitry' },
        { at: new Date('2026-01-01T10:12:00Z'), line: 'B', direction: 'Robinson' },
      ],
      disruptions: [{ id: 'd', message: 'Travaux', effect: 'detour', lines: '' }],
    },
    now,
  );
  const byKey = Object.fromEntries(
    states.map((s) => [s.device_feature_external_id.split(':').pop(), s]),
  );
  assert.equal(byKey[FEATURE.NEXT].state, 5);
  assert.equal(byKey[FEATURE.FOLLOWING].state, 12);
  assert.match(byKey[FEATURE.SUMMARY].text, /B → Mitry 5 min · B → Robinson 12 min/);
  assert.equal(byKey[FEATURE.DISRUPTIONS].text, 'Travaux');
});

test('the poller reads a device, then skips until the interval has passed', async () => {
  const gladys = createFakeGladys();
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return { ok: true, status: 200, json: async () => ({ departures: [], disruptions: [] }) };
  };
  const [device] = buildDiscoveredDevices(gladys, config);
  const poll = createPoller();
  assert.equal(await poll(gladys, device, config), true);
  assert.equal(await poll(gladys, device, config), false);
  assert.equal(calls, 1);
  assert.ok(gladys.fake.states.length >= 2);
  assert.equal(await poll(gladys, { external_id: 'unknown' }, config), false);
});

test('the poller does nothing without an API key', async () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(await createPoller()(gladys, device, { ...config, api_key: '' }), false);
});

test('testConnection reports a missing key and a reachable coverage', async () => {
  const noKey = await testConnection({ api_key: '' }, async () => 'x');
  assert.match(noKey.en, /API key/);
  const ok = await testConnection(config, async () => 'sncf');
  assert.match(ok.en, /sncf/);
});

test('summarizeStop filters by line and says null when nothing leaves', () => {
  const now = new Date('2026-01-01T10:00:00Z');
  const result = {
    departures: [
      { at: new Date('2026-01-01T10:03:00Z'), line: 'A', direction: 'Boissy' },
      { at: new Date('2026-01-01T10:07:00Z'), line: 'B', direction: 'Mitry' },
    ],
    disruptions: [],
  };
  const b = summarizeStop(result, now, ' b ');
  assert.equal(b.line, 'B');
  assert.equal(b.minutes, 7);
  assert.equal(b.following_minutes, null);
  const none = summarizeStop(result, now, 'Z');
  assert.equal(none.minutes, null);
  assert.equal(none.departures, '');
});

test('testConnection answers in the four languages', async () => {
  for (const message of [
    await testConnection({ api_key: '' }, async () => 'x'),
    await testConnection(config, async () => 'sncf'),
  ]) {
    assert.deepEqual(Object.keys(message).sort(), ['de', 'en', 'es', 'fr']);
  }
});
