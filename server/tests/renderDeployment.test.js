import { afterAll, expect, it } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { serveClient } from '../src/middlewares/serveClient.js';

const directory = await mkdtemp(path.join(tmpdir(), 'pocketly-render-test-'));
await writeFile(path.join(directory, 'index.html'), '<!doctype html><title>Pocketly</title>');
await writeFile(path.join(directory, 'app.js'), 'window.pocketly = true;');
afterAll(async () => {
  expect(path.dirname(directory)).toBe(path.resolve(tmpdir()));
  expect(path.basename(directory)).toMatch(/^pocketly-render-test-/);
  await rm(directory, { recursive: true, force: true });
});

const app = express();
app.use(serveClient(directory));
app.use((req, res) => res.status(404).json({ success: false }));

it.each(['/', '/login', '/register', '/reset-password', '/transactions'])('serves the app when refreshing %s', async url => {
  const response = await request(app).get(url).set('Accept', 'text/html').expect(200);
  expect(response.text).toContain('<title>Pocketly</title>');
});

it.each(['/api/v1/unknown', '/api', '/uploads/missing.png', '/uploads'])('keeps %s outside the SPA fallback', async url => {
  await request(app).get(url).set('Accept', 'text/html').expect(404).expect('Content-Type', /json/);
});

it('serves built assets and preserves non-HTML errors', async () => {
  expect((await request(app).get('/app.js').expect(200)).text).toContain('window.pocketly');
  await request(app).get('/unknown').set('Accept', 'application/json').expect(404);
});
