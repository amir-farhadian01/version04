// @vitest-environment node
import { once } from 'events';
import fs from 'fs';
import net from 'net';
import os from 'os';
import path from 'path';
import express from 'express';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { isShownInBrowser } from '../lib/uploadedFile.js';

const addMediaAsset = vi.hoisted(() => vi.fn());
vi.mock('../lib/mediaDb.js', () => ({ addMediaAsset }));
vi.mock('../lib/auth.middleware.js', () => ({
  authenticate: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));

const PNG = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } }).png().toBuffer();
const BROKEN = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.alloc(24)]);
const box = (brand: string) => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftyp${brand}`, 'latin1'), Buffer.alloc(12)]);

describe('POST /api/upload', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'uploads-'));
  const saved = () => fs.readdirSync(path.join(folder, 'uploads'));
  const app = express();
  beforeAll(async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(folder);
    app.use('/api/upload', (await import('./upload.js')).default);
  });
  beforeEach(() => { vi.clearAllMocks(); });
  afterAll(() => {
    vi.restoreAllMocks();
    fs.rmSync(folder, { recursive: true, force: true });
  });
  const send = (content: Buffer, filename: string, contentType: string) =>
    request(app).post('/api/upload').attach('file', content, { filename, contentType });

  it.each([
    ['a photo from the mobile app, which sends no type', PNG, 'photo.png', 'application/octet-stream', '.png', 'image/png'],
    ['a photo of an iPhone', box('heic'), 'IMG_1.HEIC', 'image/heic', '.heic', 'image/heic'],
    ['a video', box('isom'), 'clip.mp4', 'video/mp4', '.mp4', 'video/mp4'],
    ['a document', Buffer.from('%PDF-1.7 synthetic'), 'plan.pdf', 'application/pdf', '.pdf', 'application/pdf'],
    ['a photo with the name of a page', PNG, 'page.html', 'text/html', '.png', 'image/png'],
  ])('keeps %s under the type of its content', async (_what, content, name, sentType, extension, mimeType) => {
    const response = await send(content, name, sentType);
    expect(response.status).toBe(200);
    expect(response.body.url).toMatch(new RegExp(`^/uploads/[0-9a-f-]{36}\\${extension}$`));
    expect(saved()).toContain(path.basename(response.body.url));
    expect(addMediaAsset).toHaveBeenCalledWith(expect.objectContaining({ mimeType, metadata: { originalName: name } }));
  });

  it.each([
    ['a page that calls itself a photo', '<html><script>1</script></html>', 'photo.png', 'image/png'],
    ['a drawing that can hold a script', '<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'a.svg', 'image/svg+xml'],
    ['a photo that nobody can open', BROKEN, 'a.png', 'image/png'],
    ['an empty file', '', 'a.png', 'image/png'],
  ])('refuses %s and keeps nothing', async (_what, content, name, type) => {
    const before = saved();
    const response = await send(Buffer.from(content as Buffer), name, type);
    expect([response.status, response.body.code]).toEqual([415, 'FILE_TYPE_NOT_ALLOWED']);
    expect(saved()).toEqual(before);
    expect(addMediaAsset).not.toHaveBeenCalled();
  });

  it('keeps nothing of an upload that stops halfway', async () => {
    const before = saved();
    const server = app.listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      const socket = net.connect((server.address() as net.AddressInfo).port, '127.0.0.1');
      socket.write('POST /api/upload HTTP/1.1\r\nHost: x\r\nContent-Type: multipart/form-data; boundary=b\r\nContent-Length: 1000000\r\n\r\n'
        + '--b\r\nContent-Disposition: form-data; name="file"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n');
      socket.write(Buffer.alloc(200_000));
      await vi.waitFor(() => { expect(saved().length).toBe(before.length + 1); });
      socket.destroy();
      await vi.waitFor(() => { expect(saved()).toEqual(before); });
    } finally {
      server.close();
    }
  });

  it('opens only the types of today in the browser', () => {
    expect(['/a/x.png', '/a/old.JPEG', '/a/x.mp4', '/a/x.pdf'].map(isShownInBrowser)).toEqual([true, true, true, true]);
    expect(['/a/x.html', '/a/x.svg', '/a/x'].map(isShownInBrowser)).toEqual([false, false, false]);
  });
});
