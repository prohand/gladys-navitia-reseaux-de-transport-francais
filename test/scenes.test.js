// Scene triggers and actions, through the SDK's fake Gladys and a fake
// Navitia (globalThis.fetch): no network.

import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';
import { SCENE_ACTIONS, SCENE_TRIGGERS, createEventTracker } from '../src/scenes.js';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

// 10:00 in Paris (winter, UTC+1).
const NOW = new Date('2026-01-15T09:00:00Z');
const GARE = 'stop_area:SNCF:87271007';
const CONFIG = {
  api_key: 'key',
  coverage: 'sncf',
  stop_areas: `${GARE}|Gare de Lyon, stop_area:SNCF:2|Other`,
  poll_frequency: 60,
};

const departure = (time, label, direction) => ({
  stop_date_time: { departure_date_time: `20260115T${time}` },
  display_informations: { label, direction },
});
const disruption = (id, text, effect = 'SIGNIFICANT_DELAYS') => ({
  id,
  status: 'active',
  severity: { effect },
  messages: [{ text }],
  impacted_objects: [{ pt_object: { embedded_type: 'line', name: 'RER A' } }],
});

/** A fake Navitia answering every stop with `navitia.response`, or failing. */
function fakeNavitia() {
  const navitia = {
    calls: 0,
    fail: false,
    response: {
      departures: [departure('100500', 'A', 'Boissy'), departure('101200', 'D', 'Melun')],
      disruptions: [],
    },
  };
  globalThis.fetch = async () => {
    navitia.calls += 1;
    if (navitia.fail) {
      return { ok: false, status: 503 };
    }
    return { ok: true, status: 200, json: async () => navitia.response };
  };
  return navitia;
}

async function startApp() {
  const gladys = createFakeGladys({ config: CONFIG });
  registerHandlers(gladys, { now: () => NOW });
  await gladys.connect();
  const [device] = gladys.fake.discoveredDevices;
  return { gladys, device };
}

test('a poll fires departures_updated with the next departures', async () => {
  fakeNavitia();
  const { gladys, device } = await startApp();
  assert.deepEqual(await gladys.fake.poll(device), { success: true });
  assert.deepEqual(gladys.fake.sceneEvents, [
    {
      key: SCENE_TRIGGERS.DEPARTURES_UPDATED,
      data: {
        stop: device.external_id,
        stop_name: 'Gare de Lyon',
        line: 'A',
        direction: 'Boissy',
        minutes: 5,
        following_minutes: 12,
        departures: 'A → Boissy 5 min · D → Melun 12 min',
        disruption_count: 0,
      },
    },
  ]);
  // The widget is nudged so open dashboards show the new read.
  assert.deepEqual(gladys.fake.widgetRefreshes, ['departures']);
});

test('disruptions fire disruption_started then disruption_ended', () => {
  const tracker = createEventTracker();
  const gladys = createFakeGladys();
  const stop = { id: GARE, label: 'Gare de Lyon' };
  const read = (disruptions) => ({ departures: [], disruptions });
  const d1 = { id: 'd1', message: 'Retards', effect: 'significant_delays', lines: 'RER A' };
  const d2 = { id: 'd2', message: 'Travaux', effect: 'detour', lines: '' };

  // The first read is a baseline: no disruption_started for d1.
  const first = tracker.success(gladys, stop, read([d1]), NOW);
  assert.deepEqual(
    first.map((e) => e.key),
    [SCENE_TRIGGERS.DEPARTURES_UPDATED],
  );

  const second = tracker.success(gladys, stop, read([d1, d2]), NOW);
  assert.deepEqual(second[1], {
    key: SCENE_TRIGGERS.DISRUPTION_STARTED,
    data: {
      stop: gladys.externalIds('stop-area', GARE).device,
      stop_name: 'Gare de Lyon',
      message: 'Travaux',
      effect: 'detour',
      lines: '',
      disruption_count: 2,
    },
  });
  assert.equal(second.length, 2);

  const third = tracker.success(gladys, stop, read([d2]), NOW);
  assert.deepEqual(
    third.slice(1).map((e) => [e.key, e.data.message, e.data.disruption_count]),
    [[SCENE_TRIGGERS.DISRUPTION_ENDED, 'Retards', 1]],
  );
});

test('a new disruption on a later poll reaches Gladys', async () => {
  const navitia = fakeNavitia();
  const { gladys, device } = await startApp();
  await gladys.fake.poll(device);
  navitia.response = {
    ...navitia.response,
    disruptions: [disruption('d1', '<p>Trafic interrompu</p>', 'NO_SERVICE')],
  };
  // Past the 60 s interval of the poller.
  const realNow = Date.now;
  Date.now = () => realNow() + 61000;
  try {
    await gladys.fake.poll(device);
  } finally {
    Date.now = realNow;
  }
  const started = gladys.fake.sceneEvents.find((e) => e.key === SCENE_TRIGGERS.DISRUPTION_STARTED);
  assert.deepEqual(started.data, {
    stop: device.external_id,
    stop_name: 'Gare de Lyon',
    message: 'Trafic interrompu',
    effect: 'no_service',
    lines: 'RER A',
    disruption_count: 1,
  });
});

test('stop_unreachable fires once per outage, again after a recovery', () => {
  const tracker = createEventTracker();
  const gladys = createFakeGladys();
  const stop = { id: GARE, label: 'Gare de Lyon' };
  const error = new Error('Navitia HTTP 503');
  assert.deepEqual(tracker.failure(gladys, stop, error), [
    {
      key: SCENE_TRIGGERS.STOP_UNREACHABLE,
      data: {
        stop: gladys.externalIds('stop-area', GARE).device,
        stop_name: 'Gare de Lyon',
        error: 'Navitia HTTP 503',
      },
    },
  ]);
  assert.deepEqual(tracker.failure(gladys, stop, error), []);
  tracker.success(gladys, stop, { departures: [], disruptions: [] }, NOW);
  assert.equal(tracker.failure(gladys, stop, error).length, 1);
});

test('a failing poll fires stop_unreachable and still reports the error', async () => {
  const navitia = fakeNavitia();
  navitia.fail = true;
  const { gladys, device } = await startApp();
  const ack = await gladys.fake.poll(device);
  assert.equal(ack.success, false);
  assert.match(ack.error, /503/);
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    [SCENE_TRIGGERS.STOP_UNREACHABLE],
  );
});

test('get_next_departures reads the stop, publishes states and returns outputs', async () => {
  const navitia = fakeNavitia();
  navitia.response.disruptions = [disruption('d1', 'Retards')];
  const { gladys, device } = await startApp();
  const ack = await gladys.fake.sceneAction(SCENE_ACTIONS.GET_NEXT_DEPARTURES, {
    stop: device.external_id,
    line: 'd',
  });
  assert.equal(ack.success, true, ack.error);
  assert.deepEqual(ack.data.outputs, {
    stop_name: 'Gare de Lyon',
    line: 'D',
    direction: 'Melun',
    minutes: 12,
    following_minutes: null,
    departures: 'D → Melun 12 min',
    disruptions: 'Retards',
    disruption_count: 1,
  });
  assert.equal(gladys.fake.lastState(`${device.external_id}:next-departure`), 5);
  // No loop: a scene action never fires a scene event.
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('get_next_departures fails clearly on an unknown stop or without a key', async () => {
  fakeNavitia();
  const { gladys } = await startApp();
  const unknown = await gladys.fake.sceneAction(SCENE_ACTIONS.GET_NEXT_DEPARTURES, {
    stop: 'ext:test-integration:nope',
  });
  assert.equal(unknown.success, false);
  assert.match(unknown.error, /Unknown stop area/);
  await gladys.fake.configUpdated({ ...CONFIG, api_key: '' });
  const noKey = await gladys.fake.sceneAction(SCENE_ACTIONS.GET_NEXT_DEPARTURES, {
    stop: gladys.fake.discoveredDevices[0].external_id,
  });
  assert.match(noKey.error, /API key/);
});

test('refresh_all_stops reads every stop and counts the failures', async () => {
  const navitia = fakeNavitia();
  navitia.response.disruptions = [disruption('d1', 'Retards')];
  const { gladys } = await startApp();
  const ok = await gladys.fake.sceneAction(SCENE_ACTIONS.REFRESH_ALL_STOPS);
  assert.deepEqual(ok.data.outputs, { stop_count: 2, failed_count: 0, disruption_count: 2 });
  assert.equal(navitia.calls, 2);
  navitia.fail = true;
  const failed = await gladys.fake.sceneAction(SCENE_ACTIONS.REFRESH_ALL_STOPS);
  assert.deepEqual(failed.data.outputs, { stop_count: 0, failed_count: 2, disruption_count: 0 });
  assert.deepEqual(gladys.fake.sceneEvents, []);
});
