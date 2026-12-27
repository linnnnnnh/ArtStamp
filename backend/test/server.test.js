const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { after, before, beforeEach, test } = require('node:test');
const { PDFDocument } = require('pdf-lib');
const sharp = require('sharp');
const createApp = require('../server');

const EXTENSION = `chrome-extension://${'a'.repeat(32)}`;

let api, images, servers, dataDir, minted, mintError;

const listen = (handler) => new Promise((resolve) => {
    const server = http.createServer(handler).listen(0, '127.0.0.1', () => resolve(server));
});
const urlOf = (server) => `http://127.0.0.1:${server.address().port}`;
const post = (route, body, headers = {}) => fetch(api + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
});
const createPdf = (...conversationContent) => post('/create-pdf', { conversationContent });
const savedJobs = () => fs.readdirSync(path.join(dataDir, 'storage')).sort()
    .map((job) => fs.readFileSync(path.join(dataDir, 'storage', job, 'creative-process.pdf')));
const pageCount = async (pdf) => (await PDFDocument.load(pdf)).getPageCount();

before(async () => {
    const png = await sharp({ create: { width: 3000, height: 200, channels: 3, background: 'red' } }).png().toBuffer();
    const imageServer = await listen((req, res) => {
        if (req.url === '/image') return res.end(png);
        if (req.url === '/page') return res.end('<script>alert(1)</script>');
        res.writeHead(404).end();
    });
    const mint = async (hash) => {
        if (mintError) throw mintError;
        minted.push(hash);
        return { txDate: 764432160, txHash: 'A'.repeat(64), txURI: hash.toUpperCase() };
    };
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'artstamp-'));
    const apiServer = await listen(createApp({ mint, dataDir }));

    servers = [imageServer, apiServer];
    images = urlOf(imageServer);
    api = urlOf(apiServer);
});
beforeEach(() => {
    minted = [];
    mintError = null;
    fs.rmSync(path.join(dataDir, 'storage'), { recursive: true, force: true });
    fs.rmSync(path.join(dataDir, 'final-artworks'), { recursive: true, force: true });
});
after(() => {
    servers.forEach((server) => { server.close(); server.closeAllConnections(); });
    fs.rmSync(dataDir, { recursive: true, force: true });
});

test('sends a zip, and mints the hash of the PDF it keeps', async () => {
    const response = await createPdf({ type: 'text', text: 'a cat' }, { type: 'image', url: `${images}/image` });

    assert.equal(response.status, 200);
    assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0, 2).toString(), 'PK');
    const [pdf] = savedJobs();
    assert.equal(await pageCount(pdf), 2);
    assert.deepEqual(minted, [crypto.createHash('sha256').update(pdf).digest('hex')]);
});

test('keeps simultaneous requests apart', async () => {
    const responses = await Promise.all(['alice', 'bob', 'carol'].map((text) => createPdf({ type: 'text', text })));

    assert.deepEqual(responses.map((response) => response.status), [200, 200, 200]);
    const hashes = savedJobs().map((pdf) => crypto.createHash('sha256').update(pdf).digest('hex'));
    assert.equal(new Set(hashes).size, 3);
    assert.deepEqual(minted.toSorted(), hashes.toSorted());
});

test('accepts emoji and non-Latin text', async () => {
    assert.equal((await createPdf({ type: 'text', text: 'Un été 🐱 猫 → “fin”' })).status, 200);
});

test('continues long texts on new pages, even without spaces', async () => {
    assert.equal((await createPdf({ type: 'text', text: 'mot '.repeat(40_000) })).status, 200);
    assert.equal((await createPdf({ type: 'text', text: 'x'.repeat(10_000) })).status, 200);

    for (const pdf of savedJobs()) assert.ok(await pageCount(pdf) > 1);
});

test('replaces an unavailable image with a note', async () => {
    const response = await createPdf({ type: 'text', text: 'a cat' }, { type: 'image', url: `${images}/gone` });

    assert.equal(response.status, 200);
    assert.equal(await pageCount(savedJobs()[0]), 2);
});

test('reports a failed mint and keeps the PDF', async () => {
    mintError = new Error('The NFT was not minted: tecINSUFFICIENT_RESERVE');
    const response = await createPdf({ type: 'text', text: 'a cat' });

    assert.equal(response.status, 500);
    assert.match((await response.json()).error, /tecINSUFFICIENT_RESERVE/);
    assert.equal(savedJobs().length, 1);
});

test('rejects invalid conversations without minting', async () => {
    for (const body of [{}, { conversationContent: [] }, { conversationContent: [{ type: 'text' }] }]) {
        assert.equal((await post('/create-pdf', body)).status, 400);
    }
    assert.deepEqual(minted, []);
});

test('only answers the extension and local pages', async () => {
    const statusFrom = async (Origin) => (await fetch(`${api}/api/latest-image`, { headers: { Origin } })).status;

    assert.equal(await statusFrom('https://evil.example'), 403);
    assert.equal(await statusFrom('http://localhost.evil.example'), 403);
    assert.equal(await statusFrom(EXTENSION), 404); // allowed, registry still empty
    assert.equal(await statusFrom('http://localhost:3001'), 404);
});

test('adds images to the registry, and nothing else', async () => {
    assert.equal((await post('/upload-image', { imageUrl: `${images}/page` })).status, 500);
    assert.equal((await post('/upload-image', {})).status, 500);
    assert.equal((await fetch(`${api}/api/latest-image`)).status, 404);

    assert.equal((await post('/upload-image', { imageUrl: `${images}/image` })).status, 200);
    const { urls } = await (await fetch(`${api}/api/latest-image`)).json();
    assert.equal(urls.length, 1);
    assert.equal((await fetch(urls[0])).headers.get('content-type'), 'image/png');
});
