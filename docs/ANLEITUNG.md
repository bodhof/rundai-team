# Rundai.Team – Anleitung in einfachen Worten

Diese Anleitung erklärt, wie die App aufgebaut ist, was du einmalig einrichten musst und wie du sie im Alltag betreust. Du musst nichts programmieren.

## Was die App kann

- **Anmelden per SMS-Code.** Mitarbeitende geben ihre Handynummer ein und bekommen einen 6-stelligen Code. Danach bleiben sie angemeldet. Nur Nummern, die in der Verwaltung eingetragen sind, können sich anmelden.
- **Anmelden mit festem Code, wenn keine SMS kommt.** Jede Person kann zusätzlich einen festen Code mit 8 Ziffern bekommen. Auf der Anmeldeseite „Keine SMS? Mit festem Code anmelden“ antippen, Handynummer und Code eingeben, fertig.
- **Einrichtung beim ersten Start.** Sprache wählen (Deutsch, Englisch, Tschechisch, Ungarisch, Albanisch, Arabisch), App auf den Home-Bildschirm legen, Benachrichtigungen erlauben.
- **Wischen auf dem Handy.** Seitlich wischen wechselt zwischen den Bereichen der unteren Leiste (Start, Chat, Aufgaben, Schulungen, Wissen). In einem geöffneten Chat, Kurs oder Dokument und während man einen Text schreibt, ist das Wischen aus, damit nichts versehentlich verloren geht.
- **Startseite mit Neuigkeiten.**
  - Ganz oben der Schalter für Benachrichtigungen: Jede Person sieht sofort, ob sie an oder aus sind, und kann sie mit einem Tipp umschalten.
  - Geburtstage und Dienstjubiläen, ab drei Tage vorher bis zum Tag selbst. Über „Gratulieren“ hinterlassen alle einen Glückwunsch, den das ganze Team lesen kann, oder sie tippen einfach auf ein Emoji. Die gefeierte Person bekommt dazu eine Benachrichtigung. Geschriebene Glückwünsche löschen können Manager und wer sie geschrieben hat, ein Emoji nimmt man durch nochmaliges Antippen zurück. Nach dem Tag verschwindet der Eintrag, nur die gefeierte Person sieht ihre Glückwünsche noch eine Woche lang. Am Geburtstag bekommen alle morgens einen Hinweis.
  - Manager veröffentlichen Beiträge mit Text und Foto, für alle oder eine Abteilung, auf Wunsch oben angeheftet.
  - Umfragen mit mehreren Antworten, auf Wunsch anonym oder mit Enddatum.
  - Alle können Beiträge mit einem Herz markieren und kommentieren.
- **Team-Adressbuch.** Alle Kolleginnen und Kollegen mit Funktion und Abteilung, Anruf- und Chat-Knopf. Wer seine Nummer oder seinen Geburtstag nicht zeigen möchte, schaltet das im Profil aus.
- **Chat.**
  - Jede Abteilung hat automatisch ihren Gruppenchat. Wer einer Abteilung zugeordnet wird, ist sofort drin.
  - Der Kanal „Ankündigungen“ erreicht alle. Dort schreiben nur Manager.
  - Einzelchats mit jeder Kollegin und jedem Kollegen („Neuer Chat“).
  - Fotos, PDF-Dateien und Sprachnachrichten (Mikrofon-Knopf).
  - Antippen einer eigenen Nachricht zeigt, wer sie gelesen hat. Manager sehen das bei allen Nachrichten.
  - Jeder Chat lässt sich einzeln stummschalten (Chat-Namen oben antippen).
- **Aufgaben wie in Microsoft To Do.**
  - „Mein Tag“, „Wichtig“, „Geplant“ und „Mir zugewiesen“ als feste Ansichten.
  - Eigene Listen für jede Person, dazu geteilte Listen, die Manager für eine Abteilung oder ausgewählte Personen anlegen.
  - Jede Aufgabe kann Schritte, eine Fälligkeit, eine Notiz, Bilder und Dateien sowie eine Wiederholung haben (täglich, werktags, alle X Wochen oder alle X Monate). Beim Abhaken einer wiederkehrenden Aufgabe entsteht automatisch die nächste.
  - Manager können Aufgaben zuweisen und ein Foto als Nachweis verlangen. Die Person wird per Benachrichtigung informiert.
- **Schulungen.**
  - Manager legen unter Verwaltung → Schulungen Kurse an: Lektionen mit Text und je einer Datei (PDF, Bild oder Video) oder einem Videolink.
  - Am Ende ein Quiz mit Auswahlfragen. Die richtigen Antworten sieht nur die Verwaltung.
  - Unter „Zuweisung“ legst du fest, wer die Schulung machen muss (alle, Abteilungen oder einzelne Personen), wie viele Tage Zeit jede Person hat und ob die Schulung regelmäßig wiederholt werden muss, z. B. jährlich.
  - Neue Mitarbeitende bekommen Pflichtschulungen automatisch, sobald sie in der Abteilung sind.
  - Die App erinnert selbst: 7 Tage und 1 Tag vor der Frist, am Tag selbst und danach alle 3 Tage. Montags bekommen Manager eine Übersicht, wie viele überfällig sind. Das läuft jeden Morgen gegen 8 Uhr über GitHub (Actions → „Tägliche Erinnerungen“).
  - Unter „Fortschritt“ steht, wer offen, überfällig oder fertig ist, bis wann die Schulung gültig ist und wann zuletzt erinnert wurde.
- **Wissensdatenbank („Wissen“).**
  - Alle lesen Dokumente direkt in der App, ohne Download: PDF, Word (.docx), Excel (.xlsx, .csv), PowerPoint (.pptx), Bilder, Videos und Textdateien bis 50 MB.
  - Die Suche findet Wörter auch im Inhalt der Dokumente. Ausnahme: eingescannte Seiten, dort steht nur ein Bild.
  - Manager legen unter Verwaltung → Wissen Ordner an und bestimmen je Ordner, ob alle oder nur bestimmte Abteilungen ihn sehen.
  - Beim Import kannst du viele Dateien auf einmal auswählen. Sie sind sofort sichtbar, es wird niemand benachrichtigt.
  - „Neue Version hochladen“ ersetzt die Datei, der Platz in der App bleibt gleich.
  - Alte Formate (.doc, .xls, .ppt) bitte vorher in Office als .docx, .xlsx, .pptx oder PDF speichern. Word-Dokumente erscheinen als gut lesbarer Fließtext. Soll das Layout genau erhalten bleiben, importiere ein PDF.
- **Suche.** Die Lupe oben (am Computer „Suche“ im Seitenmenü) durchsucht Mitarbeitende, Chats, Aufgaben, Schulungen und Wissen auf einmal. In jedem Bereich gibt es zusätzlich ein eigenes Suchfeld.
  - Mitarbeitende findet man über Name, Funktion oder Abteilung, mit Anruf- und Chat-Knopf direkt am Treffer. Wer seine Nummer oder „Zuletzt online“ im Profil verbirgt, bei dem bleibt beides auch hier verborgen (Manager sehen beides, wie im Adressbuch).
  - Gefunden werden außerdem Chat-Namen und Nachrichten, Titel, Notizen und Schritte von Aufgaben (auch erledigte), Titel und Texte von Schulungen und ihren Lektionen sowie der Inhalt der Dokumente. Ein Tipp auf den Treffer öffnet genau diese Stelle, im Chat also die Nachricht.
  - Jede Person findet nur, was sie auch sonst sehen darf. Auch Manager finden keine Nachrichten aus Chats, in denen sie nicht Mitglied sind.
  - Groß- und Kleinschreibung sowie Akzente spielen keine Rolle: „kuche“ findet „Küche“, „strasse“ findet „Straße“.
  - Übersetzte Texte findet man auch in der eigenen Sprache, sobald sie in der App schon einmal übersetzt angezeigt wurden. Bei Dokumenten gilt das nur für Titel und Beschreibung.
  - Nicht durchsucht werden Sprachnachrichten, Fotos und der Inhalt von Dateien in Chats, Aufgaben und Schulungen.
- **Übersetzung.** Chatnachrichten, Beiträge, Kommentare, Umfragen, Aufgaben und Schulungen aus einer anderen Sprache erscheinen in der Sprache, die die lesende Person eingestellt hat.
  - Ein Tipp auf „Übersetzt · Original“ zeigt den Originaltext.
  - Wurde ein Text nicht von selbst übersetzt, steht daneben der Knopf „Übersetzen“. Schreibt jemand im Chat in einer anderen Sprache als der, die er in der App eingestellt hat, tippe die Nachricht an, dann erscheint der Knopf ebenfalls.
  - Dokumente unter „Wissen“ haben den Knopf „Dokument übersetzen“. Er zeigt den Text in der eigenen Sprache, ohne Bilder und Layout. Lange Dokumente werden stückweise übersetzt. Eingescannte Seiten, Bilder und Videos lassen sich nicht übersetzen, ebenso wenig PDF-Dateien in Schulungen.
  - Benachrichtigungen auf dem Handy zeigen den Originaltext.
  - Albanisch gibt es bei DeepL nur als Beta-Version, die Qualität kann schwanken.
  - Das funktioniert, sobald der DeepL-Schlüssel hinterlegt ist (siehe unten).
- **Verwaltung** (Manager und Inhaber), am Computer mit Seitenmenü:
  - Mitarbeitende anlegen, ändern, sperren und entsperren, mit Funktion, Geburtstag und Eintrittsdatum.
  - Abteilungen pflegen, Chat-Gruppen und Ankündigungskanäle anlegen.
  - Schulungen erstellen, zuweisen und auswerten.
  - Import aus Connecteam (nur Inhaber/innen).
- **Profil.** Sprache, Benachrichtigungen und eigene Ruhezeiten, in denen das Handy still bleibt.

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

## Übersetzung einschalten (DeepL)

1. Auf deepl.com ein Konto für die **DeepL API** anlegen. Die kostenlose Variante „API Free“ reicht für den Anfang (500.000 Zeichen im Monat).
2. Im DeepL-Konto unter **API-Schlüssel** den Schlüssel kopieren.
3. In Supabase: **Edge Functions → Secrets → Add new secret**. Name: `DEEPL_API_KEY`, Wert: der kopierte Schlüssel. Speichern.

Ab dann wird automatisch übersetzt. Jede Übersetzung wird gespeichert, deshalb fallen für denselben Text keine weiteren Kosten an.

## Im Alltag

- **Neue Person:** Verwaltung → Mitarbeitende → „Person hinzufügen“. Vorname und Handynummer reichen. Die Person öffnet dann den Link zur App und meldet sich mit ihrer Nummer an.
- **Feste Codes vergeben:** Verwaltung → Mitarbeitende. „Codes vergeben“ erzeugt Codes für alle, die noch keinen haben (nur Inhaber/innen). Einzelne Codes vergibst du bei der Person selbst.
  - Die App denkt sich die Codes aus und zeigt sie nur ein einziges Mal. Gespeichert wird nur eine verschlüsselte Prüfsumme, nachschauen kann sie danach niemand. Also gleich notieren oder als Datei speichern und jeder Person nur ihren eigenen Code geben.
  - Es wird niemand benachrichtigt. Wessen Zugang noch nicht freigeschaltet oder gesperrt ist, kommt auch mit Code nicht hinein.
  - Code vergessen oder in falschen Händen: „Neuen Code vergeben“. Der alte gilt sofort nicht mehr. Geräte, die schon angemeldet sind, bleiben angemeldet; wenn das nicht sein soll, den Zugang sperren.
  - Nach 5 falschen Eingaben ist die Anmeldung mit Code für diese Nummer 15 Minuten gesperrt, bei weiteren Fehlern immer länger, bis zu 24 Stunden. Ein neuer Code hebt die Sperre auf. Die Anmeldung per SMS geht weiterhin.
  - Wer einen Code kennt, kann sich als diese Person anmelden. Manager vergeben deshalb nur Codes für Mitarbeitende und für sich selbst, Codes für Manager und Inhaber vergibt nur der Inhaber.
- **Person verlässt das Haus oder verliert das Handy:** Person antippen → „Zugang sperren“. Das wirkt sofort.
- **Neue Nummer:** Person antippen, Nummer ändern, speichern. Die Anmeldung läuft dann über die neue Nummer.
- **Benachrichtigungen nur im Dienst:** Im Profil „Nur wenn ich im Dienst bin“ wählen und bei Arbeitsbeginn auf der Startseite „Im Dienst“ einschalten. Wer das Einschalten vergisst, bekommt nichts aufs Handy. Mit „Testnachricht senden“ im Profil lässt sich die Einstellung prüfen.
- **Abteilungen ändern:** Verwaltung → Abteilungen.
- **Jemand bekommt keine Benachrichtigungen:** Im Profil der Person prüfen lassen, ob „Benachrichtigungen erhalten“ an ist, ob „Nur wenn ich im Dienst bin“ gewählt ist, ob gerade Ruhezeit ist und ob die Testnachricht ankommt. Auf dem iPhone funktionieren Benachrichtigungen nur, wenn die App auf dem Home-Bildschirm liegt (ab iOS 16.4).

## Hinweise für iPhone und Android

- **iPhone:** Link in **Safari** öffnen → Teilen-Symbol → „Zum Home-Bildschirm“ → App über das neue Symbol öffnen → Benachrichtigungen erlauben.
- **Android:** Link in Chrome oder Samsung Internet öffnen → „App installieren“ antippen → Benachrichtigungen erlauben.

## Datenschutz

- Alle Daten liegen bei Supabase in Frankfurt.
- Die App fragt keinen Standort und keine Kontakte ab.
- Im Team-Adressbuch sehen Kolleginnen und Kollegen Name, Abteilung und Funktion, außerdem Handynummer, E-Mail-Adresse und „Zuletzt online“. Nummer und E-Mail sowie „Zuletzt online“ kann jede Person im Profil ausblenden; Manager und Inhaber sehen sie immer.
- „Zuletzt online“ heißt nur, dass die App geöffnet war. Gespeichert wird allein der letzte Zeitpunkt, kein Verlauf. Es ist keine Arbeitszeiterfassung.
- „Im Dienst“ schaltet jede Person selbst auf der Startseite ein und aus. Alle im Team sehen es. Nach 12 Stunden endet es von selbst. Auch hier wird kein Verlauf gespeichert.
- Mit Supabase und dem SMS-Dienst schließt ihr je einen Auftragsverarbeitungsvertrag ab.
