// @ts-check
import { defineConfig } from 'astro/config';

import vercel from '@astrojs/vercel';
import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: vercel(),
  integrations: [react()],
  security: {
    // Leave room for multipart overhead while allowing the action's 5 MB image limit.
    actionBodySizeLimit: 6 * 1024 * 1024,
  },
});
