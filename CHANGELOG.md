# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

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

[Unreleased]: https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/releases/tag/v1.1.0
