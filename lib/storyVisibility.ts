import type { Prisma } from '@prisma/client';

/** A story for followers is for its author and the people who follow them; everybody sees a public one. */
export function storiesVisibleTo(userId: string | undefined): Prisma.StoryWhereInput {
  if (!userId) return { visibility: 'PUBLIC' };
  return {
    OR: [
      { visibility: 'PUBLIC' },
      { authorId: userId },
      { author: { followers: { some: { followerId: userId } } } },
    ],
  };
}
