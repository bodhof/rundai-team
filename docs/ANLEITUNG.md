# Rundai.Team – Anleitung in einfachen Worten

Diese Anleitung erklärt, wie die App aufgebaut ist, was du einmalig einrichten musst und wie du sie im Alltag betreust. Du musst nichts programmieren.

## Was die App in Stufe 1 kann

- **Anmelden per SMS-Code.** Mitarbeitende geben ihre Handynummer ein und bekommen einen 6-stelligen Code. Danach bleiben sie angemeldet. Nur Nummern, die in der Verwaltung eingetragen sind, können sich anmelden.
- **Einrichtung beim ersten Start.** Die App fragt nach der Sprache (Deutsch, Englisch, Arabisch), erklärt passend zum Handy, wie man sie auf den Home-Bildschirm legt, und fragt nach der Erlaubnis für Benachrichtigungen.
- **Profil.** Jede Person sieht ihre Daten, wählt die Sprache, schaltet Benachrichtigungen ein oder aus und stellt eigene Ruhezeiten ein (zum Beispiel 21:00 bis 07:00 Uhr). In der Ruhezeit bleibt das Handy still.
- **Verwaltung** (nur Manager und Inhaber):
  - Mitarbeitende anlegen, ändern, sperren und wieder entsperren. Gesperrte Personen können sich sofort nicht mehr anmelden, ihre Daten bleiben erhalten.
  - Abteilungen anlegen, umbenennen, löschen. Eine Person kann mehreren Abteilungen angehören.
  - Rollen vergeben: Mitarbeiter/in, Manager/in, Inhaber/in. Nur Inhaber/innen können andere zu Inhaber/innen machen.
  - **Import aus Connecteam** (nur Inhaber/innen): zuerst eine Vorschau, dann ein Knopf zum Übernehmen.
- **Chat, Aufgaben und Schulungen** sind schon im Menü zu sehen und zeigen „Kommt bald“. Sie folgen in den nächsten Stufen.

## Die Bausteine

| Baustein | Wofür | Wer hat den Zugang |
|---|---|---|
| GitHub (Repository `bodhof/rundai-team`) | Hier liegt der Programmcode | du |
| Supabase (Rechenzentrum Frankfurt) | Datenbank, Anmeldung, Server-Funktionen | du |
| SMS-Dienst | verschickt die Anmeldecodes | du |
| Webhosting für die App | stellt die App unter einer Adresse bereit, z. B. team.bodenmaiser-hof.de | du |
| DeepL | Übersetzung von Chat, Aufgaben und Schulungen (ab Stufe 2) | du |

Die Konten legst du an, wenn sie gebraucht werden. Claude sagt dir jeweils Bescheid und führt dich durch die Schritte.

## Einmalige Einrichtung

Diese Schritte erledigen wir gemeinsam. Du legst die Konten an, Claude übernimmt die technische Einrichtung.

1. **Supabase-Projekt anlegen.** Auf supabase.com ein Konto erstellen, ein neues Projekt anlegen und als Region **Central EU (Frankfurt)** wählen. Das Datenbank-Passwort sicher aufbewahren (z. B. im Passwort-Manager).
2. **Supabase mit GitHub verbinden.** Passwörter und geheime Schlüssel gehören nie in einen Chat. Du hinterlegst sie stattdessen als „Geheimnisse“ in GitHub. Von dort richtet GitHub die Datenbank und die Server-Funktionen automatisch ein, und auch spätere Änderungen landen so von selbst bei Supabase.
   - In Supabase oben rechts auf dein Profilbild → **Account preferences** → **Access Tokens** → **Generate new token**. Name: `GitHub rundai-team`. Den Token kopieren (er wird nur einmal angezeigt).
   - In GitHub das Repository `bodhof/rundai-team` öffnen → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. Dort drei Geheimnisse anlegen:
     - `SUPABASE_ACCESS_TOKEN`: der eben kopierte Token
     - `SUPABASE_DB_PASSWORD`: das Datenbank-Passwort vom Anlegen des Projekts
     - `SUPABASE_PROJECT_REF`: die Projekt-Kennung, das sind die 20 Buchstaben in der Adresse deines Supabase-Projekts (`supabase.com/dashboard/project/DIESE-BUCHSTABEN`)
   - Danach in GitHub auf **Actions** → **Supabase aktualisieren** → **Run workflow**. Nach etwa zwei Minuten erscheint ein grüner Haken. Ein rotes Kreuz bedeutet, dass etwas fehlt; dann sag Claude Bescheid.
3. **SMS-Dienst verbinden.** Supabase unterstützt Twilio, MessageBird, Vonage und Textlocal. Die Zugangsdaten trägst du in Supabase unter Authentication → Sign In / Providers → Phone ein.
4. **Neue Anmeldungen abschalten.** In Supabase unter Authentication → Sign In / Providers den Schalter „Allow new users to sign up“ ausschalten. So kommen nur Personen herein, die in der Verwaltung angelegt wurden.
5. **Webhosting.** Die App wird als fertige Website auf einen Hoster geladen. Claude schlägt dir dafür einen passenden Anbieter vor.
6. **Erste Person anlegen.** Claude legt dich als Inhaber/in an. Danach erledigst du alles Weitere in der App unter „Verwaltung“.
7. **Connecteam-Import.** In Connecteam unter Settings → API Keys einen Schlüssel erstellen und als Geheimnis `CONNECTEAM_API_KEY` in Supabase hinterlegen (Edge Functions → Secrets). Dann in der App unter Verwaltung → Import die Vorschau laden, prüfen und importieren. Nach dem Umstieg den Schlüssel in Connecteam wieder löschen.

## Im Alltag

- **Neue Person:** Verwaltung → Mitarbeitende → „Person hinzufügen“. Vorname und Handynummer reichen. Die Person öffnet dann den Link zur App und meldet sich mit ihrer Nummer an.
- **Person verlässt das Haus oder verliert das Handy:** Person antippen → „Zugang sperren“. Das wirkt sofort.
- **Neue Nummer:** Person antippen, Nummer ändern, speichern. Die Anmeldung läuft dann über die neue Nummer.
- **Abteilungen ändern:** Verwaltung → Abteilungen.
- **Jemand bekommt keine Benachrichtigungen:** Im Profil der Person prüfen lassen, ob „Benachrichtigungen erhalten“ an ist, ob gerade Ruhezeit ist und ob die Testnachricht ankommt. Auf dem iPhone funktionieren Benachrichtigungen nur, wenn die App auf dem Home-Bildschirm liegt (ab iOS 16.4).

## Hinweise für iPhone und Android

- **iPhone:** Link in **Safari** öffnen → Teilen-Symbol → „Zum Home-Bildschirm“ → App über das neue Symbol öffnen → Benachrichtigungen erlauben.
- **Android:** Link in Chrome oder Samsung Internet öffnen → „App installieren“ antippen → Benachrichtigungen erlauben.

## Datenschutz

- Alle Daten liegen bei Supabase in Frankfurt.
- Die App fragt keinen Standort und keine Kontakte ab.
- Kolleginnen und Kollegen sehen untereinander nur Namen und Abteilungen, keine Handynummern oder E-Mail-Adressen. Diese sehen nur Manager und Inhaber.
- Mit Supabase und dem SMS-Dienst schließt ihr je einen Auftragsverarbeitungsvertrag ab.
