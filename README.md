# JobKompass Deutschland

Ein deutschsprachiges, mobilfreundliches Grundgerüst für ein unabhängiges Stellenportal.

## Enthalten
- Responsive Startseite mit Suchfeldern und leerem Veröffentlichungsbereich
- Deutsche Seitentitel und Beschreibung, Open-Graph-Metadaten
- Schema.org-WebSite-Daten
- `robots.txt` und `sitemap.xml`
- Sicherheits-Header für statische Seiten

## Noch nicht eingerichtet
Diese Version enthält noch **keine** produktive Anzeigenverwaltung, Admin-Anmeldung, Bewerbungsdatenbank oder persistenten, individuellen Besucherzähler. Die Stellenliste bleibt deshalb leer, bis eine sichere Datenbank und ein geschützter Verwaltungszugang eingerichtet sind. Es werden keine Beispielstellen oder Besucherzahlen erfunden.

## Lokal testen
Die Dateien können als statische Website ausgeliefert werden. Netlify ist in `netlify.toml` auf das Repository-Wurzelverzeichnis als Veröffentlichungsordner eingestellt.

## Hosting
Vorgesehen ist das Netlify-Projekt `jobkompass-deutschland`. Das Repository muss dafür noch mit dem Netlify-Projekt verbunden und veröffentlicht werden.
