import assert from 'node:assert/strict';

import { isBotUserAgent } from './botDetection.ts';

assert.equal(
  isBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'),
  true,
);
assert.equal(isBotUserAgent('facebookexternalhit/1.1'), true);
assert.equal(isBotUserAgent('curl/8.4.0'), true);
assert.equal(
  isBotUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
  ),
  false,
);
assert.equal(isBotUserAgent(null), false);
assert.equal(isBotUserAgent(undefined), false);

console.log('Bot user-agent self-check passed');
