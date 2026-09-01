import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { eq } from 'drizzle-orm';

import { db } from '../db/client';
import { projectStatusValues, projects, reports } from '../db/schema';
import { requireAdmin } from '../lib/auth';

const projectId = z.string().uuid('Project id must be a valid UUID');
const reportId = z.string().uuid('Report id must be a valid UUID');

const adminFlagProjectInput = z.object({
  project_id: projectId,
  status: z.enum(projectStatusValues),
  is_featured: z.boolean(),
});

const resolveReportInput = z.union([reportId, z.object({ id: reportId })]);

export const adminFlagProject = defineAction({
  accept: 'json',
  input: adminFlagProjectInput,
  handler: async (input, context) => {
    await requireAdmin(context);

    const [project] = await db
      .update(projects)
      .set({ status: input.status, isFeatured: input.is_featured })
      .where(eq(projects.id, input.project_id))
      .returning({
        id: projects.id,
        slug: projects.slug,
        status: projects.status,
        isFeatured: projects.isFeatured,
      });

    if (!project) {
      throw new ActionError({ code: 'NOT_FOUND', message: 'Project not found' });
    }

    return project;
  },
});

export const resolveReport = defineAction({
  accept: 'json',
  input: resolveReportInput,
  handler: async (input, context) => {
    await requireAdmin(context);
    const id = typeof input === 'string' ? input : input.id;

    const [report] = await db
      .update(reports)
      .set({ status: 'resolved' })
      .where(eq(reports.id, id))
      .returning({
        id: reports.id,
        targetType: reports.targetType,
        targetId: reports.targetId,
        reporterId: reports.reporterId,
        reason: reports.reason,
        status: reports.status,
        createdAt: reports.createdAt,
      });

    if (!report) {
      throw new ActionError({ code: 'NOT_FOUND', message: 'Report not found' });
    }

    return report;
  },
});
