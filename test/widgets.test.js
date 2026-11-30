// The `departures` dashboard widget, through the SDK's fake Gladys and a fake
// Navitia (globalThis.fetch): no network.

import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';
import { WIDGET_KEY, buildDeparturesContent } from '../src/widgets.js';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

// 10:00 in Paris (winter, UTC+1).
const NOW = new Date('2026-01-15T09:00:00Z');
const CONFIG = {
  api_key: 'key',
  coverage: 'sncf',
  stop_areas: 'stop_area:SNCF:87271007|Gare de Lyon',
  poll_frequency: 300,
};

function fakeNavitia(disruptions = []) {
  const navitia = { calls: 0, fail: false };
  globalThis.fetch = async () => {
    navitia.calls += 1;
    if (navitia.fail) {
      return { ok: false, status: 503 };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        departures: ['100500', '101200', '102000'].map((time, i) => ({
          stop_date_time: { departure_date_time: `20260115T${time}` },
          display_informations: { label: 'A', direction: `Direction ${i}` },
        })),
        disruptions,
      }),
    };
  };
  return navitia;
}

async function startApp() {
  const gladys = createFakeGladys({ config: CONFIG });
  registerHandlers(gladys, { now: () => NOW });
  await gladys.connect();
  return { gladys, stop: gladys.fake.discoveredDevices[0].external_id };
}

test('the widget shows the next departures, fits the vocabulary and reuses the last read', async () => {
  const navitia = fakeNavitia();
  const { gladys, stop } = await startApp();
  const ack = await gladys.fake.widgetGet(WIDGET_KEY, {
    settings: { stop, max_departures: 2 },
    language: 'fr',
  });
  assert.equal(ack.success, true, ack.error);
  const { content } = ack.data;
  assert.deepEqual(validateWidgetContent(content), []);
  const byType = (type) => content.components.filter((c) => c.type === type);
  assert.equal(byType('text')[0].text, 'Gare de Lyon');
  assert.deepEqual(
    byType('value').map((c) => c.value),
    [5, 12],
  );
  assert.deepEqual(
    byType('card-list')[0].items.map((i) => i.badge.text),
    ['5 min', '12 min'],
  );
  assert.equal(byType('status')[0].items[0].color, 'success');
  assert.equal(byType('button')[0].action.key, 'refresh');
  // A second dashboard within the interval: no new Navitia call.
  await gladys.fake.widgetGet(WIDGET_KEY, { settings: { stop } });
  assert.equal(navitia.calls, 1);
});

test('the widget lists the disruptions in a danger status', () => {
  const content = buildDeparturesContent(
    { id: 's', label: 'Gare' },
    {
      departures: [],
      disruptions: [
        { id: 'd', message: 'Trafic interrompu entre A et B', effect: 'no_service', lines: 'B' },
      ],
    },
    { now: NOW },
  );
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].color, 'danger');
  assert.equal(status.items[0].value, 1);
  assert.deepEqual(status.items[1], {
    label: 'B',
    value: 'Trafic interrompu entre A et B',
    color: 'warning',
  });
  // No departure: a message instead of an empty list.
  assert.ok(content.components.some((c) => c.type === 'text' && c.text.fr));
});

test('the widget explains a missing key, an unknown stop and an outage', async () => {
  const navitia = fakeNavitia();
  const { gladys, stop } = await startApp();
  const unknown = await gladys.fake.widgetGet(WIDGET_KEY, { settings: { stop: 'nope' } });
  assert.match(unknown.data.content.components[0].text.en, /no longer/);

  navitia.fail = true;
  const down = await gladys.fake.widgetGet(WIDGET_KEY, { settings: { stop } });
  assert.match(down.data.content.components[0].text.en, /unreachable/);
  assert.deepEqual(validateWidgetContent(down.data.content), []);

  await gladys.fake.configUpdated({ ...CONFIG, api_key: '' });
  const noKey = await gladys.fake.widgetGet(WIDGET_KEY, { settings: { stop } });
  assert.match(noKey.data.content.components[0].text.en, /API key/);
});

test('the refresh button reads the stop now and answers in four languages', async () => {
  const navitia = fakeNavitia();
  const { gladys, stop } = await startApp();
  const ack = await gladys.fake.widgetAction(WIDGET_KEY, 'refresh', {}, { settings: { stop } });
  assert.equal(ack.success, true, ack.error);
  assert.deepEqual(Object.keys(ack.data.message).sort(), ['de', 'en', 'es', 'fr']);
  assert.equal(navitia.calls, 1);
  assert.equal(gladys.fake.lastState(`${stop}:next-departure`), 5);
  assert.deepEqual(gladys.fake.sceneEvents, []);
});
