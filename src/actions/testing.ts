import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { and, eq } from 'drizzle-orm';

import { db, dbTx } from '../db/client';
import { projects, testReports, testRequests } from '../db/schema';
import { requireUser } from '../lib/auth';
import { recomputeReputation } from '../lib/reputation-recompute';

const projectId = z.uuid('Project id must be a valid UUID');
const testRequestId = z.uuid('Test request id must be a valid UUID');

const requestTestingInput = z.object({
  project_id: projectId,
  notes: z.string().trim().nullish(),
});

const closeTestRequestInput = z.union([testRequestId, z.object({ id: testRequestId })]);

const submitTestReportInput = z.object({
  test_request_id: testRequestId,
  summary: z.string().trim().min(1, 'Report summary is required'),
  bugs_found: z.string().trim().min(1, 'Bug or UX details are required'),
});

export const requestTesting = defineAction({
  accept: 'json',
  input: requestTestingInput,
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
        message: 'Only the project owner can request testing',
      });
    }

    const [openRequest] = await db
      .select({ id: testRequests.id })
      .from(testRequests)
      .where(and(eq(testRequests.projectId, input.project_id), eq(testRequests.status, 'open')))
      .limit(1);

    if (openRequest) {
      throw new ActionError({
        code: 'CONFLICT',
        message:
          'This project already has an open testing request. Close it before opening another.',
      });
    }

    const [request] = await db
      .insert(testRequests)
      .values({ projectId: input.project_id, notes: input.notes })
      .returning({
        id: testRequests.id,
        projectId: testRequests.projectId,
        notes: testRequests.notes,
        status: testRequests.status,
        createdAt: testRequests.createdAt,
      });

    if (!request) {
      throw new ActionError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Testing request could not be created',
      });
    }

    return request;
  },
});

export const closeTestRequest = defineAction({
  accept: 'json',
  input: closeTestRequestInput,
  handler: async (input, context) => {
    const user = await requireUser(context);
    const id = typeof input === 'string' ? input : input.id;
    const [request] = await db
      .select({ ownerId: projects.ownerId })
      .from(testRequests)
      .innerJoin(projects, eq(testRequests.projectId, projects.id))
      .where(eq(testRequests.id, id))
      .limit(1);

    if (!request) {
      throw new ActionError({ code: 'NOT_FOUND', message: 'Testing request not found' });
    }

    if (request.ownerId.toLowerCase() !== user.id.toLowerCase()) {
      throw new ActionError({
        code: 'FORBIDDEN',
        message: 'Only the project owner can close testing requests',
      });
    }

    const [closedRequest] = await db
      .update(testRequests)
      .set({ status: 'closed' })
      .where(eq(testRequests.id, id))
      .returning({
        id: testRequests.id,
        projectId: testRequests.projectId,
        notes: testRequests.notes,
        status: testRequests.status,
        createdAt: testRequests.createdAt,
      });

    if (!closedRequest) {
      throw new ActionError({ code: 'NOT_FOUND', message: 'Testing request not found' });
    }

    return closedRequest;
  },
});

export const submitTestReport = defineAction({
  accept: 'json',
  input: submitTestReportInput,
  handler: async (input, context) => {
    const user = await requireUser(context);
    const [request] = await db
      .select({ ownerId: projects.ownerId })
      .from(testRequests)
      .innerJoin(projects, eq(testRequests.projectId, projects.id))
      .where(eq(testRequests.id, input.test_request_id))
      .limit(1);

    if (!request) {
      throw new ActionError({ code: 'NOT_FOUND', message: 'Testing request not found' });
    }

    if (request.ownerId.toLowerCase() === user.id.toLowerCase()) {
      throw new ActionError({
        code: 'FORBIDDEN',
        message: 'Project owners cannot submit reports against their own request',
      });
    }

    return await dbTx.transaction(async (tx) => {
      const [report] = await tx
        .insert(testReports)
        .values({
          testRequestId: input.test_request_id,
          testerId: user.id,
          summary: input.summary,
          bugsFound: input.bugs_found,
        })
        .returning({
          id: testReports.id,
          testRequestId: testReports.testRequestId,
          testerId: testReports.testerId,
          summary: testReports.summary,
          bugsFound: testReports.bugsFound,
          createdAt: testReports.createdAt,
        });

      if (!report) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Test report could not be created',
        });
      }

      await recomputeReputation(user.id, tx);

      return report;
    });
  },
});
