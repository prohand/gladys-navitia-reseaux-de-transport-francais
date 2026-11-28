// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides the defaults and normalizes the object
// received from the SDK, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  coverage: 'sncf',
  // Seconds between two reads. Gladys polls at most once a minute: slower
  // intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
};

/**
 * Parse the `stop_areas` text field: entries separated by commas or new lines,
 * each one `stop_area_id` or `stop_area_id|Label`. Duplicates are dropped.
 * @param {unknown} raw
 * @returns {{ id: string, label: string }[]}
 */
export function parseStopAreas(raw) {
  const seen = new Set();
  const stops = [];
  for (const entry of String(raw ?? '').split(/[\n,]+/)) {
    const [idPart, ...labelParts] = entry.split('|');
    const id = idPart.trim();
    if (!id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    stops.push({ id, label: labelParts.join('|').trim() || id });
  }
  return stops;
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    api_key: String(raw.api_key ?? '').trim(),
    coverage: String(raw.coverage ?? '').trim() || DEFAULT_CONFIG.coverage,
    stop_areas: parseStopAreas(raw.stop_areas),
    poll_frequency:
      Number.isFinite(frequency) && frequency >= 60 ? frequency : DEFAULT_CONFIG.poll_frequency,
  };
}
