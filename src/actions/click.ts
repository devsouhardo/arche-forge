import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { eq, sql } from 'drizzle-orm';

import { db } from '../db/client';
import { projects } from '../db/schema';
import { enforceRateLimit } from '../lib/rateLimit';

const trackProjectClickInput = z.object({
  project_id: z.string().uuid('Project id must be a valid UUID'),
});

const CLICK_WINDOW_MS = 60 * 60 * 1000;

/**
 * Increment a project's click-through counter without requiring a session. Rate-limited to
 * 1 per project per IP per hour, which both throttles abuse and dedupes repeat clicks — a
 * second call within the window throws TOO_MANY_REQUESTS instead of incrementing again.
 */
export const trackProjectClick = defineAction({
  accept: 'json',
  input: trackProjectClickInput,
  handler: async (input, context) => {
    await enforceRateLimit(`trackProjectClick:${input.project_id}`, context, {
      limit: 1,
      windowMs: CLICK_WINDOW_MS,
    });

    const [project] = await db
      .update(projects)
      .set({ clickCount: sql`${projects.clickCount} + 1` })
      .where(eq(projects.id, input.project_id))
      .returning({ id: projects.id, clickCount: projects.clickCount });

    if (!project) {
      throw new ActionError({ code: 'NOT_FOUND', message: 'Project not found' });
    }

    return project;
  },
});
