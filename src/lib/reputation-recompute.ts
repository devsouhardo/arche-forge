import { count, eq } from 'drizzle-orm';

import { db } from '../db/client';
import { comments, projects, testReports } from '../db/schema';
import type { ReputationCounts } from './reputation';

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
