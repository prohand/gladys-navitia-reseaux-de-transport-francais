// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the next departures and the active
// disruptions of one stop area, with a refresh button.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS, WIDGET_TEXT_VARIANTS } from '@gladysassistant/integration-sdk';
import { minutesUntil } from './navitia.js';
import { upcomingDepartures } from './stops.js';

export const WIDGET_KEY = 'departures';
export const WIDGET_ACTIONS = { REFRESH: 'refresh' };

const DEFAULT_MAX_DEPARTURES = 5;
// The card-list `list` display holds 8 rows at most.
const MAX_DEPARTURES = 8;
// Minutes count down: the content is re-pulled every minute.
const TTL_SECONDS = 60;

const T = {
  next: { en: 'Next', fr: 'Prochain', de: 'Nächste', es: 'Próximo' },
  following: { en: 'Following', fr: 'Suivant', de: 'Danach', es: 'Siguiente' },
  disruptions: { en: 'Disruptions', fr: 'Perturbations', de: 'Störungen', es: 'Incidencias' },
  none: { en: 'None', fr: 'Aucune', de: 'Keine', es: 'Ninguna' },
  refresh: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
  noDeparture: {
    en: 'No upcoming departure.',
    fr: 'Aucun prochain passage.',
    de: 'Keine anstehende Abfahrt.',
    es: 'Ninguna próxima salida.',
  },
  noKey: {
    en: 'Enter your Navitia API key in the integration configuration.',
    fr: "Saisissez votre clé d'API Navitia dans la configuration de l'intégration.",
    de: 'Geben Sie Ihren Navitia-API-Schlüssel in der Konfiguration der Integration ein.',
    es: 'Introduzca su clave de API de Navitia en la configuración de la integración.',
  },
  unknownStop: {
    en: 'This stop area is no longer in the integration configuration.',
    fr: "Cet arrêt ne figure plus dans la configuration de l'intégration.",
    de: 'Diese Haltestelle ist nicht mehr in der Konfiguration der Integration.',
    es: 'Esta parada ya no figura en la configuración de la integración.',
  },
  unreachable: {
    en: 'Navitia is unreachable for now, check the integration logs.',
    fr: "Navitia est injoignable pour l'instant, consultez les logs de l'intégration.",
    de: 'Navitia ist derzeit nicht erreichbar, prüfen Sie die Logs der Integration.',
    es: 'Navitia no está disponible por ahora, consulte los registros de la integración.',
  },
  refreshed: {
    en: 'Departures refreshed',
    fr: 'Passages rafraîchis',
    de: 'Abfahrten aktualisiert',
    es: 'Salidas actualizadas',
  },
};

const truncate = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function maxDepartures(settings) {
  const count = Number(settings?.max_departures ?? DEFAULT_MAX_DEPARTURES);
  return Number.isInteger(count)
    ? Math.min(Math.max(count, 1), MAX_DEPARTURES)
    : DEFAULT_MAX_DEPARTURES;
}

const refreshButton = () => ({
  type: 'button',
  label: T.refresh,
  icon: 'refresh-cw',
  style: 'secondary',
  action: { key: WIDGET_ACTIONS.REFRESH },
});

/** A content made of one message, and the refresh button when it may help. */
export function messageContent(message, withRefresh = false) {
  return {
    ttl_seconds: TTL_SECONDS,
    components: [
      { type: 'text', variant: WIDGET_TEXT_VARIANTS.BODY, text: message },
      ...(withRefresh ? [refreshButton()] : []),
    ],
  };
}

/**
 * The widget content of one stop area read.
 */
export function buildDeparturesContent(stop, result, { settings = {}, now = new Date() } = {}) {
  const upcoming = upcomingDepartures(result.departures, now, settings.line).slice(
    0,
    maxDepartures(settings),
  );
  const [first, second] = upcoming;
  const tile = (label, departure) => ({
    type: 'value',
    label,
    icon: 'clock',
    color: WIDGET_COLORS.PRIMARY,
    ...(departure ? { value: minutesUntil(departure.at, now), unit: 'min' } : { value: '-' }),
  });
  const components = [
    { type: 'text', variant: WIDGET_TEXT_VARIANTS.HEADING, text: truncate(stop.label, 40) },
    tile(T.next, first),
    tile(T.following, second),
  ];
  if (upcoming.length) {
    components.push({
      type: 'card-list',
      display: 'list',
      items: upcoming.map((d) => ({
        title: truncate(d.line || '?', 60),
        ...(d.direction ? { subtitle: truncate(`→ ${d.direction}`, 60) } : {}),
        badge: { text: `${minutesUntil(d.at, now)} min`, color: WIDGET_COLORS.PRIMARY },
      })),
    });
  } else {
    components.push({ type: 'text', variant: WIDGET_TEXT_VARIANTS.BODY, text: T.noDeparture });
  }
  const { disruptions } = result;
  components.push({
    type: 'status',
    items: [
      {
        label: T.disruptions,
        icon: disruptions.length ? 'alert-triangle' : 'check-circle',
        value: disruptions.length || T.none,
        color: disruptions.length ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
      },
      ...disruptions.slice(0, 9).map((d) => ({
        label: truncate(d.lines || d.effect.replace(/_/g, ' '), 40),
        value: truncate(d.message, 40),
        color: WIDGET_COLORS.WARNING,
      })),
    ],
  });
  components.push(refreshButton());
  return { ttl_seconds: TTL_SECONDS, components };
}

/**
 * Handlers of the `departures` widget.
 * @param {{ getConfig: () => object, findStop: (externalId: string) => object | undefined,
 *   readStop: (stop: object) => Promise<object>, cached: (stop: object) => object | undefined,
 *   now?: () => Date, logger?: object }} deps
 */
export function createWidgetHandlers({
  getConfig,
  findStop,
  readStop,
  cached,
  now = () => new Date(),
  logger,
}) {
  return {
    async get({ settings = {} } = {}) {
      if (!getConfig().api_key) {
        return messageContent(T.noKey);
      }
      const stop = findStop(settings.stop);
      if (!stop) {
        return messageContent(T.unknownStop);
      }
      // The last read is reused while it is fresh: open dashboards do not
      // multiply the Navitia calls.
      let result = cached(stop);
      if (!result) {
        try {
          result = await readStop(stop);
        } catch (err) {
          logger?.warn(`Widget read of ${stop.id} failed: ${err.message}`);
          return messageContent(T.unreachable, true);
        }
      }
      return buildDeparturesContent(stop, result, { settings, now: now() });
    },

    async action(actionKey, params, { settings = {} } = {}) {
      if (actionKey !== WIDGET_ACTIONS.REFRESH) {
        throw new Error(`Unknown widget action "${actionKey}"`);
      }
      if (!getConfig().api_key) {
        return T.noKey;
      }
      const stop = findStop(settings.stop);
      if (!stop) {
        return T.unknownStop;
      }
      await readStop(stop);
      return T.refreshed;
    },
  };
}
