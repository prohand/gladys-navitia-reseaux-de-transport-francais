# Navitia (französische Verkehrsnetze)

Verfolgen Sie die nächsten Abfahrten und Störungen der meisten französischen Stadt- und Regionalnetze über die [Navitia](https://www.navitia.io)-API.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Navitia (transports français)** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Erstellen Sie ein kostenloses Konto auf [navitia.io](https://www.navitia.io/register) und kopieren Sie Ihren **API-Schlüssel**.
2. Wählen Sie die **Abdeckung** Ihres Netzes (`sncf`, `fr-idf` für Île-de-France, `fr-se`...).
3. Listen Sie die zu verfolgenden **Haltestellen** auf, getrennt durch Kommas oder Zeilenumbrüche (z. B. `stop_area:SNCF:87271007|Gare de Lyon`). Das optionale `|Name` benennt das Gerät. Die IDs finden Sie mit der Navitia-Suche `places`.
4. Speichern Sie und nutzen Sie **Navitia-Verbindung testen**. Das Aktualisierungsintervall beträgt mindestens eine Minute.

## Verwendung

Jede Haltestelle wird zu einem Gerät, das der Gladys-Scan findet, mit: Minuten bis zur nächsten und zur folgenden Abfahrt, einer Textzusammenfassung der nächsten Abfahrten (Linie, Richtung) und den aktiven Störungen. Nutzen Sie sie in Dashboards und Szenen, zusammen mit den Auslösern, Aktionen und dem Widget unten.

## Szenen und Dashboards

### Szenenauslöser

Jeder lässt sich auf eine Haltestelle beschränken (Feld **Haltestelle**). Leer gelassen, startet jede Haltestelle die Szene.

- **Abfahrten aktualisiert**: nach jedem Lesen einer Haltestelle (im Aktualisierungsintervall). Variablen: Name der Haltestelle, nächste Linie, nächste Richtung, Minuten bis zur nächsten und zur folgenden Abfahrt, Zusammenfassung der nächsten Abfahrten, Anzahl der Störungen.
- **Neue Störung**: eine Störung erscheint bei den nächsten Abfahrten einer Haltestelle. Optionaler Filter nach **Auswirkung** (kein Verkehr, eingeschränkter Verkehr, erhebliche Verspätungen, Umleitung...). Variablen: Name der Haltestelle, Meldung, Auswirkung, betroffene Linien, Anzahl aktiver Störungen.
- **Störung beendet**: eine Störung betrifft die Haltestelle nicht mehr. Gleiche Variablen.
- **Haltestelle nicht erreichbar**: Navitia ist für eine Haltestelle nicht mehr lesbar (Schlüssel abgelehnt, Dienst nicht verfügbar...). Einmal pro Ausfall, erneut nach einer Wiederherstellung. Variablen: Name der Haltestelle, Fehler.

Die beim Start der Integration bereits laufenden Störungen dienen als Ausgangsstand: Sie lösen **Neue Störung** nicht aus.

### Szenenaktionen

- **Nächste Abfahrten abrufen**: liest eine Haltestelle sofort (optionale **Linie**, wie angezeigt, z. B. `B`) und aktualisiert ihr Gerät. Die folgenden Aktionen erhalten den Namen der Haltestelle, die Linie, die Richtung, die Minuten bis zur nächsten und zur folgenden Abfahrt (leer, wenn es keine gibt), die Zusammenfassung der Abfahrten, die Störungen und ihre Anzahl. Zum Beispiel: „Der nächste RER {{line}} fährt in {{minutes}} Minuten“.
- **Alle Haltestellen aktualisieren**: liest sofort alle konfigurierten Haltestellen. Ausgaben: gelesene Haltestellen, fehlgeschlagene Haltestellen, Anzahl der Störungen.

Diese Aktionen lösen keinen Auslöser der Integration aus, damit eine Szene nicht in einer Schleife läuft.

### Dashboard-Widget

Das Widget **Nächste Abfahrten** zeigt für die gewählte Haltestelle: die Minuten bis zu den nächsten zwei Abfahrten, die Liste der nächsten Abfahrten (Linie, Richtung, Minuten), die aktiven Störungen und eine Schaltfläche **Aktualisieren**. Einstellungen: Haltestelle, optionale Linie, Anzahl der angezeigten Abfahrten (1 bis 8).

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-navitia-reseaux-de-transport-francais/issues).
