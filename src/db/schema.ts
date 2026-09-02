import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

// `users` is owned by Neon Auth — not defined here. `profiles.userId` and every
// other `*_id` FK that logically points at a user references that external table
// by id (uuid) without a Drizzle-level FK constraint, since Neon Auth's table
// isn't part of this schema.

export const projectStatusValues = [
  'released',
  'beta',
  'wip',
  'seeking_testers',
  'unpublished',
] as const;
export const projectSubmissionStatusValues = [
  'released',
  'beta',
  'wip',
  'seeking_testers',
] as const;
export const testRequestStatusValues = ['open', 'closed'] as const;
export const reportStatusValues = ['open', 'resolved'] as const;
export const commentTargetTypeValues = ['project', 'wip_update'] as const;
export const likeTargetTypeValues = ['project', 'wip_update'] as const;
export const reportTargetTypeValues = ['project', 'comment'] as const;

// Builds a CHECK constraint restricting `column` to `values`, so the DB rejects an
// out-of-range target_type in addition to the ORM/zod layers. Uses sql.raw (not bound
// params) because a CHECK constraint's expression must be a literal, not a placeholder.
function targetTypeCheck(name: string, column: AnyPgColumn, values: readonly string[]) {
  const list = values.map((value) => `'${value}'`).join(', ');
  return check(name, sql`${column} in (${sql.raw(list)})`);
}

export const profiles = pgTable('profiles', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().unique(),
  username: varchar('username', { length: 64 }).notNull().unique(),
  bio: text('bio'),
  avatarUrl: text('avatar_url'),
  reputationScore: integer('reputation_score').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id').notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    slug: varchar('slug', { length: 255 }).notNull().unique(),
    description: text('description').notNull(),
    category: varchar('category', { length: 64 }).notNull(),
    techStack: text('tech_stack').array().notNull().default([]),
    externalUrl: text('external_url'),
    logoUrl: text('logo_url'),
    screenshots: jsonb('screenshots').notNull().default([]),
    status: varchar('status', { length: 32, enum: projectStatusValues }).notNull(),
    isFeatured: boolean('is_featured').notNull().default(false),
    viewCount: integer('view_count').notNull().default(0),
    clickCount: integer('click_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('projects_status_idx').on(table.status),
    index('projects_category_idx').on(table.category),
    check(
      'projects_status_check',
      sql`${table.status} in (${sql.raw(projectStatusValues.map((value) => `'${value}'`).join(', '))})`,
    ),
  ],
);

export const tags = pgTable('tags', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 64 }).notNull().unique(),
});

export const projectTags = pgTable(
  'project_tags',
  {
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.tagId] })],
);

export const comments = pgTable(
  'comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    authorId: uuid('author_id').notNull(),
    targetType: varchar('target_type', { length: 32, enum: commentTargetTypeValues }).notNull(),
    targetId: uuid('target_id').notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('comments_target_idx').on(table.targetType, table.targetId),
    targetTypeCheck('comments_target_type_check', table.targetType, commentTargetTypeValues),
  ],
);

export const likes = pgTable(
  'likes',
  {
    userId: uuid('user_id').notNull(),
    targetType: varchar('target_type', { length: 32, enum: likeTargetTypeValues }).notNull(),
    targetId: uuid('target_id').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.targetType, table.targetId] }),
    targetTypeCheck('likes_target_type_check', table.targetType, likeTargetTypeValues),
  ],
);

export const bookmarks = pgTable(
  'bookmarks',
  {
    userId: uuid('user_id').notNull(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.projectId] })],
);

export const follows = pgTable(
  'follows',
  {
    followerId: uuid('follower_id').notNull(),
    followeeId: uuid('followee_id').notNull(),
  },
  (table) => [primaryKey({ columns: [table.followerId, table.followeeId] })],
);

export const wipUpdates = pgTable('wip_updates', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  progressStage: varchar('progress_stage', { length: 64 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const testRequests = pgTable('test_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  notes: text('notes'),
  status: varchar('status', { length: 32, enum: testRequestStatusValues })
    .notNull()
    .default('open'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const testReports = pgTable('test_reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  testRequestId: uuid('test_request_id')
    .notNull()
    .references(() => testRequests.id, { onDelete: 'cascade' }),
  testerId: uuid('tester_id').notNull(),
  summary: text('summary').notNull(),
  bugsFound: text('bugs_found').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const reports = pgTable(
  'reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    targetType: varchar('target_type', { length: 32, enum: reportTargetTypeValues }).notNull(),
    targetId: uuid('target_id').notNull(),
    reporterId: uuid('reporter_id').notNull(),
    reason: text('reason').notNull(),
    status: varchar('status', { length: 32, enum: reportStatusValues }).notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    targetTypeCheck('reports_target_type_check', table.targetType, reportTargetTypeValues),
  ],
);

// Backs src/lib/rateLimit.ts's fixed-window counter. A row per (key, window) rather than an
// in-process Map so the count is shared across serverless instances.
export const rateLimits = pgTable(
  'rate_limits',
  {
    key: varchar('key', { length: 255 }).notNull(),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
    count: integer('count').notNull().default(1),
  },
  (table) => [primaryKey({ columns: [table.key, table.windowStart] })],
);
