# Rundai.Team

Team-App des Bodenmaiser Hof (ersetzt Connecteam). Installierbare Web-App (PWA) mit React und Supabase.

**Für die Betreuung ohne Technikkenntnisse:** siehe [docs/ANLEITUNG.md](docs/ANLEITUNG.md).

## Stand

- Anmeldung per SMS-Code (Supabase Phone Auth, keine Selbstregistrierung)
- Ersatzweise Anmeldung mit Handynummer und festem Code (8 Ziffern, nur als bcrypt-Prüfwert gespeichert, Sperre nach Fehlversuchen)
- Mitarbeitende, Abteilungen (mehrfach möglich), Rollen (`employee`, `manager`, `owner`), Sperren
- Import der Mitarbeiterliste aus Connecteam (Vorschau und Übernahme)
- Web Push mit selbst einstellbaren Ruhezeiten (Zeitzone Europe/Berlin)
- Oberfläche in Deutsch, Englisch, Tschechisch, Ungarisch, Albanisch und Arabisch (RTL), Gestaltung nach CI
- Chat (Abteilungen automatisch, Gruppen, Einzelchats, Ankündigungen, Fotos, Dateien, Sprachnachrichten, Lesebestätigung, Echtzeit)
- Aufgaben im Stil von Microsoft To Do (Mein Tag, Listen, Schritte, Wiederholung, Zuweisung, Foto-Nachweis)
- Schulungen (Lektionen mit PDF/Bild/Video, Quiz serverseitig ausgewertet, Zuweisung, Fristen, Fortschritt)
- Wissensdatenbank (Ordner je Abteilung oder für alle; PDF, Word, Excel, PowerPoint, Bilder, Videos direkt in der App lesbar, Volltextsuche)
- Suche nach Mitarbeitenden und in Chats, Aufgaben, Schulungen und Wissensdatenbank (`search_*`-Funktionen in der Datenbank, prüfen die Zugriffsrechte selbst)
- Übersetzung von Inhalten über DeepL, von selbst und per Knopf (Secret `DEEPL_API_KEY`, Zwischenspeicher in `translation_cache`)

## Aufbau

```
src/                     App (React, Vite, vite-plugin-pwa)
  sw.ts                  Service Worker: Offline-Start, Push-Anzeige
  i18n/                  Texte je Sprache, alle gegen de.ts typgeprüft. Sprachliste: supabase/functions/_shared/languages.ts
  pages/                 Login, Einrichtung, Profil, Verwaltung
  lib/docs/              Dokumente lesen (pdf.js, mammoth, eigener Excel-Leser), erst beim Öffnen geladen
scripts/copy-pdfjs.mjs   legt die Zusatzdateien von pdf.js nach public/pdfjs (automatisch vor dev/build)
supabase/
  migrations/            Datenbank mit Zugriffsregeln (RLS)
  functions/
    admin-employees/     Mitarbeitende anlegen, ändern, sperren (Manager/Inhaber)
    login-code/          Anmeldung mit festem Code, ohne vorherige Anmeldung erreichbar
    import-connecteam/   Import aus Connecteam (Inhaber)
    send-push/           Push senden (Test, Ankündigung), beachtet Ruhezeiten
    notify/              Benachrichtigung zu neuer Nachricht, Aufgabe, Schulung
    translate/           Übersetzung mit DeepL und Zwischenspeicher
    _shared/             gemeinsamer Code (Telefonnummern, Ruhezeiten) – auch von der App genutzt
docs/ANLEITUNG.md        Anleitung für die Betreuung
```

## Entwickeln

```bash
npm install
cp .env.example .env     # Werte eintragen
npm run dev
npm test                 # Tests für Telefonnummern und Ruhezeiten
npm run build
```

## Einrichten auf Supabase

Automatisch über GitHub Actions (`.github/workflows/supabase.yml`): Geheimnisse `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF` im Repository anlegen, dann läuft bei jeder Änderung unter `supabase/` die Migration und das Deployment der Funktionen. Beim ersten Lauf werden die Push-Schlüssel (VAPID) erzeugt und als Supabase-Secrets gesetzt; die App holt den öffentlichen Schlüssel über `send-push` (`config: true`).

Von Hand:

```bash
npx supabase link --project-ref <ref>
npx supabase db push
npx web-push generate-vapid-keys            # einmalig
npx supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:...
npx supabase secrets set CONNECTEAM_API_KEY=...          # nur für den Import
npx supabase functions deploy
```

Im Dashboard: Phone-Provider (SMS-Dienst) aktivieren und „Allow new users to sign up“ ausschalten.
Die erste Inhaberin wird mit dem Service-Schlüssel über `admin-employees` (`action: create`, `role: owner`) angelegt.

Optionales Secret `CONNECTEAM_DEPARTMENT_FIELD`: Name des Connecteam-Auswahlfelds für Abteilungen, falls es nicht „Abteilung“ oder „Department“ heißt.
