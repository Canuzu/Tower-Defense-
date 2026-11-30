# Star Bandits ⭐🦝

Ein farbenfrohes Tower-Defense-Spiel für iPhone, iPad, Android und den Browser. Es ist inspiriert von Bloons TD 6, hat aber eine **komplett eigene Welt**: Grummelige, lebendige Sterne sind vom Himmel ins Waschbärtal gefallen und marschieren auf das Schatzlager der Waschbären zu. Eine Bande tüftelnder Waschbären (die „Bandits“) baut aus Schrott Gadgets – Schleudern, Mülltonnen-Mörser, Tesla-Rucksäcke, Drohnen – und zerschmettert die Sterne zu Sternenstaub. Jeder Stern zerbricht dabei in kleinere Sterne (das Schichtsystem).

Die Soundeffekte sind kleine Samples aus den freien CC0-Paketen von Kenney (kenney.nl), die Musik wird live generiert (siehe `public/audio/LICENSES.md` und `src/audio/SOUNDS.md`). Alle Grafiken (Türme, Helden, Sterne, Bosse, Karten, Icons, Logo, App-Icon) sind gemalte Sprites im glänzenden 3D-Cartoon-Look, erstellt mit KI-Bildgenerierung (Higgsfield, GPT Image) nach einer festen Stil-Vorlage. Rollen, Namen und Look sind in `art/ART_BIBLE.md` beschrieben. Fehlt einmal ein Sprite, zeichnet der Renderer automatisch die alte Code-Grafik als Ersatz.

## Was schon drin ist

| Bereich | Inhalt |
|---|---|
| **Türme** | 9 Waschbär-Banditen (Schleuderer, Boomer, Frosti, Späher, Mystiker, Funki, Buzz, Sammler, Sensei) mit je 3 Upgrade-Pfaden × 5 Stufen (135 Upgrades), Crosspath-Regel wie in BTD6 (max. 2 Pfade, nur einer über Stufe 2) |
| **Helden** | Kosmo, der Weltraumbandit & Rocco, der Schrottplatz-Boss, Level 1–20, je 2 aktive Fähigkeiten |
| **Gegner** | 17 Sterntypen vom Roten Zwerg bis zum Polarlicht und Smaragd, mit Schichtsystem, Immunitäten (Explosion, Frost, Magie, Spitzes), Camo, Regrow, Fortified und 5 Bossen (Komet, Mondkoloss, Ringtitan, Schattenkomet, Sternenkaiser), dazu der seltene ✨ **Glücksstern** (Bonusgeld, wenn man ihn erwischt) |
| **Runden** | 100 handgebaute Runden + endloser Freeplay-Modus mit steigender Boss-Stärke |
| **Karten** | 6 Karten (Anfänger bis Experte): Waschbärwiese, Kristallmine, Frostsee, Schrottschmiede, Zuckergasse und Zwillingsflüsse mit 2 Pfaden |
| **Modi** | Easy, Medium, Hard, Champion (1 Leben) und Sandbox |
| **Innovation** | ⚡ **Bonds**: 12 Turm-Paare verstärken sich gegenseitig, wenn sie nah beieinander stehen (mit Vorschau beim Platzieren). 🔥 **RASEREI-Leiste** (englisch „FRENZY“): Zerschmetterte Sterne laden den Balken, dann gibt es 10 s lang +50 % Angriffstempo. **Combo-Zähler** mit Bonusgeld. |
| **Lebendige Karten** | Jede 5. Runde löst jede Karte ihr eigenes Ereignis aus (angekündigt, dann einige Sekunden aktiv): Sommerregen (Matsch bremst), Kristallresonanz (Banditen im Schein schneller), Eisbruch (Sterne frieren kurz ein), Lava-Ausbruch (Schaden auf dem Weg), Zuckerrausch (Sterne rasen, Herausforderung), Flutwelle (spült Sterne zurück). Daten in `src/game/mapEvents.ts`. |
| **Fähigkeiten** | 17 aktive Fähigkeiten (Schrottnado, Kernschmelze, Absoluter Nullpunkt, Supersturm, Drohnenangriff, Supernova …) |
| **Wirtschaft** | Schätze zum Antippen (der Sammler buddelt sie aus), Bank mit Zinsen, Flohmarkt, Rabatt-Auren |
| **Meta** | Spieler-Level & XP, Freischaltungen, Medaillen pro Karte/Schwierigkeit, 🧠 **Banditen-Weisheit** (20 dauerhafte Perks), 🏅 **23 Erfolge**, 📅 **tägliche Herausforderung**, 📖 Sternenatlas, Autosave, „Runde wiederholen“ |
| **Sprachen** | Deutsch & Englisch (automatisch nach Gerätesprache, umschaltbar) |
| **Mobile** | Touch-Drag & Drop, Haptik (nativ über Capacitor), Querformat-Sperre, Safe-Areas (Notch), adaptive Grafikqualität |

## Lokal starten

```bash
npm install
npm run dev          # öffnet http://localhost:5173
```

- `?dev=1` (oder `#dev`) an die URL hängen: alle Karten, Türme und Helden sind sofort freigeschaltet (zum Testen).
- `node scripts/single.mjs star-bandits.html` baut das Spiel als **eine HTML-Datei**; die Sprites lädt sie aus `dist-single/sprites/` (zum Teilen den Ordner mitgeben).
- `npm test` startet die Simulations-Tests.
- `npm run e2e` klickt das Spiel in einem echten Browser durch (Desktop, Handy-Touch, deutsches Menü, Speichern und Fortsetzen) und prüft dabei 29 Punkte. Startet seinen eigenen Server; Chromium über `PW_CHROMIUM=…`, sonst `/opt/pw-browsers/chromium`.
- `BALANCE=1 npx vitest run tests/balance.test.ts` lässt einen Bot alle Karten durchspielen (Balance-Check).

Steuerung am Desktop: **Leertaste** = Start/Tempo, **Q W E R T Y U I O** = Türme, **H** = Held, **, . /** = Upgrade-Pfad 1/2/3, **Tab** = Zielmodus, **Entf** = Verkaufen, **F** = Frenzy, **Esc** = Pause.

## In den App Store bringen (iOS)

Das Projekt ist mit [Capacitor](https://capacitorjs.com) bereits als native iOS- und Android-App eingerichtet (`ios/` und `android/`).

Du brauchst:
1. einen **Mac mit Xcode** (aktuelle Version aus dem Mac App Store),
2. ein **Apple-Developer-Konto** (99 €/Jahr) unter https://developer.apple.com.

Dann:

```bash
npm install
npm run cap:sync     # baut das Spiel und kopiert es ins iOS-/Android-Projekt
npx cap open ios     # öffnet Xcode
```

In Xcode:
1. Projekt **App** → Tab **Signing & Capabilities** → dein Team auswählen. Die Bundle-ID (`com.gloopguardians.game`) bei Bedarf auf deine eigene ändern, auch in `capacitor.config.ts`.
2. Oben ein iPhone (oder einen Simulator) wählen → ▶ zum Testen.
3. **Product → Archive** → **Distribute App** → App Store Connect hochladen.
4. In [App Store Connect](https://appstoreconnect.apple.com) die App anlegen: Screenshots, Beschreibung, Altersfreigabe, Datenschutz-Angaben (das Spiel sammelt keine Daten). Danach TestFlight-Test und „Zur Prüfung einreichen“.

Android: `npx cap open android` öffnet Android Studio → **Build → Generate Signed Bundle** → im Google Play Console hochladen (einmalig 25 $).

Für den App Store brauchst du außerdem eine **Datenschutzerklärung** (eine URL). Das Spiel sammelt keine Daten; Fortschritt wird nur lokal auf dem Gerät gespeichert (zusätzlich im nativen Speicher, damit iOS ihn nicht löscht).

App-Icon und Splashscreen liegen in `resources/` und in den nativen Projekten. `python3 -I scripts/art/native_icons.py` erzeugt sie aus dem gemalten App-Icon und dem Logo neu.

### Grafik-Pipeline

| Schritt | Werkzeug |
|---|---|
| Rohbilder (1024 px, transparenter Hintergrund) | `art/raw/<id>.webp`; Higgsfield-Job-IDs in `art/jobs.json`, Prompts in `art/specs/*.json` und `scripts/art/specs_*.py` |
| Sprite-Bögen (3×3) zerschneiden | `python3 -I scripts/art/cut.py <bogen> 3 3 id1,id2,…` |
| Qualitätsprüfung | `python3 -I scripts/art/check.py <ids>` (abgeschnitten? Dunst?) |
| Spielfertige Sprites | `python3 scripts/process_art.py` → `public/sprites/*.webp` + `src/assets/sprites.json` (Ankerpunkt auf dem Podest, Größe) |
| Karten | `scripts/art/guide.py` zeichnet einen Layout-Plan aus den echten Wegdaten, die KI malt ihn aus, `scripts/art/overlay.py` prüft, ob der gemalte Weg auf dem echten liegt |
| Erweiterte Karten (Tablets) | `scripts/art/compose_mapext.py` setzt gemaltes Gelände über und unter die Karte → `art/raw/mx_<karte>.webp`; `process_art.py` macht daraus `public/sprites/mx_*.webp` (nur bei Bedarf geladen) |

### Sound

- **Effekte:** 42 Sounds (71 Varianten) in `public/audio/`, jeweils als AAC (`.m4a`, für iOS, Safari, Chrome) und Ogg Vorbis (`.ogg`, Ersatz), etwa 0,6–0,7 MB pro Format. Gebaut aus den CC0-Paketen von **Kenney** ([kenney.nl](https://www.kenney.nl)): Impact Sounds, Interface Sounds, Casino Audio, RPG Audio, Sci-fi Sounds und Music Jingles. CC0 heißt gemeinfrei, auch kommerziell nutzbar; eine Nennung ist freiwillig, aber nett (z. B. „Sounds: Kenney (kenney.nl), CC0“ in den Credits). Details in `public/audio/LICENSES.md`.
- **Laden:** erst nach dem ersten Tippen und im Hintergrund, der Start wartet nicht darauf. Bis ein Sample da ist (oder wenn die Dateien fehlen, etwa beim Ein-Datei-Build direkt von der Festplatte) spielt ein WebAudio-Synthesizer einen Ersatz.
- **Musik:** keine Dateien, sie wird live erzeugt (`src/audio/music.ts`): ein ruhiges Menü-Thema und ein Kampf-Track aus drei Ebenen, die mit dem Spielgeschehen ein- und ausblenden.
- **Was wann spielt** und die Mischregeln (Abstände, Stimmen-Limits, Ducking): `src/audio/SOUNDS.md`; die Lautstärken stehen in `src/audio/bank.ts`.
- **Bank neu bauen** (z. B. nach Änderungen an den Rezepten in `scripts/build_sound_bank.py`): die sechs Pakete von kenney.nl laden und jedes nach `<ordner>/kenney_<name>/` entpacken (`kenney_impact-sounds`, `kenney_interface-sounds`, `kenney_casino-audio`, `kenney_rpg-audio`, `kenney_sci-fi-sounds`, `kenney_music-jingles`). Dann (braucht `numpy` und `ffmpeg`, dauert etwa 30 s):

```bash
python3 -I scripts/build_sound_bank.py <ordner> public/audio src/audio/sampleFiles.ts
npx vitest run tests/audio.test.ts   # prüft Dateien, beide Formate und das Größenbudget
```


## Projektstruktur

```
src/
  game/      Simulation (unabhängig von der Grafik, testbar): Game, Türme, Sterne (gloops.ts), Runden, Karten, Synergien, Helden
  render/    Canvas-Renderer, Sprite-Zuordnung (art.ts), Partikel/Effekte, Ersatz-Grafik im Code
  assets/    Sprite-Index und Lader
  audio/     Sound-Engine (Samples + Synthesizer als Ersatz) und generative Musik (WebAudio)
  ui/        Menüs, HUD, Shop, Upgrade-Panel, Tutorial
  save/      Fortschritt & Spielstände (localStorage)
tests/       Vitest: Simulation & Balance-Bot
scripts/     Screenshot-, QA-, Performance- und Icon-Skripte (Playwright)
```

## Rechtliches

„Star Bandits“ ist ein Arbeitstitel. Vor dem Release kurz prüfen, ob Name und Marke frei sind. Das Spiel verwendet keine Namen, Figuren oder Grafiken aus Bloons TD 6. Die Spielmechanik eines Tower-Defense-Spiels ist nicht geschützt, Namen und Grafiken dagegen schon. Die Schrift „Baloo 2“ steht unter der SIL Open Font License und darf in Apps verwendet werden. Die Soundeffekte stammen aus Kenneys Sound-Paketen unter CC0 (gemeinfrei, auch kommerziell nutzbar, Nennung freiwillig); Details in `public/audio/LICENSES.md`.
