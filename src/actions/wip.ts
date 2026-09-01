import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { eq } from 'drizzle-orm';

import { db } from '../db/client';
import { projects, wipUpdates } from '../db/schema';
import { requireUser } from '../lib/auth';

const postWipUpdateInput = z.object({
  project_id: z.string().uuid('Project id must be a valid UUID'),
  body: z.string().trim().min(1, 'Update body is required'),
  progress_stage: z
    .string()
    .trim()
    .min(1, 'Progress stage is required')
    .max(64, 'Progress stage must be 64 characters or fewer'),
});

export const postWipUpdate = defineAction({
  accept: 'json',
  input: postWipUpdateInput,
  handler: async (input, context) => {
    const user = await requireUser(context);
    const [project] = await db
      .select({ ownerId: projects.ownerId })
      .from(projects)
      .where(eq(projects.id, input.project_id))
      .limit(1);

    if (!project) {
      throw new ActionError({ code: 'NOT_FOUND', message: 'Project not found' });
    }

    if (project.ownerId.toLowerCase() !== user.id.toLowerCase()) {
      throw new ActionError({
        code: 'FORBIDDEN',
        message: 'Only the project owner can post WIP updates',
      });
    }

    const [update] = await db
      .insert(wipUpdates)
      .values({
        projectId: input.project_id,
        body: input.body,
        progressStage: input.progress_stage,
      })
      .returning({
        id: wipUpdates.id,
        projectId: wipUpdates.projectId,
        body: wipUpdates.body,
        progressStage: wipUpdates.progressStage,
        createdAt: wipUpdates.createdAt,
      });

    if (!update) {
      throw new ActionError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'WIP update could not be created',
      });
    }

    return update;
  },
});
