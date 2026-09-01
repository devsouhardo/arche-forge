import { ActionError } from 'astro:actions';
import { count, eq } from 'drizzle-orm';
import type { PgDatabase } from 'drizzle-orm/pg-core';

import { db } from '../db/client';
import type * as schema from '../db/schema';
import { comments, profiles, projects, testReports } from '../db/schema';
import { computeReputation, type ReputationCounts } from './reputation';

// Either the default HTTP db or a dbTx.transaction() callback's tx — both `db` and `tx` satisfy
// this, since the HTTP and pooled drivers only differ in their raw query result shape (erased
// here with `any`), not in the select/update builder API callers actually use.
type Executor = Pick<PgDatabase<any, typeof schema>, 'select' | 'update'>;

/**
 * Reads the three activity counts used by the pure reputation calculator.
 * Each count is queried independently so joins cannot multiply rows from the
 * other activity tables.
 */
export async function getReputationCounts(
  userId: string,
  executor: Executor = db,
): Promise<ReputationCounts> {
  const [projectRows, commentRows, reportRows] = await Promise.all([
    executor.select({ value: count() }).from(projects).where(eq(projects.ownerId, userId)),
    executor.select({ value: count() }).from(comments).where(eq(comments.authorId, userId)),
    executor.select({ value: count() }).from(testReports).where(eq(testReports.testerId, userId)),
  ]);

  return {
    projects_submitted: Number(projectRows[0]?.value ?? 0),
    feedback_given: Number(commentRows[0]?.value ?? 0),
    tests_completed: Number(reportRows[0]?.value ?? 0),
  };
}

/**
 * Recomputes and persists a profile's reputation score from its current
 * activity counts. Callers should invoke this after any write that changes
 * a user's projects, comments, or test reports, for the affected user —
 * not necessarily the caller of the action (e.g. an admin deleting someone
 * else's comment recomputes for the comment's author). Pass a `dbTx.transaction`
 * `tx` when called alongside other writes that must commit or roll back together.
 */
export async function recomputeReputation(
  userId: string,
  executor: Executor = db,
): Promise<number> {
  const reputationScore = computeReputation(await getReputationCounts(userId, executor));
  const [profile] = await executor
    .update(profiles)
    .set({ reputationScore })
    .where(eq(profiles.userId, userId))
    .returning({ id: profiles.id });

  if (!profile) {
    throw new ActionError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Profile reputation could not be updated',
    });
  }

  return reputationScore;
}
