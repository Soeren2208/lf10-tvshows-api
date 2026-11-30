import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../app.mjs';

async function start(options) {
  const server = createApp(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body) => {
    const response = await fetch(base + path, {
      method,
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : undefined };
  };
  const stop = () => new Promise((resolve) => server.close(resolve));
  return { base, call, stop };
}

describe('Serien', () => {
  let api;
  before(async () => {
    api = await start();
  });
  after(() => api.stop());

  it('liefert die vier Startserien', async () => {
    const { status, body } = await api.call('GET', '/api/shows');
    assert.equal(status, 200);
    assert.deepEqual(body.map((show) => show.title), ['Vikings', 'Friends', 'Downton Abbey', 'The Witcher']);
  });

  it('legt eine Serie an: 201, die ID vergibt der Server', async () => {
    const { status, body, headers } = await api.call('POST', '/api/shows', { title: '  Breaking Bad ' });
    assert.equal(status, 201);
    assert.deepEqual(body, { id: 5, title: 'Breaking Bad' });
    assert.equal(headers.get('location'), '/api/shows/5');
  });

  it('lehnt einen leeren Titel mit 400 ab', async () => {
    for (const title of ['', '   ', undefined, 42]) {
      const { status, body } = await api.call('POST', '/api/shows', { title });
      assert.equal(status, 400);
      assert.equal(body.status, 400);
      assert.match(body.message, /Titel/);
    }
  });

  it('lehnt einen Titel mit zu vielen Zeichen mit 400 ab', async () => {
    const { status } = await api.call('POST', '/api/shows', { title: 'x'.repeat(101) });
    assert.equal(status, 400);
  });

  it('lehnt ungültiges JSON mit 400 ab', async () => {
    const response = await fetch(`${api.base}/api/shows`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"title": ',
    });
    assert.equal(response.status, 400);
  });

  it('lehnt ein Duplikat mit 409 ab, ohne auf Groß- und Kleinschreibung zu achten', async () => {
    const { status, body } = await api.call('POST', '/api/shows', { title: 'vikings' });
    assert.equal(status, 409);
    assert.equal(body.status, 409);
  });

  it('der Titel „Fehler“ löst einen Serverfehler aus (500)', async () => {
    const { status, body } = await api.call('POST', '/api/shows', { title: 'Fehler' });
    assert.equal(status, 500);
    assert.equal(body.status, 500);
  });

  it('ändert den Titel einer Serie', async () => {
    const { status, body } = await api.call('PUT', '/api/shows/2', { title: 'Friends (Staffel 1 bis 10)' });
    assert.equal(status, 200);
    assert.deepEqual(body, { id: 2, title: 'Friends (Staffel 1 bis 10)' });
  });

  it('erlaubt, den eigenen Titel unverändert zu senden, aber nicht den einer anderen Serie', async () => {
    assert.equal((await api.call('PUT', '/api/shows/1', { title: 'Vikings' })).status, 200);
    assert.equal((await api.call('PUT', '/api/shows/1', { title: 'The Witcher' })).status, 409);
  });

  it('meldet 404 bei einer unbekannten Serie', async () => {
    assert.equal((await api.call('PUT', '/api/shows/99', { title: 'Neu' })).status, 404);
    assert.equal((await api.call('DELETE', '/api/shows/99')).status, 404);
    assert.equal((await api.call('GET', '/api/shows/abc')).status, 404);
  });

  it('löscht eine Serie (204), danach gibt es sie nicht mehr', async () => {
    assert.equal((await api.call('DELETE', '/api/shows/3')).status, 204);
    assert.equal((await api.call('GET', '/api/shows/3')).status, 404);
    const { body } = await api.call('GET', '/api/shows');
    assert.ok(!body.some((show) => show.id === 3));
  });

  it('vergibt eine gelöschte Nummer nicht noch einmal', async () => {
    const created = await api.call('POST', '/api/shows', { title: 'Letzte Serie' });
    await api.call('DELETE', `/api/shows/${created.body.id}`);
    const next = await api.call('POST', '/api/shows', { title: 'Nächste Serie' });
    assert.ok(next.body.id > created.body.id);
  });

  it('erlaubt Zugriffe aus dem Browser (CORS) und beantwortet die Vorabfrage', async () => {
    const list = await api.call('GET', '/api/shows');
    assert.equal(list.headers.get('access-control-allow-origin'), '*');
    const preflight = await api.call('OPTIONS', '/api/shows');
    assert.equal(preflight.status, 204);
    assert.match(preflight.headers.get('access-control-allow-methods'), /PUT/);
    assert.match(preflight.headers.get('access-control-allow-headers'), /content-type/);
  });

  it('kennt andere Adressen nicht (404) und andere Methoden nicht (405)', async () => {
    assert.equal((await api.call('GET', '/irgendwas')).status, 404);
    assert.equal((await api.call('PUT', '/api/shows', { title: 'X' })).status, 405);
  });
});

describe('Einstellungen', () => {
  it('verzögert jede Antwort', async () => {
    const api = await start({ delay: 150 });
    const begin = Date.now();
    await api.call('GET', '/api/shows');
    assert.ok(Date.now() - begin >= 140);
    await api.stop();
  });

  it('lässt mit failureRate 1 alle Anfragen mit 503 scheitern, mit 0 keine', async () => {
    const always = await start({ failureRate: 1 });
    const { status, body } = await always.call('GET', '/api/shows');
    assert.equal(status, 503);
    assert.equal(body.status, 503);
    await always.stop();

    const never = await start({ failureRate: 0 });
    assert.equal((await never.call('GET', '/api/shows')).status, 200);
    await never.stop();
  });

  it('verwendet die Zufallsquelle: unter der Rate scheitert die Anfrage, darüber nicht', async () => {
    const values = [0.1, 0.9];
    const api = await start({ failureRate: 0.4, random: () => values.shift() });
    assert.equal((await api.call('GET', '/api/shows')).status, 503);
    assert.equal((await api.call('GET', '/api/shows')).status, 200);
    await api.stop();
  });
});
