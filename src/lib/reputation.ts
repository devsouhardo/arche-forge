/**
 * Counts used to calculate a profile's score. Callers should populate these
 * from the profile's owned projects, authored comments, and completed reports.
 */
export interface ReputationCounts {
  projects_submitted: number;
  feedback_given: number;
  tests_completed: number;
}

// These weights are part of the MVP scoring formula and intentionally are not configuration.
const PROJECT_SUBMITTED_WEIGHT = 10;
const FEEDBACK_GIVEN_WEIGHT = 2;
const TEST_COMPLETED_WEIGHT = 5;

/**
 * Computes a profile's reputation from counts gathered for its profile ID.
 *
 * projects_submitted = count of projects owned by the profile
 * feedback_given = count of comments authored by the profile
 * tests_completed = count of test reports authored by the profile
 */
export function computeReputation({
  projects_submitted,
  feedback_given,
  tests_completed,
}: ReputationCounts): number {
  return (
    projects_submitted * PROJECT_SUBMITTED_WEIGHT +
    feedback_given * FEEDBACK_GIVEN_WEIGHT +
    tests_completed * TEST_COMPLETED_WEIGHT
  );
}
