// -----------------------------------------------------------------------------
// One Gladys device per Navitia stop area (the user lists them in the config).
// Features: minutes before the next two departures, a text summary of the
// next departures, and the active disruptions.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { fetchStopArea, minutesUntil } from './navitia.js';

const DEVICE_TYPE = 'stop-area';
const logger = createLogger({ name: DEVICE_TYPE });

export const FEATURE = {
  NEXT: 'next-departure',
  FOLLOWING: 'following-departure',
  SUMMARY: 'departures',
  DISRUPTIONS: 'disruptions',
};

const MAX_TEXT = 255;
const truncate = (text) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text);

// A stop area id such as "stop_area:SNCF:87271007" is the platform id: stable.
export function stopExternalId(gladys, stopAreaId) {
  return gladys.externalIds(DEVICE_TYPE, stopAreaId).device;
}

export function buildStopDevice(gladys, stop) {
  const ids = gladys.externalIds(DEVICE_TYPE, stop.id);
  const minutes = (name, key) => ({
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.DURATION,
    type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
    unit: DEVICE_FEATURE_UNITS.MINUTES,
    min: 0,
    max: 1440,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  });
  const text = (name, key) => ({
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.TEXT,
    type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
    min: 0,
    max: 0,
    read_only: true,
    has_feedback: false,
    keep_history: false,
  });
  return {
    name: stop.label,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      minutes('Next departure (min)', FEATURE.NEXT),
      minutes('Following departure (min)', FEATURE.FOLLOWING),
      text('Next departures', FEATURE.SUMMARY),
      text('Disruptions', FEATURE.DISRUPTIONS),
    ],
  };
}

export function buildDiscoveredDevices(gladys, config) {
  return config.stop_areas.map((stop) => buildStopDevice(gladys, stop));
}

/**
 * Format the states to publish for a stop area.
 */
export function buildStates(gladys, stopAreaId, { departures, disruptions }, now = new Date()) {
  const ids = gladys.externalIds(DEVICE_TYPE, stopAreaId);
  const upcoming = departures.filter((d) => d.at.getTime() >= now.getTime() - 30000);
  const states = [];
  const [first, second] = upcoming;
  if (first) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.NEXT),
      state: minutesUntil(first.at, now),
    });
  }
  if (second) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.FOLLOWING),
      state: minutesUntil(second.at, now),
    });
  }
  const summary = upcoming
    .map(
      (d) => `${[d.line, d.direction].filter(Boolean).join(' → ')} ${minutesUntil(d.at, now)} min`,
    )
    .join(' · ');
  states.push({
    device_feature_external_id: ids.feature(FEATURE.SUMMARY),
    text: truncate(summary || '-'),
  });
  states.push({
    device_feature_external_id: ids.feature(FEATURE.DISRUPTIONS),
    text: truncate(disruptions.length ? disruptions.join(' · ') : '-'),
  });
  return states;
}

/**
 * Read one stop area and publish its states.
 */
export async function pollStop(gladys, config, stopAreaId) {
  logger.info(`Polling ${stopAreaId}`);
  const result = await fetchStopArea(config, stopAreaId);
  await gladys.publishStates(buildStates(gladys, stopAreaId, result));
}

/**
 * Find the configured stop area owning a device, from its external_id.
 */
export function findStopByDevice(gladys, config, device) {
  return config.stop_areas.find((stop) => stopExternalId(gladys, stop.id) === device.external_id);
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher honouring the user's `poll_frequency`.
 * Resolves `true` when the device was read, `false` when skipped.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    const stop = findStopByDevice(gladys, config, device);
    if (!stop || !config.api_key) {
      return false;
    }
    const now = Date.now();
    const last = lastReads.get(device.external_id);
    if (last !== undefined && now - last < config.poll_frequency * 1000 - POLL_TOLERANCE_MS) {
      return false;
    }
    await pollStop(gladys, config, stop.id);
    lastReads.set(device.external_id, now);
    return true;
  };
}

/**
 * Handler of the `test_connection` manifest action.
 */
export async function testConnection(config, checkCoverage) {
  if (!config.api_key) {
    return {
      en: 'Enter your Navitia API key first.',
      fr: "Saisissez d'abord votre clé d'API Navitia.",
    };
  }
  const coverage = await checkCoverage(config);
  return {
    en: `Navitia OK: coverage "${coverage}" is reachable.`,
    fr: `Navitia OK : la couverture « ${coverage} » est accessible.`,
  };
}
