import { defineMiddleware } from 'astro:middleware';

import { getSession, refreshSession } from './lib/auth';

export const onRequest = defineMiddleware(async (context, next) => {
  context.locals.user = (await getSession(context)) ?? (await refreshSession(context));
  return next();
});
