// -----------------------------------------------------------------------------
// Consistency checks between `gladys-assistant-integration.json` and the code.
// The manifest is validated by the store indexer, but nothing there can know
// which handlers the code actually registers — these tests keep both in sync.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';
import { DEFAULT_CONFIG } from '../src/config.js';
import { SCENE_ACTIONS, SCENE_TRIGGERS, createEventTracker } from '../src/scenes.js';
import { WIDGET_KEY } from '../src/widgets.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

// Every list of form fields the manifest can declare (same field grammar).
const allFields = [
  ...(manifest.config_schema ?? []),
  ...(manifest.contact_schema ?? []),
  ...[
    ...(manifest.actions ?? []),
    ...(manifest.scene_triggers ?? []),
    ...(manifest.scene_actions ?? []),
  ].flatMap((item) => item.fields ?? []),
  ...(manifest.widgets ?? []).flatMap((widget) => widget.settings ?? []),
];

// Actions registered in index.js.
const HANDLED_ACTIONS = ['test_connection'];

// Manifest fields older Gladys releases reject as unknown, with the first
// release accepting them. The store validator refuses a manifest whose
// `gladys_version` minimum is lower: these tests catch it before a release.
const CATEGORIES_MIN_GLADYS_VERSION = [4, 86, 0];
const SCENES_AND_WIDGETS_MIN_GLADYS_VERSION = [5, 1, 0];
const COUNTRIES_MIN_GLADYS_VERSION = [5, 3, 0];

// Every multi-language text of the manifest is written in these languages.
const LANGUAGES = ['de', 'en', 'es', 'fr'];

// Minimum version of the manifest `gladys_version` range, e.g. [5, 1, 0].
function minGladysVersion() {
  const match = manifest.gladys_version.match(/>=\s*(\d+)\.(\d+)\.(\d+)/);
  assert.ok(match, 'gladys_version must declare a minimum version');
  return match.slice(1).map(Number);
}

function isAtLeast(version, required) {
  for (let i = 0; i < required.length; i += 1) {
    if (version[i] !== required[i]) {
      return version[i] > required[i];
    }
  }
  return true;
}

test('declaring catalog categories requires Gladys >= 4.86.0', () => {
  // The store vocabulary itself is checked by the store validator (unknown
  // keys are dropped with a warning there) — what this test pins is the
  // coupling rule: older cores reject any unknown manifest field, so a
  // manifest declaring `categories` must not claim compatibility below the
  // first release that accepts it.
  assert.ok(manifest.categories.length >= 1 && manifest.categories.length <= 3);
  assert.ok(
    isAtLeast(minGladysVersion(), CATEGORIES_MIN_GLADYS_VERSION),
    `categories requires gladys_version >= 4.86.0, got "${manifest.gladys_version}"`,
  );
});

test('config_schema defaults stay consistent with DEFAULT_CONFIG', () => {
  for (const field of manifest.config_schema) {
    if (field.default !== undefined) {
      assert.equal(
        DEFAULT_CONFIG[field.key],
        field.default,
        `DEFAULT_CONFIG.${field.key} must match the manifest default`,
      );
    }
  }
});

test('section fields are purely presentational', () => {
  const sections = manifest.config_schema.filter((f) => f.type === 'section');
  assert.ok(sections.length > 0, 'the manifest declares a section block');
  for (const section of sections) {
    // A section stores NO value: declaring `required`, `default` or
    // `placeholder` on it rejects the manifest, and its key must never leak
    // into the config the code manipulates.
    assert.equal(section.required, undefined, `section "${section.key}" must not be required`);
    assert.equal(section.default, undefined, `section "${section.key}" must not have a default`);
    assert.equal(
      section.placeholder,
      undefined,
      `section "${section.key}" must not have a placeholder`,
    );
    assert.ok(section.label?.en, `section "${section.key}" needs an English label`);
    assert.ok(
      !(section.key in DEFAULT_CONFIG),
      `section "${section.key}" stores no value and must not appear in DEFAULT_CONFIG`,
    );
    for (const link of section.links ?? []) {
      assert.match(link.url, /^https:\/\//, 'section links must be https');
    }
  }
});

test('the manifest version is the package version, and the image is tagged with it', () => {
  // The Release workflow writes all three: a mismatch means one was edited by
  // hand, and Gladys would offer a version whose image is another one.
  assert.equal(manifest.version, pkg.version, 'manifest version must match package.json');
  assert.ok(
    manifest.docker_image.endsWith(`:${manifest.version}`),
    `docker_image must be tagged :${manifest.version}, got "${manifest.docker_image}"`,
  );
});

test('the catalog description holds 10 to 100 characters per language', () => {
  // A store rule (the catalog card is short): a longer text rejects the
  // manifest.
  assert.ok(manifest.description.en, 'the description needs an English text');
  for (const [lang, text] of Object.entries(manifest.description)) {
    assert.ok(
      text.length >= 10 && text.length <= 100,
      `description.${lang} has ${text.length} characters (10 to 100 allowed)`,
    );
  }
});

test('field placeholders are multi-language objects', () => {
  // Like `label` and `description`: a plain string rejects the manifest.
  const withPlaceholder = allFields.filter((f) => f.placeholder !== undefined);
  assert.ok(withPlaceholder.length > 0, 'the manifest declares a placeholder');
  for (const field of withPlaceholder) {
    assert.equal(typeof field.placeholder, 'object', `field "${field.key}": placeholder`);
    assert.ok(field.placeholder.en, `field "${field.key}": placeholder needs an English text`);
  }
});

test('every manifest action has a registered handler', () => {
  for (const action of manifest.actions ?? []) {
    assert.ok(HANDLED_ACTIONS.includes(action.key), `action "${action.key}" has no handler`);
  }
});

test('the integration is cloud-only and declares its API key as a secret', () => {
  // Only api.navitia.io is called: nothing on the home network.
  assert.deepEqual(manifest.transports, ['cloud']);
  const apiKey = manifest.config_schema.find((f) => f.key === 'api_key');
  assert.equal(apiKey.type, 'secret');
});

test('the service is French: countries is FR, which requires Gladys >= 5.3.0', () => {
  assert.deepEqual(manifest.countries, ['FR']);
  assert.ok(isAtLeast(minGladysVersion(), COUNTRIES_MIN_GLADYS_VERSION));
});

test('scene triggers, scene actions and widgets require Gladys >= 5.1.0', () => {
  assert.ok(manifest.scene_triggers.length > 0);
  assert.ok(manifest.scene_actions.length > 0);
  assert.ok(manifest.widgets.length > 0);
  assert.ok(isAtLeast(minGladysVersion(), SCENES_AND_WIDGETS_MIN_GLADYS_VERSION));
});

test('every multi-language text of the manifest is in en, fr, de and es', () => {
  // Walk the whole manifest: any object holding an `en` string is a text.
  const missing = [];
  const walk = (node, path) => {
    if (Array.isArray(node)) {
      node.forEach((child, i) => walk(child, `${path}[${i}]`));
    } else if (node && typeof node === 'object') {
      if (typeof node.en === 'string') {
        for (const lang of LANGUAGES) {
          if (typeof node[lang] !== 'string' || !node[lang].trim()) {
            missing.push(`${path}.${lang}`);
          }
        }
      } else {
        for (const [key, child] of Object.entries(node)) walk(child, `${path}.${key}`);
      }
    }
  };
  walk(manifest, 'manifest');
  assert.deepEqual(missing, []);
});

test('the scene triggers are the ones the code fires, with matching data keys', () => {
  assert.deepEqual(
    manifest.scene_triggers.map((t) => t.key).sort(),
    Object.values(SCENE_TRIGGERS).sort(),
  );
  // Produce one event of each kind and compare its data with the declaration:
  // the core keeps only the declared field and variable keys.
  const gladys = createFakeGladys();
  const tracker = createEventTracker();
  const stop = { id: 'stop_area:X', label: 'X' };
  const d = { id: 'd', message: 'm', effect: 'detour', lines: 'B' };
  const events = [
    ...tracker.success(gladys, stop, { departures: [], disruptions: [] }),
    ...tracker.success(gladys, stop, { departures: [], disruptions: [d] }),
    ...tracker.success(gladys, stop, { departures: [], disruptions: [] }),
    ...tracker.failure(gladys, stop, new Error('e')),
  ];
  for (const trigger of manifest.scene_triggers) {
    const event = events.find((e) => e.key === trigger.key);
    assert.ok(event, `trigger "${trigger.key}" is never fired`);
    // A key can be both a filter field and a variable (the disruption effect).
    const declared = [
      ...new Set([...(trigger.fields ?? []), ...trigger.variables].map((f) => f.key)),
    ].sort();
    assert.deepEqual(Object.keys(event.data).sort(), declared, `trigger "${trigger.key}" data`);
  }
});

test('the disruption effect filter lists the effects the code emits', async () => {
  const { DISRUPTION_EFFECTS } = await import('../src/navitia.js');
  const field = manifest.scene_triggers
    .find((t) => t.key === SCENE_TRIGGERS.DISRUPTION_STARTED)
    .fields.find((f) => f.key === 'effect');
  assert.deepEqual(
    field.options.map((o) => o.value),
    DISRUPTION_EFFECTS,
  );
});

test('every scene action and widget of the manifest has a registered handler', async () => {
  assert.deepEqual(
    manifest.scene_actions.map((a) => a.key).sort(),
    Object.values(SCENE_ACTIONS).sort(),
  );
  assert.deepEqual(
    manifest.widgets.map((w) => w.key),
    [WIDGET_KEY],
  );
  // Without a configured key every handler answers, none says "not implemented".
  const gladys = createFakeGladys();
  registerHandlers(gladys);
  for (const action of manifest.scene_actions) {
    const ack = await gladys.fake.sceneAction(action.key, {});
    assert.notEqual(ack.error, 'not implemented', `scene action "${action.key}"`);
  }
  for (const widget of manifest.widgets) {
    const ack = await gladys.fake.widgetGet(widget.key);
    assert.equal(ack.success, true, `widget "${widget.key}"`);
  }
});
