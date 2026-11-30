# Spielplan-Webseite

Macht aus einer Spielplan-PDF eine Webseite: Mannschaft wählen, Spiele und Pfeif-Termine sehen,
mit **„+ Kalender“** einzelne Termine oder mit **„Alle Termine in den Kalender“** die ganze Saison
in den Standard-Kalender des Handys übernehmen. Das Kalender-Abo aktualisiert sich von selbst,
sobald ein neuer Spielplan hochgeladen wird.

Die Webseite läuft kostenlos über **GitHub Pages**. Programmieren muss man dafür nichts.

---

## Einmalig einrichten (ca. 10 Minuten)

1. **GitHub-Konto anlegen** auf <https://github.com> (falls noch keins vorhanden).
2. **Neues Repository anlegen:** oben rechts **+** → **New repository**.
   - Name zum Beispiel `spielplan` (der Name taucht später in der Adresse auf).
   - **Public** auswählen (für kostenloses GitHub Pages nötig).
   - Haken bei „Add a README“ **nicht** setzen → **Create repository**.
3. **Dateien hochladen:** Auf der leeren Repository-Seite auf **„uploading an existing file“** klicken
   und den **gesamten Inhalt dieses Ordners** hineinziehen (die Ordner `.github`, `app`, `scripts`,
   `spielplan` und die Dateien `package.json`, `package-lock.json`, `vereinsfarben.json`, `.gitignore`, `README.md`).
   Unten auf **Commit changes** klicken.
   > Der Ordner `.github` ist wichtig, er enthält den automatischen Ablauf. Falls er beim Ziehen fehlt:
   > **Add file → Create new file**, als Namen `.github/workflows/webseite.yml` eintippen und den Inhalt
   > der gleichnamigen Datei hineinkopieren.
4. **GitHub Pages einschalten:** im Repository **Settings → Pages** → bei **Source** „**GitHub Actions**“ wählen.
5. **Warten, bis die Webseite gebaut ist:** Reiter **Actions** öffnen. Nach 1–2 Minuten ist „Webseite bauen“ grün.
   Falls dort noch nichts läuft: „Webseite bauen“ anklicken → **Run workflow**.
6. Die Adresse steht unter **Settings → Pages**, z. B. `https://DEINNAME.github.io/spielplan/`.

**Link für die WhatsApp-Gruppe:** Adresse + `#` + Mannschaft, z. B.
`https://DEINNAME.github.io/spielplan/#sv-wachtberg-iii`
(öffnet direkt die richtige Mannschaft). Mit `#abo-sv-wachtberg-iii` öffnet sich gleich das Kalender-Abo.

---

## Neuer Spielplan

1. Im Repository den Ordner **`spielplan`** öffnen.
2. Die alte PDF löschen (Datei anklicken → **…** → **Delete file** → Commit).
3. **Add file → Upload files** → neue PDF hochladen → **Commit changes**.

Nach 1–2 Minuten sind Webseite, Kalenderdateien und alle Kalender-Abos aktualisiert.
Abonnierte Kalender holen sich die Änderung je nach App innerhalb einiger Stunden.

## Vereinsfarben

In der Datei **`vereinsfarben.json`** (anklicken → Stift-Symbol zum Bearbeiten), zum Beispiel:

```json
{
  "SV Wachtberg III": { "hauptfarbe": "#c8102e", "zweitfarbe": "#1a1a1a" }
}
```

Hauptfarbe = Kopfzeile und Spiele, Zweitfarbe = Pfeif-Termine. Der Name muss genau wie im Spielplan stehen.
Jede Person kann die Farben auf der Webseite außerdem für sich selbst ändern.

---

## Was wo funktioniert

| | Einzelner Termin | Alle Termine |
|---|---|---|
| **Webseite** | „+ Kalender“ öffnet den Standard-Kalender | Abo (iPhone/Mac direkt, Android über Google Kalender) oder einmaliger Import |
| **PDF** (aus der Webseite exportiert) | „+ Kalender“-Link zur Kalenderdatei | Knopf „Alle Termine in den Kalender (Abo)“ öffnet die Webseite |
| **Bild** | – | Adresse der Webseite steht unten im Bild |

Hinweis Android: Ob sich eine Kalenderdatei direkt öffnet, hängt von der Kalender-App ab
(Samsung Kalender ja, Google Kalender nicht immer). Das Abo über „Google / Android“ funktioniert mit
jedem Google-Konto und erscheint dann in jeder Kalender-App, die mit diesem Konto synchronisiert.

## Für Technik-Interessierte

- `app/lib.js`: liest die PDF-Tabelle und baut die Kalenderdateien (Browser und Node).
- `app/template.html`: die App.
- `scripts/build.js`: baut `_site/` (Webseite, `data.json`, `kalender/<mannschaft>.ics` als Abo,
  `kalender/<mannschaft>/<termin>.ics` für einzelne Termine).
- Lokal bauen: `npm ci` und dann `node scripts/build.js`.
