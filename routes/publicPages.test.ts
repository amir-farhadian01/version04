import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ page: { findFirst: vi.fn() } }));
vi.mock('../lib/db.js', () => ({ default: db }));
import pages from './publicPages.js';

const app = express();
app.use('/api/pages', pages);
beforeEach(() => vi.resetAllMocks());

describe('public informational pages (mocked database)', () => {
  it('queries published content only and exposes an explicit public field set', async () => {
    db.page.findFirst.mockResolvedValue({ title: 'About', slug: 'about', content: 'Text', lastEdit: '2026-10-30' });
    const res = await request(app).get('/api/pages/about');
    expect(res.status).toBe(200);
    expect(db.page.findFirst).toHaveBeenCalledWith({
      where: { slug: 'about', status: 'published' },
      select: { title: true, slug: true, content: true, lastEdit: true },
    });
    expect(res.body.data.content).toBe('Text');
  });
  it('returns 404 for an unpublished or missing page', async () => {
    db.page.findFirst.mockResolvedValue(null);
    expect((await request(app).get('/api/pages/terms')).status).toBe(404);
  });
  it('does not query arbitrary CMS slugs', async () => {
    expect((await request(app).get('/api/pages/internal-notes')).status).toBe(404);
    expect(db.page.findFirst).not.toHaveBeenCalled();
  });
  it('returns a bounded error without internal database details', async () => {
    db.page.findFirst.mockRejectedValue(new Error('private database detail'));
    const res = await request(app).get('/api/pages/contact');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('private database detail');
  });
});
