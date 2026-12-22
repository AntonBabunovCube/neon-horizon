# Neon Horizon

Ein Backdrop-Theme für die Claude-Desktop-App (Code-Tab): das weite Panorama einer Neon-Stadt bei Nacht hinter dem Chat. Acht Schichten von Türmen stehen hintereinander im Dunst, darüber ragen weit hinten einige blasse Riesentürme auf, mit Reklameflächen und Schildern in erfundenen Glyphen, in Cyan, Magenta, Violett und Gelb. Links überragt ein Turm die anderen, mit einer Station der Monorail; rechts stehen eine Schrägseilbrücke, ein orange leuchtender Gitterturm nach dem Vorbild des Tokio Towers und ein Turm, der eine Lichtsäule in den Himmel schickt. Davor liegt dunkles Wasser, in dem sich die Stadt spiegelt. Die Stadt läuft hinter dem Text weiter, dort niedriger und abgedunkelt; der Himmel bleibt dunkel. Standardmäßig in jeder Session an.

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
- `/neon colors strong` färbt die App kräftig passend zum Bild (Standard), `/neon colors soft` zurückhaltend, `/neon colors off` lässt ihr die eigenen Farben und behält das Bild.
- `/neon status` sagt, was gilt.

## Was sich bewegt

Ein Shader spielt über dem Standbild. Hinter der Textspalte ist alles gedämpft und die Stadt zusätzlich abgedunkelt.

- Wetter und Licht: feiner Regen, ziehender Dunst, feine Scanlines, Fenster und Bildschirme, die langsam atmen.
- Reklame: Auf einigen Bildschirmen läuft das Motiv langsam nach oben oder zur Seite durch, andere wechseln alle neun Sekunden ihr Bild.
- Suchscheinwerfer: drei dünne Lichtkegel schwenken langsam von den Spitzen hoher Türme.
- Blinklichter: Lampen auf Masten, Landedecks, Kränen, den hohen Türmen und der Brücke blinken, jede in ihrem Takt.
- Gitterturm: Zwei Aufzüge fahren abwechselnd auf und ab, und um das Hauptdeck läuft eine Leuchtschrift.
- Dampf: steigt von einigen Dächern auf.
- Wasser: Es zeigt die ganze Stadt kopfüber. Langsame Wellen laufen auf den unteren Rand zu und ziehen die Lichter zu Streifen.
- Züge: etwa jede halbe Minute fährt ein Zug mit beleuchteten Fenstern über die Monorail-Trasse, abwechselnd in beide Richtungen. Er bremst in die Station am hohen Turm, hält ein paar Sekunden und fährt wieder an; über der Mitte ist er weiter weg, also kleiner und blasser.
- Autos: auf der linken Straße, über die Brücke und weiter die Hochstraße hinauf fahren Autos als kleine Lichtpaare, vorn hell, hinten pink. Auf der Hochstraße verschwinden sie hinter den nahen Türmen.
- Fluglichter: zwanzig kleine Lichter ziehen auf mehreren Höhen zwischen den Türmen durch.
- Luftstraßen: Weit hinten ziehen auf vier Bahnen lange Reihen winziger Lichter, helle in die eine und rote in die andere Richtung, und verschwinden hinter den Türmen.
- Zeiger: Wo sich der Zeiger bewegt, zieht er eine gelbe Neonlinie hinter sich her: eine glatte Kurve mit hellem Kern am Kopf, die nach hinten dünner wird und in knapp zwei Sekunden ausblendet. Schnelle Striche leuchten kräftiger, ein ruhender Zeiger zeichnet nichts. Dazu kommt ein kaum sichtbarer Cyan-Schein um den Zeiger. Ein Klick tut nichts.
- Glitch: alle 30 bis 60 Sekunden bricht ein Schild für etwa eine Drittelsekunde in Rot und Pink auf.
- Gelb-Puls: sagt Claude „merged", leuchtet die Skyline etwa drei Sekunden gelb auf.
- Kein Ton.

## Farben der App

Zum Bild gehört eine Palette für die App selbst, in zwei Stärken. Sie gilt für die ganze App, also für die Seitenleiste und jeden Tab rechts, und nur für ein dunkles Fenster.

- Kräftig (`/neon colors strong`, der Standard): Flächen im Blauschwarz des Milchglases, Trennlinien und Rahmen cyan getönt, Aktives und Hervorgehobenes gelb, Magenta als seltener Akzent. Rot und Grün behalten ihre Bedeutung.
- Zurückhaltend (`/neon colors soft`): so ruhig wie das eigene dunkle Aussehen der App, nur blauschwarz statt neutralgrau, mit Cyan als Akzent.
- `/neon colors off` nimmt die Palette zurück, ohne das Bild zu ändern.

Die Palette wird von `hooks/make-colors.js` aus wenigen Farben berechnet; das Designsystem der App legt dabei die Helligkeit fest, deshalb sind gelbe Schaltflächen eher senfgelb als neongelb. Die Datei stammt unverändert aus der Plugin-Anleitung von Claude Code; nach einem Update von Claude Code sollte sie neu kopiert werden.

## Für welches Fenster

Das Bild wird auf die Fensterbreite eingepasst und am unteren Rand gehalten. Ein breites, flaches Fenster zeigt deshalb nur die unteren zwei Drittel, und mit Seitenleiste und rechtem Panel nur zwei Streifen neben der Textspalte. Darauf ist der Aufbau ausgelegt: Die Stadt füllt etwa zwei Drittel dessen, was ein solches Fenster zeigt, und die Blickpunkte stehen in diesen Streifen – links der hohe Turm mit der Station, rechts Brücke, Gitterturm, Lichtsäule und ein Hologramm. Sind die Panels zu, läuft die Stadt an beiden Seiten weiter. In einem höheren Fenster ist darüber einfach mehr Himmel.

Wie weit die Stadt weg ist, steht in `VIEW` in `tools/generate.mjs` und noch einmal oben in `hooks/scene.ts` (`WIDE`, `TALL`, `LEFT`, `RIGHT`).

## Was es braucht

Eine Claude-Desktop-App und ein Claude Code, die Backdrops und Shader zeichnen, und ein dunkles Fenster: das Theme ist nur für dunkel gemacht und stellt die Session darauf.

Wo kein Shader spielt (reduzierte Bewegung im System, keine GPU-Beschleunigung, ältere App), zeigt sich das Standbild allein. Es ist ein fertiges Bild; Alles, was sich bewegt, gibt es dann nicht; Trasse, Station, Brücke und Straßen sind im Standbild zu sehen.

## Bekannte Grenzen

- In einer neuen Session und nach `/clear` erscheint das Theme erst nach der ersten Nachricht.
- Eine Session hat nur ein Theme. Ist ein anderes Backdrop-Plugin aktiv, gewinnt, wer zuletzt setzt; `/neon off` nimmt weg, was gerade steht.
- Sessions, die woanders laufen (SSH, WSL), teilen die Einstellung nicht.

## Was es nicht tut

Es liest von Claudes Antworten nur, ob das Wort „merged" vorkommt, und behält nichts davon. Es speichert vier Dinge: ob das Theme überall aus ist, die eigene Wahl einer Session unter deren Id (für die 200 Sessions, die zuletzt gewählt haben), ob der automatische Gelb-Puls aus ist und welche App-Farben gewählt sind. Um Sessions zu unterscheiden, liest es eine Umgebungsvariable, die Id der Desktop-App für die Session. Die Position des Zeigers bekommt das Plugin nie; die App gibt sie direkt dem Shader. Es sendet nichts irgendwohin.

## Ändern

- `node tools/generate.mjs` zeichnet das Standbild neu (`hooks/still.ts`) und schreibt die Tabellen der Türme und Schilder in `hooks/scene.ts`. Farben, Dichte und Höhen stehen oben in der Datei, ebenso `DIM`: wie viel dunkler das ganze Bild liegt (derzeit 0.2, also ein Fünftel dunkler; 0 = wie gezeichnet).
- `hooks/scene.ts` ist der Shader, `hooks/register.tsx` setzt das Theme und kennt den Befehl.
- Jede `id` im SVG braucht einen Bindestrich (`n-sky`), sonst entfernt die App sie stillschweigend. Das SVG darf höchstens 131.072 Zeichen lang sein (derzeit gut 130.000), sonst zeigt die App gar kein Bild; das Skript und ein Test achten darauf.
- Der schmale dunkelgrüne Streifen am unteren Bildrand sagt dem Shader, wie herum er das Bild bekommt. Der Shader malt Wasser darüber.
- Der Pfad des Shaders steht als Zeichenkette direkt im `Shader`-Element; nur so findet Claude Code die Datei.
- Prüfen: `claude plugin validate .` (nennt auch die Kosten des Shaders), `claude plugin test .`, `tsc -p .`.
- Nach einer Änderung: `/reload-plugins`.

## Lizenz

Apache License 2.0, siehe `LICENSE`. Aufgebaut auf dem Beispiel-Plugin `theme-examples` von Anthropic, siehe `NOTICE`.
