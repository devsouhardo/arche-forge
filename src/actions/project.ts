import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { eq, sql } from 'drizzle-orm';

import { db } from '../db/client';
import { profiles, projectTags, projects, projectStatusValues, tags } from '../db/schema';
import { requireUser } from '../lib/auth';
import { computeReputation } from '../lib/reputation';
import { getReputationCounts } from '../lib/reputation-recompute';

const projectUrl = z
  .string()
  .trim()
  .url('Must be a valid URL')
  .max(2048, 'URL must be 2048 characters or fewer');

const optionalProjectUrl = projectUrl
  .or(z.literal(''))
  .nullish()
  .transform((value) => (value ? value : undefined));

const projectInput = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  description: z.string().trim().min(1, 'Description is required'),
  category: z.string().trim().min(1, 'Category is required').max(64),
  tech_stack: z
    .array(z.string().trim().min(1, 'Tech stack entries cannot be empty').max(64))
    .max(32)
    .default([]),
  external_url: optionalProjectUrl,
  status: z.enum(projectStatusValues),
  logo_url: optionalProjectUrl,
  screenshots: z.array(projectUrl).max(10).default([]),
  tags: z.array(z.string().trim().min(1, 'Tags cannot be empty').max(64)).max(20).default([]),
});

function slugify(value: string): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'project';
}

function createProjectSlug(title: string, id: string): string {
  return `${slugify(title)}-${id.slice(0, 8)}`;
}

export const submitProject = defineAction({
  accept: 'json',
  input: projectInput,
  handler: async (input, context) => {
    const user = await requireUser(context);
    const projectId = crypto.randomUUID();
    const slug = createProjectSlug(input.title, projectId);

    const [project] = await db
      .insert(projects)
      .values({
        id: projectId,
        ownerId: user.id,
        title: input.title,
        slug,
        description: input.description,
        category: input.category,
        techStack: input.tech_stack,
        externalUrl: input.external_url,
        logoUrl: input.logo_url,
        screenshots: input.screenshots,
        status: input.status,
      })
      .returning({ id: projects.id, slug: projects.slug });

    const tagNames = [...new Set(input.tags.map((tag) => tag.toLowerCase()))];
    if (tagNames.length > 0) {
      const projectTagsToInsert = await db
        .insert(tags)
        .values(tagNames.map((name) => ({ name })))
        .onConflictDoUpdate({
          target: tags.name,
          set: { name: sql`excluded.name` },
        })
        .returning({ id: tags.id });

      await db.insert(projectTags).values(
        projectTagsToInsert.map(({ id: tagId }) => ({
          projectId: project.id,
          tagId,
        })),
      );
    }

    const reputationScore = computeReputation(await getReputationCounts(user.id));
    const [profile] = await db
      .update(profiles)
      .set({ reputationScore })
      .where(eq(profiles.userId, user.id))
      .returning({ id: profiles.id });

    if (!profile) {
      throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'Profile reputation could not be updated' });
    }

    return { slug: project.slug };
  },
});
