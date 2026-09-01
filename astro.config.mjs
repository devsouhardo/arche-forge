// @ts-check
import 'dotenv/config';

import { defineConfig } from 'astro/config';

import { neon } from '@neondatabase/serverless';
import vercel from '@astrojs/vercel';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { CATEGORIES } from './src/lib/categories';

const site = 'https://arche-forge-chi.vercel.app';
const categoryPages = CATEGORIES.map(({ slug }) => `${site}/category/${slug}`);
const customSitemapPages = [...categoryPages];

/**
 * Dynamic routes are server-rendered, so Astro cannot discover their concrete
 * paths during its normal build route collection. Read project slugs at build
 * time and hand those URLs to the sitemap integration as custom pages.
 *
 * The build still works without a local database (for example, in a fresh
 * checkout); deployments with DATABASE_URL get the complete project list.
 */
async function projectPagesForBuild() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return [];

  try {
    const sql = neon(databaseUrl);
    const rows = await sql`SELECT slug FROM projects ORDER BY slug`;
    return rows
      .map((row) =>
        typeof row.slug === 'string' ? `${site}/projects/${encodeURIComponent(row.slug)}` : null,
      )
      .filter((url) => url !== null);
  } catch (error) {
    console.warn('[sitemap] Could not load project slugs; continuing with static pages.', error);
    return [];
  }
}

/** @type {import('astro').AstroIntegration} */
const projectSitemapPages = {
  name: 'arche-forge-project-sitemap-pages',
  hooks: {
    'astro:config:setup': async ({ command }) => {
      if (command !== 'build') return;
      customSitemapPages.push(...(await projectPagesForBuild()));
    },
  },
};

// https://astro.build/config
export default defineConfig({
  site,
  output: 'server',
  trailingSlash: 'never',
  adapter: vercel(),
  integrations: [
    react(),
    projectSitemapPages,
    sitemap({ customPages: customSitemapPages }),
  ],
  security: {
    // Leave room for multipart overhead while allowing the action's 5 MB image limit.
    actionBodySizeLimit: 6 * 1024 * 1024,
  },
});
