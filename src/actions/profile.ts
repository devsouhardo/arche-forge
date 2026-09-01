import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { eq } from 'drizzle-orm';

import { db } from '../db/client';
import { profiles } from '../db/schema';
import { requireUser } from '../lib/auth';
import { isUniqueViolation } from '../lib/dbErrors';

const usernameInput = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .pipe(
    z
      .string()
      .min(3, 'Username must be at least 3 characters')
      .max(32, 'Username must be 32 characters or fewer')
      .regex(
        /^[a-z0-9_-]+$/,
        'Username can only contain lowercase letters, numbers, hyphens, and underscores',
      ),
  );

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

const updateProfileInput = z.object({
  username: usernameInput,
  bio: optionalText(500),
  avatar_url: optionalText(2048),
});

export const updateProfile = defineAction({
  accept: 'json',
  input: updateProfileInput,
  handler: async (input, context) => {
    const user = await requireUser(context);

    try {
      const [updated] = await db
        .update(profiles)
        .set({ username: input.username, bio: input.bio, avatarUrl: input.avatar_url })
        .where(eq(profiles.userId, user.id))
        .returning({ username: profiles.username });

      if (!updated) {
        throw new ActionError({ code: 'NOT_FOUND', message: 'Profile not found' });
      }

      return { username: updated.username };
    } catch (error) {
      if (error instanceof ActionError) throw error;
      if (isUniqueViolation(error)) {
        throw new ActionError({ code: 'CONFLICT', message: 'That username is already taken' });
      }
      throw error;
    }
  },
});
