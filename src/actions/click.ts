import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { eq, sql } from 'drizzle-orm';

import { db } from '../db/client';
import { projects } from '../db/schema';

const trackProjectClickInput = z.object({
  project_id: z.string().uuid('Project id must be a valid UUID'),
});

/** Increment a project's click-through counter without requiring a session. */
export const trackProjectClick = defineAction({
  accept: 'json',
  input: trackProjectClickInput,
  handler: async (input) => {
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
