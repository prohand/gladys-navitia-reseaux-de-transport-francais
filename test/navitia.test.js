import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkCoverage,
  fetchStopArea,
  minutesUntil,
  parseDisruption,
  parseNavitiaDate,
} from '../src/navitia.js';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const config = { api_key: 'secret', coverage: 'sncf' };

test('parseNavitiaDate reads Paris local time, winter and summer', () => {
  assert.equal(parseNavitiaDate('20261128T231500').toISOString(), '2026-11-28T22:15:00.000Z');
  assert.equal(parseNavitiaDate('20260715T080000').toISOString(), '2026-07-15T06:00:00.000Z');
  assert.equal(parseNavitiaDate('garbage'), null);
});

test('minutesUntil rounds and never goes negative', () => {
  const now = new Date('2026-01-01T10:00:00Z');
  assert.equal(minutesUntil(new Date('2026-01-01T10:04:40Z'), now), 5);
  assert.equal(minutesUntil(new Date('2026-01-01T09:00:00Z'), now), 0);
});

test('fetchStopArea sends the key as basic auth and parses the response', async () => {
  let call;
  globalThis.fetch = async (url, options) => {
    call = { url: String(url), options };
    return {
      ok: true,
      status: 200,
      json: async () => ({
        departures: [
          {
            stop_date_time: { departure_date_time: '20261128T232000' },
            display_informations: { label: 'B', direction: 'Mitry' },
          },
          {
            stop_date_time: { departure_date_time: '20261128T231000' },
            display_informations: { label: 'B', direction: 'Robinson' },
          },
        ],
        disruptions: [
          { id: 'd1', status: 'active', messages: [{ text: 'Trafic perturbé' }] },
          { id: 'd1', status: 'active', messages: [{ text: 'Trafic perturbé' }] },
          { status: 'past', messages: [{ text: 'Old' }] },
        ],
      }),
    };
  };
  const result = await fetchStopArea(config, 'stop_area:SNCF:1');
  assert.match(call.url, /coverage\/sncf\/stop_areas\/stop_area%3ASNCF%3A1\/departures/);
  assert.equal(
    call.options.headers.Authorization,
    `Basic ${Buffer.from('secret:').toString('base64')}`,
  );
  assert.deepEqual(
    result.departures.map((d) => d.direction),
    ['Robinson', 'Mitry'],
  );
  // Active only, deduplicated by id.
  assert.deepEqual(
    result.disruptions.map((d) => [d.id, d.message]),
    [['d1', 'Trafic perturbé']],
  );
});

test('requests fail with a clear message, without leaking the key', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 401 });
  await assert.rejects(
    () => fetchStopArea(config, 'x'),
    (err) => /refused the API key/.test(err.message) && !err.message.includes('secret'),
  );
  globalThis.fetch = async () => ({ ok: false, status: 503 });
  await assert.rejects(() => checkCoverage(config), /Navitia HTTP 503/);
});

test('checkCoverage resolves the coverage id', async () => {
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ regions: [{ id: 'sncf' }] }),
  });
  assert.equal(await checkCoverage(config), 'sncf');
});

test('parseDisruption keeps plain text, a known effect and the lines affected', () => {
  const d = parseDisruption({
    id: 'abc',
    severity: { effect: 'SIGNIFICANT_DELAYS', name: 'retards' },
    messages: [{ text: '<p>Retards&nbsp;importants</p>\n<b>sur la ligne</b>' }],
    impacted_objects: [
      { pt_object: { embedded_type: 'line', name: 'RER B' } },
      { pt_object: { embedded_type: 'line', name: 'RER B' } },
      { pt_object: { embedded_type: 'stop_area', name: 'Gare' } },
      { pt_object: { embedded_type: 'line', name: 'RER D' } },
    ],
  });
  assert.deepEqual(d, {
    id: 'abc',
    message: 'Retards importants sur la ligne',
    effect: 'significant_delays',
    lines: 'RER B, RER D',
  });
  const unknown = parseDisruption({ id: 'x', cause: 'travaux', severity: { effect: 'WEIRD' } });
  assert.equal(unknown.message, 'travaux');
  assert.equal(unknown.effect, 'other_effect');
});
