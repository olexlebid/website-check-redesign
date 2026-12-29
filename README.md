# Website-Check, Redesign

Neugestaltung der Seite [Website-Check](https://olexlebid.github.io/olexlebid-stage/website-check/) von Oleksandr Lebid.

**Live:** https://olexlebid.github.io/website-check-redesign/

Idee: Die Seite führt sechs typische Website-Fehler an sich selbst vor. Ein Schalter baut den Fehler ein, derselbe Schalter repariert ihn. Kaputtes ruckelt, Repariertes gleitet.

| Abschnitt | Fehler |
|---|---|
| Überschrift | „Herzlich willkommen“ statt Angebot |
| Fragen | blasser Text, Regler für den Kontrast |
| Plan | Cookie-Banner über dem Button |
| Alex | langsames Laden mit Stoppuhr |
| Suche | nicht zu finden, bei Google und im KI-Assistenten |
| Kurz gefragt | springende Seite |

Alex begleitet jeden Fehler: Ein gezeichneter Kopf zeigt auf den Schalter, wechselt beim Klick das Gesicht und erklärt, was gerade schiefgeht.
Auf großen und kleinen Bildschirmen scrollt die Seite Bildschirm für Bildschirm.

Ohne Klick ist die Seite fehlerfrei. Ein Fehler geht von selbst aus, sobald sein Abschnitt aus dem Bild ist oder jemand zum Formular springt.

## Aufbau

- `index.html`: Inhalt, Meta-Daten, strukturierte Daten
- `assets/style.css`: Farben, Schrift und Abstände als Variablen am Anfang der Datei
- `assets/main.js`: die sechs Fehler, Alex und seine Texte, Scrollen nach Bildschirmen, Formular
- `assets/img/alex/`: Alex' Gesichter, eine Datei je Ausdruck
- `assets/fonts/`: Rethink Sans unter SIL Open Font License

Kein Build, keine Abhängigkeiten, keine fremden Server, keine Cookies. Das Cookie-Banner ist nachgestellt und speichert nichts.
Die Beispielseite aus dem Bericht und die Suchergebnisse sind erfunden und so beschriftet.

## Lokal ansehen

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

## Formular

Es steht nur einmal auf der Seite, ganz unten. Der Button im Abschnitt „Plan“ führt dorthin.
GitHub Pages hat keinen Server. Deshalb öffnet das Formular hier das E-Mail-Programm mit der fertigen Anfrage.
Für den Einsatz auf olexlebid.de genügt `data-endpoint="/api/check"` am Formular. Dann sendet die Seite JSON mit `url`, `email` und `lang` an diese Adresse.

## Vor dem Umzug auf olexlebid.de

- `noindex` im Kopf von `index.html` entfernen
- `og:image` auf die neue Adresse setzen
- `data-endpoint` setzen
