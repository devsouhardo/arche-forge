import { defineMiddleware } from 'astro:middleware';

import { db } from './db/client';
import { profiles } from './db/schema';
import { getSession, refreshSession } from './lib/auth';

export const onRequest = defineMiddleware(async (context, next) => {
  const user = (await getSession(context)) ?? (await refreshSession(context));
  context.locals.user = user;

  if (user) {
    await db
      .insert(profiles)
      .values({ userId: user.id, username: user.id })
      .onConflictDoNothing({ target: profiles.userId });
  }

  return next();
});
