import { Router } from 'express';
import prisma from '../lib/db.js';

const router = Router();
const publicSlugs = new Set(['about', 'contact', 'terms', 'privacy']);

// Only explicitly published informational pages are public. LegalPolicy storage
// has no publication state and must not be treated as a public policy feed.
router.get('/:slug', async (req, res) => {
  if (!publicSlugs.has(req.params.slug)) {
    return res.status(404).json({ error: 'Page not found' });
  }
  try {
    const page = await prisma.page.findFirst({
      where: { slug: req.params.slug, status: 'published' },
      select: { title: true, slug: true, content: true, lastEdit: true },
    });
    if (!page) return res.status(404).json({ error: 'Page not found' });
    return res.json({ data: page });
  } catch {
    return res.status(500).json({ error: 'Unable to load this page' });
  }
});

export default router;
