# JobKompass Deutschland

Ein deutschsprachiges, mobilfreundliches Grundgerüst für ein unabhängiges Stellenportal.

## Enthalten
- Responsive Startseite mit Suchfeldern und leerem Veröffentlichungsbereich
- Deutsche Seitentitel und Beschreibung, Open-Graph-Metadaten
- Schema.org-WebSite-Daten
- `robots.txt` und `sitemap.xml`
- Sicherheits-Header
- Firebase Hosting-Konfiguration in `firebase.json`

## Noch nicht eingerichtet
Diese Version enthält noch **keine** produktive Anzeigenverwaltung, Admin-Anmeldung, Bewerbungsdatenbank oder persistenten, individuellen Besucherzähler. Die Stellenliste bleibt deshalb leer, bis eine sichere Datenbank und ein geschützter Verwaltungszugang eingerichtet sind. Es werden keine Beispielstellen oder Besucherzahlen erfunden.

## Hosting
Vorgesehen ist Firebase Hosting unter `https://jobkompass-deutschland.web.app/`. Das Firebase-Projekt ist im kostenlosen Spark-Tarif. Die Hosting-Konfiguration ist vorbereitet; die erste Bereitstellung und die sichere GitHub-Automatisierung benötigen noch eine einmalige Firebase-Autorisierung.
