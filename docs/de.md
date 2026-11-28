# Navitia (französische Verkehrsnetze)

Verfolgen Sie die nächsten Abfahrten und Störungen der meisten französischen Stadt- und Regionalnetze über die [Navitia](https://www.navitia.io)-API.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Navitia (réseaux de transport français)** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Erstellen Sie ein kostenloses Konto auf [navitia.io](https://www.navitia.io/register) und kopieren Sie Ihren **API-Schlüssel**.
2. Wählen Sie die **Abdeckung** Ihres Netzes (`sncf`, `fr-idf` für Île-de-France, `fr-se`...).
3. Listen Sie die zu verfolgenden **Haltestellen** auf, getrennt durch Kommas oder Zeilenumbrüche (z. B. `stop_area:SNCF:87271007|Gare de Lyon`). Das optionale `|Name` benennt das Gerät. Die IDs finden Sie mit der Navitia-Suche `places`.
4. Speichern Sie und nutzen Sie **Navitia-Verbindung testen**. Das Aktualisierungsintervall beträgt mindestens eine Minute.

## Verwendung

Jede Haltestelle wird zu einem Gerät, das der Gladys-Scan findet, mit: Minuten bis zur nächsten und zur folgenden Abfahrt, einer Textzusammenfassung der nächsten Abfahrten (Linie, Richtung) und den aktiven Störungen. Nutzen Sie sie in Dashboards und Szenen.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/issues).
