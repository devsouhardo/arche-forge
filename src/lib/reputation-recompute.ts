import { ActionError } from 'astro:actions';
import { count, eq } from 'drizzle-orm';

import { db } from '../db/client';
import { comments, profiles, projects, testReports } from '../db/schema';
import { computeReputation, type ReputationCounts } from './reputation';

/**
 * Reads the three activity counts used by the pure reputation calculator.
 * Each count is queried independently so joins cannot multiply rows from the
 * other activity tables.
 */
export async function getReputationCounts(userId: string): Promise<ReputationCounts> {
  const [projectRows, commentRows, reportRows] = await Promise.all([
    db.select({ value: count() }).from(projects).where(eq(projects.ownerId, userId)),
    db.select({ value: count() }).from(comments).where(eq(comments.authorId, userId)),
    db.select({ value: count() }).from(testReports).where(eq(testReports.testerId, userId)),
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
 * else's comment recomputes for the comment's author).
 */
export async function recomputeReputation(userId: string): Promise<number> {
  const reputationScore = computeReputation(await getReputationCounts(userId));
  const [profile] = await db
    .update(profiles)
    .set({ reputationScore })
    .where(eq(profiles.userId, userId))
    .returning({ id: profiles.id });

  if (!profile) {
    throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'Profile reputation could not be updated' });
  }

  return reputationScore;
}
