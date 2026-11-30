# Game Center, Google Play Games und Cloud-Speicherstand

Star Bandits meldet Erfolge und Bestenlisten an **Game Center** (iOS) und **Google Play Games** (Android)
und legt den Spielstand in der Cloud ab (**iCloud** auf iOS, **Play-Games-Speicherstand** auf Android).
So bleibt der Fortschritt bei einem neuen Handy erhalten.

Solange nichts eingerichtet ist, passiert einfach nichts: Das Spiel läuft ganz normal, im Browser sowieso.

## Wie es gebaut ist

| Teil | Datei |
|---|---|
| JavaScript-Schnittstelle, IDs, Bestenlisten | `src/platform/gameServices.ts` |
| Zusammenführen von zwei Spielständen | `src/save/cloud.ts` (Tests: `tests/cloud.test.ts`) |
| iOS-Plugin (GameKit + iCloud Key-Value-Store) | `ios/App/App/StarBanditsGamesPlugin.swift`, registriert in `MainViewController.swift` |
| iOS-Berechtigungen | `ios/App/App/App.entitlements` |
| Android-Plugin (Play Games v2 + Snapshots) | `android/app/src/main/java/com/gloopguardians/game/StarBanditsGamesPlugin.java`, registriert in `MainActivity.java` |
| Android-Projekt-ID | `android/app/src/main/res/values/strings.xml` → `game_services_project_id` |

Beim Start meldet sich das Spiel an, holt den Cloud-Stand, führt ihn mit dem Stand auf dem Gerät zusammen
und lädt das Ergebnis wieder hoch. Danach wird jede Änderung nach 15 Sekunden hochgeladen, und sofort,
wenn die App in den Hintergrund geht.

**Zusammenführen statt Überschreiben:** Von zwei Ständen bleibt immer das Beste: höchste XP und Rekorde,
alle Medaillen, Erfolge, Kampagnen-Sterne, Geschichten und Looks. Was man ausgeben kann (Splitter,
Banditen-Outfits) kommt vom zuletzt gespeicherten Stand. Die Einstellungen (Lautstärke, Sprache)
bleiben auf jedem Gerät, wie sie sind.

## iOS: Game Center einrichten

1. **Xcode:** Target *App* → *Signing & Capabilities* → **+ Capability** → *Game Center* und *iCloud*
   (bei iCloud den Haken bei **Key-value storage** setzen). Die Datei `App.entitlements` ist schon
   eingetragen; Xcode übernimmt sie.
2. **App Store Connect:** App → *Funktionen* → *Game Center* einschalten.
3. Die Erfolge und Bestenlisten unten anlegen, mit **genau diesen IDs**.
4. Zum Testen auf dem iPhone unter *Einstellungen → Game Center* anmelden. Im Spiel unter
   *Einstellungen* erscheinen dann die Knöpfe *Erfolge* und *Bestenlisten*.

## Android: Google Play Games einrichten

1. **Play Console:** App → *Play Games Services* → *Einrichtung und Verwaltung* → *Konfiguration*.
   Ein Spieleprojekt anlegen und Android-Zugangsdaten (mit dem SHA-1 des Signaturschlüssels) hinzufügen.
2. Die **Projekt-ID** (eine lange Zahl) in `android/app/src/main/res/values/strings.xml` bei
   `game_services_project_id` eintragen. Leer bedeutet: Play Games bleibt aus.
3. Unter *Konfiguration* **Gespeicherte Spiele** einschalten, sonst gibt es keinen Cloud-Stand.
4. Die Erfolge und Bestenlisten unten anlegen. Google vergibt eigene IDs (z. B. `CgkI…`).
   Diese in `src/platform/gameServices.ts` bei `ANDROID_IDS` eintragen, z. B.
   `achievements: { firstwin: 'CgkIxxxxEAIQAQ' }`. Was dort fehlt, wird einfach nicht gemeldet.
5. Testkonten unter *Tester* eintragen, solange die Spieldienste nicht veröffentlicht sind.

Die Abhängigkeit `com.google.android.gms:play-services-games-v2:20.1.2` steht in
`android/app/build.gradle`. Schlägt Android Studio eine neuere Version vor, kann sie angehoben werden.

## Erfolge (29)

| Unsere ID | Game-Center-ID | Name | Beschreibung |
|---|---|---|---|
| `firstwin` | `starbandits.ach.firstwin` | Erster Sieg | Gewinne ein Spiel auf irgendeiner Karte. |
| `pop1k` | `starbandits.ach.pop1k` | Sternenstaub-Neuling | Zerschmettere 1.000 Sterne. |
| `pop25k` | `starbandits.ach.pop25k` | Sternenstaub-Profi | Zerschmettere 25.000 Sterne. |
| `pop500k` | `starbandits.ach.pop500k` | Sternenstaub-Legende | Zerschmettere 500.000 Sterne. |
| `boss1` | `starbandits.ach.boss1` | Himmelsstürmer | Besiege einen Boss. |
| `boss100` | `starbandits.ach.boss100` | Bossjäger | Besiege 100 Bosse. |
| `gold1` | `starbandits.ach.gold1` | Glücksgriff | Zerschmettere einen Glücksstern. |
| `gold15` | `starbandits.ach.gold15` | Schatzjäger | Zerschmettere 15 Glückssterne. |
| `tier5` | `starbandits.ach.tier5` | Legendär | Kaufe ein Stufe-5-Upgrade. |
| `tier5x5` | `starbandits.ach.tier5x5` | Ruhmeshalle | Kaufe Stufe-5-Upgrades für 5 verschiedene Banditen. |
| `bond3` | `starbandits.ach.bond3` | Beste Freunde | Habe 3 Bonds gleichzeitig aktiv. |
| `bond8` | `starbandits.ach.bond8` | Kraftnetzwerk | Habe 8 Bonds gleichzeitig aktiv. |
| `hard` | `starbandits.ach.hard` | Hardcore | Gewinne ein Spiel auf Schwer. |
| `champ` | `starbandits.ach.champ` | Champion | Gewinne ein Spiel im Champion-Modus. |
| `explorer` | `starbandits.ach.explorer` | Entdecker | Gewinne auf jeder Karte. |
| `combo500` | `starbandits.ach.combo500` | Combo-Meister | Erreiche eine 500x Combo. |
| `frenzy10` | `starbandits.ach.frenzy10` | Rasend | Entfessle 10-mal die Raserei. |
| `hero20` | `starbandits.ach.hero20` | Lebende Legende | Bring einen Helden auf Level 20. |
| `round120` | `starbandits.ach.round120` | Endlos | Erreiche Runde 120 im Endlosmodus. |
| `flawless` | `starbandits.ach.flawless` | Makellos | Gewinne ein Spiel, ohne ein einziges Leben zu verlieren. |
| `tycoon` | `starbandits.ach.tycoon` | Tycoon | Besitze 50.000 Münzen auf einmal (nicht im Sandkasten). |
| `daily1` | `starbandits.ach.daily1` | Tagespflicht | Schaffe eine tägliche Herausforderung. |
| `daily7` | `starbandits.ach.daily7` | Hingabe | Schaffe 7 tägliche Herausforderungen. |
| `chapter1` | `starbandits.ach.chapter1` | Hüter des Tals | Schließe das erste Kapitel der Kampagne ab. |
| `campaign` | `starbandits.ach.campaign` | Kaiserstürzer | Besiege den Sternenkaiser am Ende der Kampagne. |
| `stars72` | `starbandits.ach.stars72` | Sternenhimmel | Sammle alle 72 Sterne der Kampagne. |
| `bossrush` | `starbandits.ach.bossrush` | Bossbrecher | Überstehe den Boss-Ansturm. |
| `challenges` | `starbandits.ach.challenges` | Rätselmeister | Schaffe alle sechs Herausforderungen. |
| `event1` | `starbandits.ach.event1` | Event-Star | Verdiene einen exklusiven Look in einem Wochen-Event. |

Punkte in Game Center: Vorschlag 10 für leichte, 25 für mittlere, 50 für schwere Erfolge (höchstens 1.000 insgesamt).

## Bestenlisten (4)

| Unsere ID | Game-Center-ID | Name | Wert |
|---|---|---|---|
| `campaign_stars` | `starbandits.lb.campaign_stars` | Kampagnen-Sterne | Sterne, 0 bis 72 |
| `boss_rush` | `starbandits.lb.boss_rush` | Boss-Ansturm | beste Welle |
| `best_round` | `starbandits.lb.best_round` | Höchste Runde | Runde |
| `stars_shattered` | `starbandits.lb.stars_shattered` | Sterne zerschmettert | Anzahl insgesamt |

Alle Bestenlisten: Typ *klassisch*, Format *Ganzzahl*, höher ist besser, der beste Wert zählt.

## Noch nicht auf Geräten getestet

Der native Code (Swift und Java) konnte in der Cloud-Umgebung nicht gebaut werden (kein Xcode, kein
Android SDK). Er folgt den offiziellen Schnittstellen von GameKit und Play Games v2, muss aber beim ersten
Build in Xcode und Android Studio geprüft werden.
