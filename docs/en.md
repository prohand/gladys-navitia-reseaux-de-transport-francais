# Navitia (French transit networks)

Follow the next departures and the disruptions of most French urban and regional networks, through the [Navitia](https://www.navitia.io) API.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Navitia (transports français)** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

1. Create a free account on [navitia.io](https://www.navitia.io/register) and copy your **API key**.
2. Pick the **coverage** of your network (`sncf`, `fr-idf` for Île-de-France, `fr-se`...).
3. List the **stop areas** to follow, separated by commas or new lines (for example `stop_area:SNCF:87271007|Gare de Lyon`). The optional `|Name` gives the device its name. Find the ids with the Navitia `places` search.
4. Save, then use **Test the Navitia connection**. The refresh interval is one minute at least.

## Usage

Each stop area becomes a device, found by the scan of Gladys, with: minutes before the next departure, minutes before the following one, a text summary of the next departures (line, direction), and the active disruptions. Use them on dashboards and in scenes, along with the triggers, actions and widget below.

## Scenes and dashboards

### Scene triggers

Each one can be limited to one stop area (**Stop area** field). Left empty, any stop area starts the scene.

- **Departures updated**: after each read of a stop area (at the refresh interval). Variables: stop name, next line, next direction, minutes before the next and the following departure, summary of the next departures, number of disruptions.
- **New disruption**: a disruption shows up on the next departures of a stop area. Optional **effect** filter (no service, reduced service, significant delays, detour...). Variables: stop name, message, effect, lines affected, number of active disruptions.
- **Disruption over**: a disruption no longer affects the stop area. Same variables.
- **Stop area unreachable**: Navitia can no longer be read for a stop area (key refused, service down...). Once per outage, again after a recovery. Variables: stop name, error.

The disruptions already running when the integration starts are the baseline: they do not fire **New disruption**.

### Scene actions

- **Get the next departures**: reads a stop area right away (optional **line**, as displayed, e.g. `B`) and updates its device. The following actions get the stop name, the line, the direction, the minutes before the next and the following departure (empty when there is none), the departures summary, the disruptions and their number. For example: "The next RER {{line}} leaves in {{minutes}} minutes".
- **Refresh all stop areas**: reads every configured stop area right away. Outputs: stop areas read, stop areas failed, number of disruptions.

These actions fire none of the integration's triggers, so a scene cannot loop.

### Dashboard widget

The **Next departures** widget shows, for the chosen stop area: the minutes before the next two departures, the list of the next departures (line, direction, minutes), the active disruptions and a **Refresh** button. Settings: stop area, optional line, number of departures shown (1 to 8).

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/issues).
