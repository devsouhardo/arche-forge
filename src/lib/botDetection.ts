/**
 * Small substring deny list for common crawlers, social-preview fetchers, and
 * uptime/script clients — not an exhaustive bot database, just enough to stop
 * the obvious view-count inflators named in issue #82.
 */
const BOT_USER_AGENTS = [
  'bot',
  'spider',
  'crawl',
  'slurp',
  'facebookexternalhit',
  'whatsapp',
  'telegrambot',
  'discordbot',
  'slackbot',
  'pingdom',
  'uptimerobot',
  'headlesschrome',
  'curl',
  'wget',
];

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  return BOT_USER_AGENTS.some((needle) => ua.includes(needle));
}
