import { defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { and, eq } from 'drizzle-orm';

import { db } from '../db/client';
import { bookmarks } from '../db/schema';
import { requireUser } from '../lib/auth';

const toggleBookmarkInput = z.object({
  project_id: z.string().uuid('Project id must be a valid UUID'),
});

export const toggleBookmark = defineAction({
  accept: 'json',
  input: toggleBookmarkInput,
  handler: async (input, context) => {
    const user = await requireUser(context);
    const target = and(eq(bookmarks.userId, user.id), eq(bookmarks.projectId, input.project_id));

    const inserted = await db
      .insert(bookmarks)
      .values({ userId: user.id, projectId: input.project_id })
      .onConflictDoNothing()
      .returning({ userId: bookmarks.userId });

    let bookmarked = inserted.length > 0;
    if (!bookmarked) {
      const deleted = await db
        .delete(bookmarks)
        .where(target)
        .returning({ userId: bookmarks.userId });
      bookmarked = deleted.length === 0;
    }

    return { bookmarked };
  },
});
