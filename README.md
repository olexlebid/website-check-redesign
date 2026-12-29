# Website-Check, Redesign

Neugestaltung der Seite [Website-Check](https://olexlebid.github.io/olexlebid-stage/website-check/) von Oleksandr Lebid.

**Live:** https://olexlebid.github.io/website-check-redesign/

Idee: eine Wärmebildkamera für Websites. Hausbesitzer kennen das Bild: Wo es glüht, geht Wärme verloren. Hier glühen die Stellen, an denen eine Website Kunden verliert. Als Beispiel dient die eigene Startseite von olexlebid.de mit den Befunden aus dem echten Bericht.

## Aufbau

- `index.html`: Inhalt, Meta-Daten, strukturierte Daten
- `assets/style.css`: Farben, Schrift und Abstände als Variablen am Anfang der Datei
- `assets/main.js`: Wärmebild (WebGL), Vorher/Repariert, Balken, Formular
- `assets/img/website-*.webp`: Aufnahmen der Startseite, ohne Cookie-Banner
- `assets/img/befund-*.webp`: erster Bildschirm am Handy. `befund-nachher` ist eine Montage nach der Empfehlung im Bericht, nicht der heutige Stand der Website
- `assets/fonts/`: Rethink Sans unter SIL Open Font License

Kein Build, keine Abhängigkeiten, keine fremden Server, keine Cookies.
Ohne WebGL oder JavaScript bleiben die normalen Aufnahmen stehen. Bei `prefers-reduced-motion` erscheint das Wärmebild ohne Bewegung.

## Heiße Stellen ändern

Die Koordinaten stehen in `assets/main.js` je Bild als `[x, y, Breite, Höhe, Stärke]`, gemessen in Pixeln der Aufnahme. Ein neues Bild braucht nur eine neue Aufnahme und neue Koordinaten.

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
