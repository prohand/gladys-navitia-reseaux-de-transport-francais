// -----------------------------------------------------------------------------
// Scene triggers and actions (manifest `scene_triggers` / `scene_actions`).
//
// Triggers are fired by the polls only: a scene action or a widget button
// reads a stop too, but never fires an event, so a scene bound to an event
// cannot loop through its own action.
// -----------------------------------------------------------------------------

import { stopExternalId, summarizeStop } from './stops.js';

export const SCENE_TRIGGERS = {
  DEPARTURES_UPDATED: 'departures_updated',
  DISRUPTION_STARTED: 'disruption_started',
  DISRUPTION_ENDED: 'disruption_ended',
  STOP_UNREACHABLE: 'stop_unreachable',
};

export const SCENE_ACTIONS = {
  GET_NEXT_DEPARTURES: 'get_next_departures',
  REFRESH_ALL_STOPS: 'refresh_all_stops',
};

// Event strings are capped at 1000 characters by the core.
const MAX_EVENT_TEXT = 1000;
const cap = (text) => String(text ?? '').slice(0, MAX_EVENT_TEXT);

function disruptionData(device, stop, disruption, remaining) {
  return {
    stop: device,
    stop_name: stop.label,
    message: cap(disruption.message),
    effect: disruption.effect,
    lines: cap(disruption.lines),
    disruption_count: remaining,
  };
}

/**
 * Remember, per stop area, the last disruptions seen and whether the last
 * read failed, and turn each poll outcome into the scene events to fire.
 *
 * The first successful read of a stop is a baseline: the disruptions already
 * running when the integration starts do not fire `disruption_started`
 * (a restart would fire them again otherwise).
 */
export function createEventTracker() {
  const stops = new Map();
  return {
    /** A poll read the stop: `departures_updated`, then the disruption diff. */
    success(gladys, stop, result, now = new Date()) {
      const device = stopExternalId(gladys, stop.id);
      const previous = stops.get(stop.id);
      const current = new Map(result.disruptions.map((d) => [d.id, d]));
      stops.set(stop.id, { disruptions: current, failing: false });

      const summary = summarizeStop(result, now);
      const events = [
        {
          key: SCENE_TRIGGERS.DEPARTURES_UPDATED,
          data: {
            stop: device,
            stop_name: stop.label,
            line: summary.line,
            direction: summary.direction,
            minutes: summary.minutes,
            following_minutes: summary.following_minutes,
            departures: cap(summary.departures),
            disruption_count: summary.disruption_count,
          },
        },
      ];
      if (previous?.disruptions) {
        for (const [id, disruption] of current) {
          if (!previous.disruptions.has(id)) {
            events.push({
              key: SCENE_TRIGGERS.DISRUPTION_STARTED,
              data: disruptionData(device, stop, disruption, current.size),
            });
          }
        }
        for (const [id, disruption] of previous.disruptions) {
          if (!current.has(id)) {
            events.push({
              key: SCENE_TRIGGERS.DISRUPTION_ENDED,
              data: disruptionData(device, stop, disruption, current.size),
            });
          }
        }
      }
      return events;
    },

    /** A poll failed: `stop_unreachable` once, until a read succeeds again. */
    failure(gladys, stop, error) {
      const previous = stops.get(stop.id);
      if (previous?.failing) {
        return [];
      }
      stops.set(stop.id, { disruptions: previous?.disruptions ?? null, failing: true });
      return [
        {
          key: SCENE_TRIGGERS.STOP_UNREACHABLE,
          data: {
            stop: stopExternalId(gladys, stop.id),
            stop_name: stop.label,
            error: cap(error?.message ?? error),
          },
        },
      ];
    },
  };
}

/**
 * Handlers of the manifest `scene_actions`, keyed like the manifest.
 * @param {{ getConfig: () => object, findStop: (externalId: string) => object | undefined,
 *   readStop: (stop: object) => Promise<object>, now?: () => Date }} deps
 */
export function createSceneActions({ getConfig, findStop, readStop, now = () => new Date() }) {
  const requireKey = () => {
    if (!getConfig().api_key) {
      throw new Error('The Navitia API key is not configured');
    }
  };

  return {
    // Read one stop now and hand its next departures to the rest of the scene.
    async [SCENE_ACTIONS.GET_NEXT_DEPARTURES](fields = {}) {
      requireKey();
      const stop = findStop(fields.stop);
      if (!stop) {
        throw new Error('Unknown stop area: pick a device of the integration');
      }
      const result = await readStop(stop);
      const summary = summarizeStop(result, now(), fields.line);
      return {
        stop_name: stop.label,
        line: summary.line,
        direction: summary.direction,
        // null when there is no departure: a sentinel such as -1 would pass a
        // "less than 5 minutes" condition of the scene.
        minutes: summary.minutes,
        following_minutes: summary.following_minutes,
        departures: summary.departures,
        disruptions: summary.disruptions,
        disruption_count: summary.disruption_count,
      };
    },

    // Read every configured stop now (devices updated), whatever the interval.
    async [SCENE_ACTIONS.REFRESH_ALL_STOPS]() {
      requireKey();
      const stops = getConfig().stop_areas;
      const results = await Promise.allSettled(stops.map((stop) => readStop(stop)));
      const read = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
      return {
        stop_count: read.length,
        failed_count: results.length - read.length,
        disruption_count: read.reduce((sum, r) => sum + r.disruptions.length, 0),
      };
    },
  };
}
