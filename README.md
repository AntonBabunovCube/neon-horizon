# Neon Horizon

Ein Backdrop-Theme für die Claude-Desktop-App (Code-Tab): eine ferne Neon-Skyline bei Nacht hinter dem Chat. Türme, Reklameflächen und Schilder mit erfundenen Glyphen in Cyan, Magenta, Violett und Gelb stehen an beiden Seiten: links höher und dichter mit einem Turm, der alle überragt, rechts niedriger hinter einer Schrägseilbrücke und mit einem Turm, der eine Lichtsäule in den Himmel schickt. Davor schwingt eine Monorail-Trasse durchs Bild, mit einer Station am hohen Turm; von der Brücke führt eine Hochstraße nach links hinauf. Mitte und Himmel bleiben dunkel, damit der Text ruhig lesbar ist. Standardmäßig in jeder Session an.

Die Farbstimmung ist von Cyberpunk-Stadtbildern inspiriert. Alles im Bild ist eigene Zeichnung aus `tools/generate.mjs`: keine Screenshots, Logos, Schriften oder Namen aus einem Spiel, Film oder von einer Firma.

## Installieren

Am Prompt einer Terminal-Session von Claude Code:

```
/plugin install neon-horizon --marketplace AntonBabunovCube/neon-horizon
```

Aus einer Shell:

```bash
claude plugin install neon-horizon --marketplace AntonBabunovCube/neon-horizon
```

Claude Code fragt, ob der Marketplace hinzugefügt werden soll (`y`), dann nach dem Geltungsbereich; `user` gilt für alle Projekte. In der Desktop-App, wo `/plugin` nicht läuft: auf + neben dem Eingabefeld klicken, dann Plugins, Marketplace `AntonBabunovCube/neon-horizon` hinzufügen, dann das Plugin.

Aus einem lokalen Klon geht es auch, das Plugin wird dann direkt aus dem Ordner gelesen:

```bash
claude plugin marketplace add /pfad/zu/neon-horizon
```

```bash
claude plugin install neon-horizon@neon-horizon --scope user
```

## Benutzen

- `/neon` schaltet das Theme überall ein (Standard).
- `/neon off` schaltet es überall aus. Andere offene Sessions folgen bei ihrer nächsten Nachricht.
- `/neon off session` schaltet es nur in dieser Session aus, `/neon on session` nur hier ein.
- `/neon pulse` löst den Gelb-Puls von Hand aus.
- `/neon pulse off` schaltet den automatischen Gelb-Puls ab, `/neon pulse on` wieder ein.
- `/neon status` sagt, was gilt.

## Was sich bewegt

Ein Shader spielt über dem Standbild: feiner Regen, kleine Lichter, die zwischen den Türmen fliegen, Fenster und Bildschirme, die langsam atmen, ziehender Dunst und feine Scanlines. Hinter der Textspalte ist alles gedämpft.

- Zug: alle 40 bis 90 Sekunden fährt ein Zug mit beleuchteten Fenstern über die Monorail-Trasse von einer Seite zur anderen. Er bremst in die Station am hohen Turm, hält dort ein paar Sekunden und fährt wieder an; über der Mitte ist er weiter weg, also kleiner und blasser.
- Autos: auf der linken Straße, über die Brücke und weiter die Hochstraße hinauf fahren Autos als kleine Lichtpaare, vorn hell, hinten pink. Auf der Hochstraße verschwinden sie hinter den nahen Türmen.
- Zeiger: Wo sich der Zeiger bewegt, zieht er eine gelbe Neonlinie hinter sich her: eine glatte Kurve mit hellem Kern am Kopf, die nach hinten dünner wird und in knapp zwei Sekunden ausblendet. Schnelle Striche leuchten kräftiger, ein ruhender Zeiger zeichnet nichts. Dazu kommt ein kaum sichtbarer Cyan-Schein um den Zeiger. Ein Klick tut nichts.
- Glitch: alle 30 bis 60 Sekunden bricht ein Schild für etwa eine Drittelsekunde in Rot und Pink auf.
- Gelb-Puls: sagt Claude „merged", leuchtet die Skyline etwa drei Sekunden gelb auf.
- Kein Ton.

## Für welches Fenster

Das Bild wird auf die Fensterbreite eingepasst und am unteren Rand gehalten. Ein breites, flaches Fenster zeigt deshalb nur die unteren zwei Drittel, und mit Seitenleiste und rechtem Panel nur zwei Streifen neben der Textspalte. Darauf ist der Aufbau ausgelegt: Nichts ragt höher als etwa 640 von 1000 Einheiten, und die Blickpunkte stehen in diesen Streifen – links der hohe Turm mit der Station, rechts Brücke, Lichtsäule und ein Hologramm. In einem höheren Fenster ist darüber einfach mehr Himmel.

## Was es braucht

Eine Claude-Desktop-App und ein Claude Code, die Backdrops und Shader zeichnen, und ein dunkles Fenster: das Theme ist nur für dunkel gemacht und stellt die Session darauf.

Wo kein Shader spielt (reduzierte Bewegung im System, keine GPU-Beschleunigung, ältere App), zeigt sich das Standbild allein. Es ist ein fertiges Bild; Regen, Fluglichter, Zug, Autos, Zeigerspur, Glitch und Gelb-Puls gibt es dann nicht; Trasse und Straßen sind im Standbild zu sehen.

## Bekannte Grenzen

- In einer neuen Session und nach `/clear` erscheint das Theme erst nach der ersten Nachricht.
- Eine Session hat nur ein Theme. Ist ein anderes Backdrop-Plugin aktiv, gewinnt, wer zuletzt setzt; `/neon off` nimmt weg, was gerade steht.
- Sessions, die woanders laufen (SSH, WSL), teilen die Einstellung nicht.

## Was es nicht tut

Es liest von Claudes Antworten nur, ob das Wort „merged" vorkommt, und behält nichts davon. Es speichert drei Dinge: ob das Theme überall aus ist, die eigene Wahl einer Session unter deren Id (für die 200 Sessions, die zuletzt gewählt haben), und ob der automatische Gelb-Puls aus ist. Um Sessions zu unterscheiden, liest es eine Umgebungsvariable, die Id der Desktop-App für die Session. Die Position des Zeigers bekommt das Plugin nie; die App gibt sie direkt dem Shader. Es sendet nichts irgendwohin.

## Ändern

- `node tools/generate.mjs` zeichnet das Standbild neu (`hooks/still.ts`) und schreibt die Tabellen der Türme und Schilder in `hooks/scene.ts`. Farben, Dichte und Höhen stehen oben in der Datei, ebenso `DIM`: wie viel dunkler das ganze Bild liegt (derzeit 0.2, also ein Fünftel dunkler; 0 = wie gezeichnet).
- `hooks/scene.ts` ist der Shader, `hooks/register.tsx` setzt das Theme und kennt den Befehl.
- Jede `id` im SVG braucht einen Bindestrich (`n-sky`), sonst entfernt die App sie stillschweigend. Das SVG muss deutlich unter 131.072 Zeichen bleiben.
- Der Pfad des Shaders steht als Zeichenkette direkt im `Shader`-Element; nur so findet Claude Code die Datei.
- Prüfen: `claude plugin validate .` (nennt auch die Kosten des Shaders), `claude plugin test .`, `tsc -p .`.
- Nach einer Änderung: `/reload-plugins`.

## Lizenz

Apache License 2.0, siehe `LICENSE`. Aufgebaut auf dem Beispiel-Plugin `theme-examples` von Anthropic, siehe `NOTICE`.
