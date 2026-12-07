# JobKompass Deutschland

Ein deutschsprachiges, mobilfreundliches Stellenportal für die Suche nach Jobs in ganz Deutschland.

## Bereits im Repository enthalten

- Responsive Startseite mit Stichwort- und Ortssuche
- Anzeige veröffentlichter Stellenangebote aus Firebase Firestore
- Bewerbungslink je Stellenangebot
- Besucherzähler je Stellenangebot
- Geschützter Adminbereich unter `/admin.html`
- Stellenangebote erstellen, bearbeiten, als Entwurf speichern, veröffentlichen und löschen
- Anzeige der Besucherzahlen in der Stellenverwaltung
- Google- und Bing-Verifizierungs-Metadaten
- Sitemap, Robots-Datei und strukturierte WebSite-Daten
- Firestore-Sicherheitsregeln: öffentliche Leserechte nur für veröffentlichte Stellen; Verwaltungszugriff nur für das bestätigte Administratorkonto

## Administratorzugang

Freigeschaltete Administrator-Adresse: **lina.soung38@gmail.com**

Der Zugang wird im Adminbereich eingerichtet. Dazu muss in Firebase Authentication die Anmeldung mit E-Mail/Passwort aktiviert sein. Bei der ersten Registrierung wird eine Bestätigungs-E-Mail versendet. Nach Bestätigung kann sich das Administratorkonto anmelden.

Das Passwort wird nicht im Repository gespeichert und darf nicht öffentlich weitergegeben werden.

## Firebase-Einrichtung und Veröffentlichung

Das Projekt verwendet die Firebase-Konfiguration des Projekts `jobkompass-deutschland`.

Für den produktiven Betrieb müssen in Firebase eingerichtet sein:
1. Firebase Authentication mit aktivierter E-Mail/Passwort-Anmeldung.
2. Eine Cloud-Firestore-Datenbank.
3. Die Sicherheitsregeln aus `firestore.rules`.

Die GitHub-Actions-Automatisierung veröffentlicht Hosting und Firestore-Regeln bei Änderungen am Branch `main`. Dafür muss in den GitHub-Repository-Secrets der gültige Firebase-Service-Account-Schlüssel unter dem Namen `FIREBASE_SERVICE_ACCOUNT_JOBKOMPASS_DEUTSCHLAND` hinterlegt sein.

**Wichtig:** Solange diese Firebase-Autorisierung fehlt oder ungültig ist, kann der automatische Firebase-Deploy nicht erfolgreich abgeschlossen werden. Ein Commit in GitHub bedeutet noch nicht, dass die Änderung auf der öffentlichen Website live ist.

Vorgesehene Website-Adresse: https://jobkompass-deutschland.web.app/
