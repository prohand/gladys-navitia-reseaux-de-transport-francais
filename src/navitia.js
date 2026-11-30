// -----------------------------------------------------------------------------
// Minimal Navitia client (https://doc.navitia.io). The API key is sent as the
// HTTP basic-auth user name, with an empty password. Never log it.
// -----------------------------------------------------------------------------

const BASE_URL = 'https://api.navitia.io/v1';
const TIMEOUT_MS = 10000;
// French networks (the integration's scope) mostly run on this time zone;
// Navitia dates carry no offset, they are local to the coverage.
const TIMEZONE = 'Europe/Paris';

async function request(config, path, params = {}) {
  const url = new URL(`${BASE_URL}${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }
  const response = await fetch(url, {
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.api_key}:`).toString('base64')}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 401 || response.status === 403) {
    throw new Error('Navitia refused the API key (HTTP ' + response.status + ')');
  }
  if (!response.ok) {
    throw new Error(`Navitia HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * Offset (ms) of a time zone from UTC at a given instant.
 */
function zoneOffsetMs(instant, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * Parse a Navitia date ("20261128T231500", local time) into a Date.
 * @returns {Date | null}
 */
export function parseNavitiaDate(value, timeZone = TIMEZONE) {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/.exec(String(value ?? ''));
  if (!match) {
    return null;
  }
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  const naive = Date.UTC(year, month - 1, day, hour, minute, second);
  // Two passes handle the offset change around a daylight-saving switch.
  let guess = naive - zoneOffsetMs(new Date(naive), timeZone);
  guess = naive - zoneOffsetMs(new Date(guess), timeZone);
  return new Date(guess);
}

// Disruption effects (GTFS-RT vocabulary used by Navitia), lower-cased: the
// values of the `effect` filter of the `disruption_started` scene trigger.
export const DISRUPTION_EFFECTS = [
  'no_service',
  'reduced_service',
  'significant_delays',
  'detour',
  'additional_service',
  'modified_service',
  'stop_moved',
  'other_effect',
];

// Some message channels carry HTML: keep the plain text only.
const plainText = (value) =>
  String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Normalize one Navitia disruption.
 * @returns {{ id: string, message: string, effect: string, lines: string }}
 */
export function parseDisruption(raw) {
  const message =
    plainText(raw.messages?.[0]?.text) || plainText(raw.cause) || plainText(raw.severity?.name);
  const effect = String(raw.severity?.effect ?? '').toLowerCase();
  const lines = [
    ...new Set(
      (raw.impacted_objects ?? [])
        .map((o) => o.pt_object)
        .filter((o) => o?.embedded_type === 'line' && o.name)
        .map((o) => o.name),
    ),
  ];
  return {
    id: String(raw.id ?? raw.disruption_id ?? message),
    message: message || String(raw.id ?? ''),
    effect: DISRUPTION_EFFECTS.includes(effect) ? effect : 'other_effect',
    lines: lines.join(', '),
  };
}

/**
 * Next departures and active disruptions of a stop area.
 * @returns {Promise<{ departures: { at: Date, line: string, direction: string }[],
 *   disruptions: { id: string, message: string, effect: string, lines: string }[] }>}
 */
export async function fetchStopArea(config, stopAreaId, count = 8) {
  const data = await request(
    config,
    `/coverage/${encodeURIComponent(config.coverage)}/stop_areas/${encodeURIComponent(stopAreaId)}/departures`,
    { count, data_freshness: 'realtime' },
  );
  const departures = (data.departures ?? [])
    .map((item) => ({
      at: parseNavitiaDate(item.stop_date_time?.departure_date_time),
      line: item.display_informations?.label ?? item.display_informations?.code ?? '',
      direction: item.display_informations?.direction ?? '',
    }))
    .filter((d) => d.at)
    .sort((a, b) => a.at - b.at);
  const seen = new Set();
  const disruptions = (data.disruptions ?? [])
    .filter((d) => d.status === 'active')
    .map(parseDisruption)
    .filter((d) => d.message && !seen.has(d.id) && seen.add(d.id));
  return { departures, disruptions };
}

/**
 * Check the key and the coverage. Resolves the coverage id.
 */
export async function checkCoverage(config) {
  const data = await request(config, `/coverage/${encodeURIComponent(config.coverage)}`);
  return data.regions?.[0]?.id ?? config.coverage;
}

/**
 * Whole minutes from `now` to `at`, never negative.
 */
export function minutesUntil(at, now = new Date()) {
  return Math.max(0, Math.round((at.getTime() - now.getTime()) / 60000));
}
