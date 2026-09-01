import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { and, eq } from 'drizzle-orm';

import { db } from '../db/client';
import { follows } from '../db/schema';
import { requireUser } from '../lib/auth';

const followInput = z.object({
  user_id: z.string().uuid('User id must be a valid UUID'),
});

function rejectSelfFollow(followerId: string, followeeId: string) {
  if (followerId.toLowerCase() === followeeId.toLowerCase()) {
    throw new ActionError({ code: 'BAD_REQUEST', message: 'You cannot follow yourself' });
  }
}

function followTarget(followerId: string, followeeId: string) {
  return and(eq(follows.followerId, followerId), eq(follows.followeeId, followeeId));
}

export const followUser = defineAction({
  accept: 'json',
  input: followInput,
  handler: async (input, context) => {
    const user = await requireUser(context);
    rejectSelfFollow(user.id, input.user_id);

    await db
      .insert(follows)
      .values({ followerId: user.id, followeeId: input.user_id })
      .onConflictDoNothing();

    return { following: true };
  },
});

export const unfollowUser = defineAction({
  accept: 'json',
  input: followInput,
  handler: async (input, context) => {
    const user = await requireUser(context);

    await db.delete(follows).where(followTarget(user.id, input.user_id));

    return { following: false };
  },
});

export const toggleFollow = defineAction({
  accept: 'json',
  input: followInput,
  handler: async (input, context) => {
    const user = await requireUser(context);
    rejectSelfFollow(user.id, input.user_id);

    const inserted = await db
      .insert(follows)
      .values({ followerId: user.id, followeeId: input.user_id })
      .onConflictDoNothing()
      .returning({ followerId: follows.followerId });

    let following = inserted.length > 0;
    if (!following) {
      const deleted = await db
        .delete(follows)
        .where(followTarget(user.id, input.user_id))
        .returning({ followerId: follows.followerId });
      following = deleted.length === 0;
    }

    return { following };
  },
});
