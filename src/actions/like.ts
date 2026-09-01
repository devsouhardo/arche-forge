import { defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { and, eq, sql } from 'drizzle-orm';

import { db } from '../db/client';
import { likes, likeTargetTypeValues } from '../db/schema';
import { requireUser } from '../lib/auth';

const toggleLikeInput = z.object({
  target_type: z.enum(likeTargetTypeValues),
  target_id: z.string().uuid('Target id must be a valid UUID'),
});

export const toggleLike = defineAction({
  accept: 'json',
  input: toggleLikeInput,
  handler: async (input, context) => {
    const user = await requireUser(context);
    const target = and(
      eq(likes.userId, user.id),
      eq(likes.targetType, input.target_type),
      eq(likes.targetId, input.target_id),
    );

    const inserted = await db
      .insert(likes)
      .values({
        userId: user.id,
        targetType: input.target_type,
        targetId: input.target_id,
      })
      .onConflictDoNothing()
      .returning({ userId: likes.userId });

    let liked = inserted.length > 0;
    if (!liked) {
      const deleted = await db.delete(likes).where(target).returning({ userId: likes.userId });
      liked = deleted.length === 0;
    }

    const [result] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(likes)
      .where(and(eq(likes.targetType, input.target_type), eq(likes.targetId, input.target_id)));

    return { liked, count: result?.count ?? 0 };
  },
});
