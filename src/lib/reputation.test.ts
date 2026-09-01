import assert from 'node:assert/strict';

import { computeReputation } from './reputation.ts';

const counts = {
  projects_submitted: 3,
  feedback_given: 4,
  tests_completed: 2,
};

assert.equal(computeReputation(counts), 48);
console.log('Reputation self-check passed: 3 * 10 + 4 * 2 + 2 * 5 = 48');
