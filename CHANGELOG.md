# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.3.1] - 2026-12-22

## [1.3.0] - 2026-11-30

### Added

- Scene triggers: "Departures updated" (after each read of a stop area), "New disruption" (with an effect filter), "Disruption over" and "Stop area unreachable", each filterable by stop area.
- Scene actions: "Get the next departures" (one stop area, optional line, with the next departures as outputs) and "Refresh all stop areas".
- "Next departures" dashboard widget: next departures and active disruptions of a stop area, with a refresh button.
- German and Spanish texts everywhere in the manifest, in the action and status messages, and a "Scenes and dashboards" section in the four documentation files.

### Changed

- The manifest declares `countries: ["FR"]` (Navitia covers French networks), which raises the minimum Gladys version to 5.3.0.
- Disruption messages are cleaned of HTML, deduplicated, and now read with their effect and the lines affected.
- `SECURITY.md` names the integration and links to the repository's Security tab.

## [1.2.0] - 2026-11-29

## [1.1.1] - 2026-11-28

## [1.1.0] - 2026-11-28

### Added

- Navitia integration: one device per configured stop area, with the minutes before the next two departures, a text summary of the next departures and the active disruptions (cloud, API key as a secret), plus a "Test the Navitia connection" action.
- Real fr, de and es catalog descriptions and documentation.
- A dedicated cover image (`cover.png`) replacing the template one.

### Fixed

- Store name shortened to "Navitia (transports français)": the store refuses names over 30 characters.

### Removed

- The template's demo devices, weather provider, scenes and widgets.

[Unreleased]: https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/compare/v1.3.1...HEAD
[1.3.1]: https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/releases/tag/v1.1.0
