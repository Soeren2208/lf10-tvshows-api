// Mini-Server für das TV-Serien-Tutorial (Lernfeld 10): eine kleine REST-API ohne Abhängigkeiten.
// Die Daten liegen im Speicher. Ein Neustart setzt alles auf den Anfang zurück.
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

const SEED = [
  { id: 1, title: 'Vikings' },
  { id: 2, title: 'Friends' },
  { id: 3, title: 'Downton Abbey' },
  { id: 4, title: 'The Witcher' },
];

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

const normalize = (title) => title.trim().toLowerCase();

/**
 * Baut den Server. Optionen:
 *   delay        Verzögerung jeder Antwort in Millisekunden (zeigt den Ladezustand)
 *   failureRate  Anteil der Anfragen (0 bis 1), die mit 503 scheitern (zum Üben von „Erneut versuchen“)
 *   random       Zufallsquelle, nur für Tests austauschbar
 */
export function createApp({ delay = 0, failureRate = 0, random = Math.random } = {}) {
  let shows = SEED.map((show) => ({ ...show }));
  let nextId = Math.max(...SEED.map((show) => show.id)) + 1; // eine vergebene Nummer wird nie wieder vergeben

  function send(res, status, body) {
    if (body === undefined) {
      res.writeHead(status, CORS);
      res.end();
      return;
    }
    res.writeHead(status, { ...CORS, 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  }

  const fail = (res, status, message) => send(res, status, { status, message });

  async function readJson(req) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      return undefined;
    }
  }

  /** Prüft den Titel aus dem Anfragekörper. Liefert den bereinigten Titel oder schickt eine Fehlerantwort. */
  function checkTitle(res, body, ignoreId) {
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    if (!title) {
      fail(res, 400, 'Der Titel darf nicht leer sein.');
      return undefined;
    }
    if (title.length > 100) {
      fail(res, 400, 'Der Titel darf höchstens 100 Zeichen lang sein.');
      return undefined;
    }
    if (shows.some((show) => show.id !== ignoreId && normalize(show.title) === normalize(title))) {
      fail(res, 409, 'Eine Serie mit diesem Titel gibt es schon.');
      return undefined;
    }
    if (normalize(title) === 'fehler') {
      // Testfall für den Unterricht: Dieser Titel löst einen Serverfehler aus.
      fail(res, 500, 'Interner Serverfehler.');
      return undefined;
    }
    return title;
  }

  async function handle(req, res) {
    if (req.method === 'OPTIONS') {
      send(res, 204);
      return;
    }
    if (delay > 0) await sleep(delay);
    if (failureRate > 0 && random() < failureRate) {
      fail(res, 503, 'Der Server ist gerade überlastet. Bitte versuche es gleich noch einmal.');
      return;
    }

    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    const match = /^\/api\/shows(?:\/([^/]+))?$/.exec(pathname);
    if (!match) {
      fail(res, 404, 'Diese Adresse gibt es nicht.');
      return;
    }
    const idText = match[1];

    if (idText === undefined) {
      if (req.method === 'GET') {
        send(res, 200, shows);
        return;
      }
      if (req.method === 'POST') {
        const body = await readJson(req);
        if (body === undefined) return fail(res, 400, 'Der Anfragekörper ist kein gültiges JSON.');
        const title = checkTitle(res, body);
        if (title === undefined) return;
        const show = { id: nextId++, title };
        shows.push(show);
        res.setHeader('location', `/api/shows/${show.id}`);
        send(res, 201, show);
        return;
      }
      fail(res, 405, 'Diese Methode ist hier nicht erlaubt.');
      return;
    }

    const id = Number(idText);
    const index = Number.isInteger(id) ? shows.findIndex((show) => show.id === id) : -1;
    if (index < 0) {
      fail(res, 404, 'Diese Serie gibt es nicht.');
      return;
    }
    if (req.method === 'GET') {
      send(res, 200, shows[index]);
      return;
    }
    if (req.method === 'PUT') {
      const body = await readJson(req);
      if (body === undefined) return fail(res, 400, 'Der Anfragekörper ist kein gültiges JSON.');
      const title = checkTitle(res, body, id);
      if (title === undefined) return;
      shows[index] = { id, title };
      send(res, 200, shows[index]);
      return;
    }
    if (req.method === 'DELETE') {
      shows = shows.filter((show) => show.id !== id);
      send(res, 204);
      return;
    }
    fail(res, 405, 'Diese Methode ist hier nicht erlaubt.');
  }

  return createServer((req, res) => {
    handle(req, res).catch(() => fail(res, 500, 'Interner Serverfehler.'));
  });
}
