import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, parseStopAreas, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  const config = normalizeConfig();
  assert.equal(config.coverage, DEFAULT_CONFIG.coverage);
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
  assert.deepEqual(config.stop_areas, []);
  assert.equal(config.api_key, '');
});

test('normalizeConfig coerces and bounds the refresh interval', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 10 }).poll_frequency, 300);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});

test('normalizeConfig trims the key and falls back on an empty coverage', () => {
  const config = normalizeConfig({ api_key: ' abc ', coverage: '  ' });
  assert.equal(config.api_key, 'abc');
  assert.equal(config.coverage, 'sncf');
});

test('parseStopAreas splits on commas and lines, labels and dedupes', () => {
  const stops = parseStopAreas('stop_area:A|Gare A, stop_area:B\n\nstop_area:A|Again,');
  assert.deepEqual(stops, [
    { id: 'stop_area:A', label: 'Gare A' },
    { id: 'stop_area:B', label: 'stop_area:B' },
  ]);
});
