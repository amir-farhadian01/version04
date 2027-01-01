import { Router, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { moderateMessage } from '../lib/chatModeration.js';
import { mediaTypeOfPath, UPLOADED_MEDIA_PATH } from '../lib/mediaPath.js';
import prisma from '../lib/db.js';
import { storiesVisibleTo } from '../lib/storyVisibility.js';
import { authenticate, optionalAuthenticate, AuthRequest } from '../lib/auth.middleware.js';

const router = Router();

/** A story that has ended, was removed, or is not meant for this person answers as if it did not exist. */
const openStory = (id: string, userId: string | undefined) =>
  ({ id, archivedAt: null, expiresAt: { gt: new Date() }, ...storiesVisibleTo(userId) }) satisfies Prisma.StoryWhereInput;

const newStorySchema = z.object({
  mediaUrl: z.string().regex(UPLOADED_MEDIA_PATH, 'Choose a photo or a video'),
  caption: z.string().trim().max(500).optional(),
  visibility: z.enum(['PUBLIC', 'FOLLOWERS_ONLY']).default('PUBLIC'),
});

// POST /api/stories — create a story (24h expiry auto-set)
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  const input = newStorySchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0]?.message ?? 'The story is not valid' });
  // The same rule as for the words of a post: contact details are hidden, and blocked words are not kept.
  const words = input.data.caption ? moderateMessage(input.data.caption) : null;
  if (words?.action === 'block') return res.status(400).json({ error: 'These words cannot be published. Remove contact details and try again.' });
  try {
    const story = await prisma.story.create({
      data: {
        authorId: req.user!.userId,
        mediaUrl: input.data.mediaUrl,
        mediaType: mediaTypeOfPath(input.data.mediaUrl),
        caption: words?.displayText,
        visibility: input.data.visibility,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      select: { id: true, expiresAt: true },
    });
    res.status(201).json(story);
  } catch (err: unknown) {
    console.error(err);
    res.status(500).json({ error: 'The story could not be published' });
  }
});

// GET /api/stories/active — get active (non-expired) stories
router.get('/active', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;

    const where: Prisma.StoryWhereInput = {
      expiresAt: { gt: new Date() },
      archivedAt: null,
      ...storiesVisibleTo(userId),
    };

    const stories = await prisma.story.findMany({
      where,
      include: {
        author: { select: { id: true, displayName: true, avatarUrl: true } },
        _count: { select: { viewers: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // If authenticated, mark which stories the user has viewed
    let viewedStoryIds = new Set<string>();
    if (userId) {
      const viewerRecords = await prisma.storyViewer.findMany({
        where: { userId, storyId: { in: stories.map((s) => s.id) } },
        select: { storyId: true },
      });
      viewedStoryIds = new Set(viewerRecords.map((v) => v.storyId));
    }

    const result = stories.map((story) => ({
      ...story,
      viewed: viewedStoryIds.has(story.id),
    }));

    res.json({ data: result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// GET /api/stories/user/:userId — get active stories for a specific user
router.get('/user/:userId', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const stories = await prisma.story.findMany({
      where: {
        authorId: req.params.userId,
        expiresAt: { gt: new Date() },
        archivedAt: null,
        ...storiesVisibleTo(req.user?.userId),
      },
      include: {
        author: { select: { id: true, displayName: true, avatarUrl: true } },
        _count: { select: { viewers: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ data: stories });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// GET /api/stories/:id — get single story with viewer count
router.get('/:id', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const story = await prisma.story.findFirst({
      where: openStory(req.params.id, req.user?.userId),
      include: {
        author: { select: { id: true, displayName: true, avatarUrl: true } },
        _count: { select: { viewers: true } },
      },
    });

    if (!story) {
      return res.status(404).json({ error: 'Story not found' });
    }

    // Increment view count
    await prisma.story.update({
      where: { id: story.id },
      data: { views: { increment: 1 } },
    });

    res.json({ ...story, views: story.views + 1 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// DELETE /api/stories/:id — delete a story (owner only)
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const story = await prisma.story.findUnique({ where: { id: req.params.id } });
    if (!story) {
      return res.status(404).json({ error: 'Story not found' });
    }
    if (story.authorId !== req.user!.userId) {
      return res.status(403).json({ error: 'Not authorized to delete this story' });
    }

    await prisma.story.update({
      where: { id: req.params.id },
      data: { archivedAt: new Date() },
    });

    res.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

// POST /api/stories/:id/view — mark story as viewed
router.post('/:id/view', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const story = await prisma.story.findFirst({ where: openStory(req.params.id, req.user!.userId) });
    if (!story) {
      return res.status(404).json({ error: 'Story not found' });
    }

    const userId = req.user!.userId;

    // Two views of one story can arrive together: skip the second instead of failing.
    await prisma.storyViewer.createMany({ data: [{ storyId: req.params.id, userId }], skipDuplicates: true });

    res.json({ viewed: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

export default router;
