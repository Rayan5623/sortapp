import { test, describe, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { createApp } from './app.js';

// Client Anthropic finto: ogni test decide cosa restituisce (o lancia) messages.create
function fakeClient(impl) {
  const create = mock.fn(impl);
  return { messages: { create } };
}

function aiResponse(films, { stop_reason = 'end_turn', extraBlocks = [] } = {}) {
  return {
    stop_reason,
    content: [...extraBlocks, { type: 'text', text: JSON.stringify({ films }) }],
  };
}

function imageForm({ type = 'image/png', size = 16, name = 'shot.png', extra } = {}) {
  const form = new FormData();
  form.append('image', new Blob([Buffer.alloc(size, 1)], { type }), name);
  if (extra) form.append(extra, 'x');
  return form;
}

let server;
let baseUrl;

async function start(options) {
  const app = createApp(options);
  await new Promise(resolve => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

const extract = (body) => fetch(`${baseUrl}/api/extract`, { method: 'POST', body });

beforeEach(() => {
  // i log di errore attesi sporcherebbero l'output dei test
  mock.method(console, 'error', () => {});
  mock.method(console, 'warn', () => {});
});

afterEach(async () => {
  mock.restoreAll();
  await new Promise(resolve => server.close(resolve));
});

describe('rotte di base', () => {
  test('GET /api/health risponde ok', async () => {
    await start({ client: fakeClient() });
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.ok(!Number.isNaN(Date.parse(body.timestamp)));
  });

  test('rotta sconosciuta → 404 ERR_NOT_FOUND', async () => {
    await start({ client: fakeClient() });
    const res = await fetch(`${baseUrl}/api/films`);
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'ERR_NOT_FOUND' });
  });

  test('CORS: consente solo l\'origine del client', async () => {
    await start({ client: fakeClient(), clientUrl: 'https://sortapp.example' });
    const ok = await fetch(`${baseUrl}/api/health`, { headers: { Origin: 'https://sortapp.example' } });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'https://sortapp.example');
    const other = await fetch(`${baseUrl}/api/health`, { headers: { Origin: 'https://evil.example' } });
    assert.equal(other.headers.get('access-control-allow-origin'), null);
  });

  test('CORS: accetta il client anche se CLIENT_URL finisce con /', async () => {
    await start({ client: fakeClient(), clientUrl: 'https://sortapp.example/' });
    const res = await fetch(`${baseUrl}/api/health`, { headers: { Origin: 'https://sortapp.example' } });
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://sortapp.example');
  });
});

describe('POST /api/extract: validazione del file', () => {
  test('senza file → 400 ERR_EMPTY_INPUT, senza chiamare l\'AI', async () => {
    const client = fakeClient();
    await start({ client });
    const res = await extract(new FormData());
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'ERR_EMPTY_INPUT' });
    assert.equal(client.messages.create.mock.callCount(), 0);
  });

  test('tipo non immagine → 400 ERR_INVALID_FILE', async () => {
    const client = fakeClient();
    await start({ client });
    const res = await extract(imageForm({ type: 'application/pdf', name: 'doc.pdf' }));
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'ERR_INVALID_FILE' });
    assert.equal(client.messages.create.mock.callCount(), 0);
  });

  test('file oltre 3.75 MB → 413 ERR_FILE_TOO_LARGE', async () => {
    await start({ client: fakeClient() });
    const res = await extract(imageForm({ size: 3.75 * 1024 * 1024 + 1 }));
    assert.equal(res.status, 413);
    assert.deepEqual(await res.json(), { error: 'ERR_FILE_TOO_LARGE' });
  });

  test('campi extra nel form → 400 ERR_INVALID_INPUT', async () => {
    await start({ client: fakeClient() });
    const res = await extract(imageForm({ extra: 'note' }));
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'ERR_INVALID_INPUT' });
  });
});

describe('POST /api/extract: risposta dell\'AI', () => {
  test('inoltra l\'immagine in base64 con il suo media type', async () => {
    const client = fakeClient(async () => aiResponse([]));
    await start({ client });
    const res = await extract(imageForm({ type: 'image/webp', size: 4, name: 'a.webp' }));
    assert.equal(res.status, 200);

    const [params] = client.messages.create.mock.calls[0].arguments;
    assert.equal(params.model, 'claude-haiku-5-5');
    assert.equal(params.output_config.format.type, 'json_schema');
    const image = params.messages[0].content.find(b => b.type === 'image');
    assert.deepEqual(image.source, {
      type: 'base64',
      media_type: 'image/webp',
      data: Buffer.alloc(4, 1).toString('base64'),
    });
  });

  test('restituisce i titoli normalizzati', async () => {
    const long = 'x'.repeat(250);
    await start({
      client: fakeClient(async () => aiResponse([
        { title: '  Dune  ', genre: ' Fantascienza ', type: 'film' },
        { title: 'Dark', genre: 'Thriller', type: 'serie' },
        { title: '   ', genre: 'Vuoto', type: 'film' },      // titolo vuoto: scartato
        { title: 42, genre: 'Numero', type: 'film' },        // titolo non stringa: scartato
        { title: 'Senza tipo', genre: null, type: 'tv' },    // tipo sconosciuto → film, genere → ''
        { title: long, genre: long, type: 'film' },          // troncati a 200 caratteri
      ])),
    });
    const res = await extract(imageForm());
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      films: [
        { title: 'Dune', genre: 'Fantascienza', type: 'film' },
        { title: 'Dark', genre: 'Thriller', type: 'serie' },
        { title: 'Senza tipo', genre: '', type: 'film' },
        { title: 'x'.repeat(200), genre: 'x'.repeat(200), type: 'film' },
      ],
    });
  });

  test('al massimo 100 titoli', async () => {
    const films = Array.from({ length: 150 }, (_, i) => ({ title: `T${i}`, genre: '', type: 'film' }));
    await start({ client: fakeClient(async () => aiResponse(films)) });
    const body = await (await extract(imageForm())).json();
    assert.equal(body.films.length, 100);
    assert.equal(body.films[99].title, 'T99');
  });

  test('ignora i blocchi thinking prima del testo', async () => {
    await start({
      client: fakeClient(async () => aiResponse(
        [{ title: 'Dune', genre: '', type: 'film' }],
        { extraBlocks: [{ type: 'thinking', thinking: '...' }] },
      )),
    });
    const body = await (await extract(imageForm())).json();
    assert.deepEqual(body.films, [{ title: 'Dune', genre: '', type: 'film' }]);
  });

  test('output troncato (stop_reason ≠ end_turn) → 502 ERR_AI_FAILED', async () => {
    await start({ client: fakeClient(async () => aiResponse([], { stop_reason: 'max_tokens' })) });
    const res = await extract(imageForm());
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), { error: 'ERR_AI_FAILED' });
  });

  test('JSON non valido → 502 ERR_AI_FAILED', async () => {
    await start({
      client: fakeClient(async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'non json' }] })),
    });
    const res = await extract(imageForm());
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), { error: 'ERR_AI_FAILED' });
  });

  test('nessun blocco di testo → 502 ERR_AI_FAILED', async () => {
    await start({ client: fakeClient(async () => ({ stop_reason: 'end_turn', content: [] })) });
    const res = await extract(imageForm());
    assert.equal(res.status, 502);
  });
});

describe('POST /api/extract: errori dell\'API Anthropic', () => {
  const cases = [
    ['rate limit (429)', () => new Anthropic.RateLimitError(429, {}, 'rate limited', new Headers()), 503, 'ERR_AI_BUSY'],
    ['sovraccarico (529)', () => new Anthropic.APIError(529, {}, 'overloaded', new Headers()), 503, 'ERR_AI_BUSY'],
    ['chiave non valida (401)', () => new Anthropic.AuthenticationError(401, {}, 'bad key', new Headers()), 502, 'ERR_AI_FAILED'],
    ['errore interno (500)', () => new Anthropic.InternalServerError(500, {}, 'boom', new Headers()), 502, 'ERR_AI_FAILED'],
    ['errore di rete', () => new Error('ECONNRESET'), 502, 'ERR_AI_FAILED'],
  ];

  for (const [name, makeError, status, code] of cases) {
    test(`${name} → ${status} ${code}`, async () => {
      await start({ client: fakeClient(async () => { throw makeError(); }) });
      const res = await extract(imageForm());
      assert.equal(res.status, status);
      assert.deepEqual(await res.json(), { error: code });
    });
  }
});

describe('POST /api/extract: limite giornaliero', () => {
  test('oltre il limite → 429 ERR_DAILY_LIMIT, senza chiamare l\'AI', async () => {
    const client = fakeClient(async () => aiResponse([]));
    await start({ client, dailyLimit: 2 });
    assert.equal((await extract(imageForm())).status, 200);
    assert.equal((await extract(imageForm())).status, 200);
    const res = await extract(imageForm());
    assert.equal(res.status, 429);
    assert.deepEqual(await res.json(), { error: 'ERR_DAILY_LIMIT' });
    assert.equal(client.messages.create.mock.callCount(), 2);
  });

  test('i file rifiutati (400/413) non consumano la quota', async () => {
    await start({ client: fakeClient(async () => aiResponse([])), dailyLimit: 1 });
    assert.equal((await extract(new FormData())).status, 400);
    assert.equal((await extract(imageForm({ type: 'text/plain', name: 'a.txt' }))).status, 400);
    assert.equal((await extract(imageForm({ size: 4 * 1024 * 1024 }))).status, 413);
    assert.equal((await extract(imageForm())).status, 200);
    assert.equal((await extract(imageForm())).status, 429);
  });

  test('le chiamate AI fallite consumano la quota (costano comunque)', async () => {
    await start({ client: fakeClient(async () => { throw new Error('boom'); }), dailyLimit: 1 });
    assert.equal((await extract(imageForm())).status, 502);
    assert.equal((await extract(imageForm())).status, 429);
  });
});
