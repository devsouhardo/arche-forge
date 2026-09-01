import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { eq } from 'drizzle-orm';

import { db } from '../db/client';
import { comments, projects, reports, reportTargetTypeValues } from '../db/schema';
import { requireUser } from '../lib/auth';
import { enforceRateLimit } from '../lib/rateLimit';

const REPORT_WINDOW_MS = 60 * 60 * 1000;
const REPORT_LIMIT = 10;

const reportContentInput = z.object({
  target_type: z.enum(reportTargetTypeValues),
  target_id: z.string().uuid('Target id must be a valid UUID'),
  reason: z.string().trim().min(1, 'Report reason is required'),
});

export const reportContent = defineAction({
  accept: 'json',
  input: reportContentInput,
  handler: async (input, context) => {
    const user = await requireUser(context);
    await enforceRateLimit('reportContent', context, {
      limit: REPORT_LIMIT,
      windowMs: REPORT_WINDOW_MS,
    });

    const target =
      input.target_type === 'project'
        ? await db
            .select({ id: projects.id })
            .from(projects)
            .where(eq(projects.id, input.target_id))
            .limit(1)
        : await db
            .select({ id: comments.id })
            .from(comments)
            .where(eq(comments.id, input.target_id))
            .limit(1);

    if (!target[0]) {
      throw new ActionError({ code: 'NOT_FOUND', message: 'Report target not found' });
    }

    const [report] = await db
      .insert(reports)
      .values({
        targetType: input.target_type,
        targetId: input.target_id,
        reporterId: user.id,
        reason: input.reason,
        status: 'open',
      })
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
      throw new ActionError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Content report could not be created',
      });
    }

    return report;
  },
});
