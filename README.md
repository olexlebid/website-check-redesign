# Website-Check, Redesign

Neugestaltung der Seite [Website-Check](https://olexlebid.github.io/olexlebid-stage/website-check/) von Oleksandr Lebid.

**Live:** https://olexlebid.github.io/website-check-redesign/

Idee: Die Seite sieht aus wie eine korrigierte Arbeit. Inhalt links, Korrekturrand rechts, Anmerkungen in grüner Handschrift. Im ersten Bildschirm prüft sie sich selbst, live im Browser des Besuchers.

## Aufbau

- `index.html`: Inhalt, Meta-Daten, strukturierte Daten
- `assets/style.css`: Farben, Schrift und Abstände als Variablen am Anfang der Datei
- `assets/main.js`: Stiftstriche, Selbsttest, Zielauswahl, Formular
- `assets/fonts/`: Rethink Sans und Playwrite DE VA, beide unter SIL Open Font License

Kein Build, keine Abhängigkeiten, keine fremden Server, keine Cookies.

## Lokal ansehen

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

## Formular

GitHub Pages hat keinen Server. Deshalb öffnet das Formular hier das E-Mail-Programm mit der fertigen Anfrage.
Für den Einsatz auf olexlebid.de genügt `data-endpoint="/api/check"` an beiden Formularen. Dann sendet die Seite JSON mit `url`, `email` und `lang` an diese Adresse.

## Vor dem Umzug auf olexlebid.de

- `noindex` im Kopf von `index.html` entfernen
- `og:image` auf die neue Adresse setzen
- `data-endpoint` setzen
