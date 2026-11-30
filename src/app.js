// -----------------------------------------------------------------------------
// Registers every handler on a GladysIntegration (the real one in index.js,
// the SDK's fake Gladys in the tests). Must run BEFORE connect().
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { checkCoverage, fetchStopArea } from './navitia.js';
import {
  buildDiscoveredDevices,
  buildStates,
  createPoller,
  findStopByDevice,
  testConnection,
} from './stops.js';
import { createEventTracker, createSceneActions } from './scenes.js';
import { WIDGET_KEY, createWidgetHandlers } from './widgets.js';

const logger = createLogger({ name: 'app' });

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ now?: () => Date }} [options] clock, injectable for the tests
 */
export function registerHandlers(gladys, { now = () => new Date() } = {}) {
  // Current configuration (hot-reloaded via onConfigUpdated).
  let config = normalizeConfig();
  const getConfig = () => config;
  // Last successful read of each stop area: { result, at }.
  const cache = new Map();
  const tracker = createEventTracker();

  const findStop = (externalId) => findStopByDevice(gladys, config, { external_id: externalId });

  // Read a stop area, publish its states, keep the result for the widget.
  // Shared by the polls, the scene actions and the widget; fires no event.
  async function readStop(stop) {
    const result = await fetchStopArea(config, stop.id);
    cache.set(stop.id, { result, at: now().getTime() });
    await gladys.publishStates(buildStates(gladys, stop.id, result, now()));
    return result;
  }

  // A cached read stays fresh for one refresh interval, five minutes at most:
  // the 8 departures of an hour-old read may all have left already.
  const MAX_CACHE_MS = 5 * 60 * 1000;
  function cached(stop) {
    const entry = cache.get(stop.id);
    const maxAge = Math.min(config.poll_frequency * 1000, MAX_CACHE_MS);
    return entry && now().getTime() - entry.at < maxAge ? entry.result : undefined;
  }

  async function fireEvents(events) {
    for (const { key, data } of events) {
      try {
        await gladys.publishSceneEvent(key, data);
      } catch (err) {
        logger.warn(`Scene event ${key} refused: ${err.message}`);
      }
    }
  }

  // A poll: the read, then the scene events it implies.
  async function pollRead(_gladys, _config, stop) {
    let result;
    try {
      result = await readStop(stop);
    } catch (err) {
      await fireEvents(tracker.failure(gladys, stop, err));
      throw err;
    }
    await fireEvents(tracker.success(gladys, stop, result, now()));
    gladys.requestWidgetRefresh(WIDGET_KEY);
  }

  async function publishDevices() {
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  }

  // Discovery: the stop areas listed in the configuration.
  gladys.onScanRequest(async () => {
    logger.info('onScanRequest -> publishing discovered devices');
    await publishDevices();
  });

  // Polling: Gladys calls once a minute, the poller applies the user's interval.
  const pollDevice = createPoller(pollRead);
  gladys.onPoll(async (device) => {
    if (!(await pollDevice(gladys, device, config))) {
      logger.debug(`onPoll skipped for ${device.external_id}`);
    }
  });

  // Manifest action: button of the Configuration screen.
  gladys.onAction('test_connection', () => testConnection(config, checkCoverage));

  // Scene actions (manifest `scene_actions`).
  const sceneActions = createSceneActions({ getConfig, findStop, readStop, now });
  for (const [key, handler] of Object.entries(sceneActions)) {
    gladys.onSceneAction(key, handler);
  }

  // Dashboard widget (manifest `widgets`).
  const widget = createWidgetHandlers({ getConfig, findStop, readStop, cached, now, logger });
  gladys.onWidgetGet(WIDGET_KEY, widget.get);
  gladys.onWidgetAction(WIDGET_KEY, widget.action);

  gladys.onConfigUpdated(async (newConfig) => {
    logger.info('onConfigUpdated -> new configuration received');
    config = normalizeConfig(newConfig);
    cache.clear();
    // Idempotent (upsert by external_id).
    await publishDevices();
    gladys.requestWidgetRefresh(WIDGET_KEY);
  });

  gladys.on('connected', async () => {
    try {
      config = normalizeConfig(await gladys.getConfig());
      await publishDevices();
      await gladys.setConnectionStatus(true);
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
      await gladys
        .setConnectionStatus(false, {
          en: 'Initialization failed, check the integration logs.',
          fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
          de: 'Die Initialisierung ist fehlgeschlagen, prüfen Sie die Logs der Integration.',
          es: 'La inicialización ha fallado, consulte los registros de la integración.',
        })
        .catch(() => {});
    }
  });

  return { getConfig };
}
