# TV-Serien-Server

Ein kleiner Server für das TV-Serien-Tutorial in Lernfeld 10. Er stellt die Serienliste über eine **REST-API** bereit, die dein Angular-Projekt benutzt. Du musst ihn nicht verändern, nur starten.

## Starten

Du brauchst Node.js in der Version 22.12 oder neuer (wie für Angular). Öffne ein Terminal in diesem Ordner:

```bash
npm start
```

Im Terminal steht: `TV-Serien-Server läuft auf http://localhost:3000/api/shows`. Lass das Terminal offen, solange du arbeitest, und öffne für Angular ein **zweites** Terminal. Beenden kannst du den Server mit **Strg + C**.

Die Serien liegen im Speicher des Servers. Startest du ihn neu, stehen wieder die vier Anfangsserien da.

## Zum Ausprobieren von Fehlern

| Befehl | Was passiert |
|---|---|
| `npm run slow` | Jede Antwort kommt 1,5 Sekunden später. Damit siehst du den Ladezustand. |
| `npm run flaky` | Etwa 4 von 10 Anfragen scheitern mit dem Status 503. Damit übst du „Erneut versuchen“. |
| Server mit Strg + C beenden | Dein Angular-Projekt bekommt keine Antwort mehr (Status 0). So sieht „offline“ aus. |

## Die Schnittstelle

Alle Adressen beginnen mit `http://localhost:3000/api/shows`.

| Methode und Adresse | Körper der Anfrage | Antwort |
|---|---|---|
| `GET /api/shows` | – | `200` und die Liste aller Serien |
| `GET /api/shows/{id}` | – | `200` und die Serie, oder `404` |
| `POST /api/shows` | `{ "title": "Breaking Bad" }` | `201` und die neue Serie **mit der Nummer, die der Server vergeben hat** |
| `PUT /api/shows/{id}` | `{ "title": "Neuer Titel" }` | `200` und die geänderte Serie, oder `404` |
| `DELETE /api/shows/{id}` | – | `204` ohne Inhalt, oder `404` |

Eine Serie sieht so aus:

```json
{ "id": 1, "title": "Vikings" }
```

### Fehler

Bei einem Fehler antwortet der Server mit einem passenden Statuscode und einem Text:

```json
{ "status": 409, "message": "Eine Serie mit diesem Titel gibt es schon." }
```

| Status | Wann |
|---|---|
| `400` | Der Titel ist leer oder länger als 100 Zeichen, oder der Körper ist kein gültiges JSON. |
| `404` | Die Serie gibt es nicht, oder die Adresse ist falsch. |
| `405` | Die Methode ist an dieser Adresse nicht erlaubt. |
| `409` | Es gibt schon eine Serie mit diesem Titel (Groß- und Kleinschreibung zählt nicht). |
| `500` | **Testfall:** Der Titel `Fehler` löst absichtlich einen Serverfehler aus. |
| `503` | Nur mit `npm run flaky`: Der Server ist „überlastet“. |

## Probleme

- **`Port 3000 ist belegt`:** Der Server läuft schon, vielleicht in einem anderen Terminal. Beende ihn dort mit Strg + C.
- **Angular meldet einen Fehler beim Abrufen:** Prüfe, ob der Server läuft, und öffne `http://localhost:3000/api/shows` im Browser. Dort muss die Liste als JSON stehen.

## Für die Lehrkraft

Die Tests laufen mit `npm test` (Node-Testrunner, keine Abhängigkeiten). Der Server hört nur auf `127.0.0.1`, damit auf Schullaptops keine Firewall-Abfrage erscheint.
