import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { eq } from 'drizzle-orm';

import { db, dbTx } from '../db/client';
import { commentTargetTypeValues, comments } from '../db/schema';
import { isAdmin, requireUser } from '../lib/auth';
import { recomputeReputation } from '../lib/reputation-recompute';

const commentId = z.string().uuid('Comment id must be a valid UUID');

const postCommentInput = z.object({
  target_type: z.enum(commentTargetTypeValues),
  target_id: z.string().uuid('Target id must be a valid UUID'),
  body: z.string().trim().min(1, 'Comment body is required'),
});

const deleteCommentInput = z.union([commentId, z.object({ id: commentId })]);

export const postComment = defineAction({
  accept: 'json',
  input: postCommentInput,
  handler: async (input, context) => {
    const user = await requireUser(context);

    return await dbTx.transaction(async (tx) => {
      const [comment] = await tx
        .insert(comments)
        .values({
          authorId: user.id,
          targetType: input.target_type,
          targetId: input.target_id,
          body: input.body,
        })
        .returning({
          id: comments.id,
          authorId: comments.authorId,
          targetType: comments.targetType,
          targetId: comments.targetId,
          body: comments.body,
          createdAt: comments.createdAt,
        });

      if (!comment) {
        throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'Comment could not be created' });
      }

      await recomputeReputation(user.id, tx);

      return comment;
    });
  },
});

export const deleteComment = defineAction({
  accept: 'json',
  input: deleteCommentInput,
  handler: async (input, context) => {
    const user = await requireUser(context);
    const id = typeof input === 'string' ? input : input.id;
    const [comment] = await db
      .select({ authorId: comments.authorId })
      .from(comments)
      .where(eq(comments.id, id))
      .limit(1);

    if (!comment) {
      throw new ActionError({ code: 'NOT_FOUND', message: 'Comment not found' });
    }

    if (comment.authorId.toLowerCase() !== user.id.toLowerCase() && !isAdmin(user)) {
      throw new ActionError({
        code: 'FORBIDDEN',
        message: 'Only the comment author or an admin can delete this comment',
      });
    }

    const deleted = await db.delete(comments).where(eq(comments.id, id)).returning({ id: comments.id });
    if (deleted.length === 0) {
      throw new ActionError({ code: 'NOT_FOUND', message: 'Comment not found' });
    }

    await recomputeReputation(comment.authorId);

    return { success: true, id };
  },
});
