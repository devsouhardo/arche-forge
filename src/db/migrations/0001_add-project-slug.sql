ALTER TABLE "projects" ADD COLUMN "slug" varchar(255);--> statement-breakpoint
UPDATE "projects" SET "slug" = 'project-' || left("id"::text, 8) WHERE "slug" IS NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_slug_unique" UNIQUE("slug");
