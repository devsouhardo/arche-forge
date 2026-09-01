import { useState } from 'react';
import { actions, isInputError } from 'astro:actions';

/**
 * CommentThread island (issue #18).
 *
 * Lists the existing comments for a target and — for signed-in users — a post
 * form wired to `actions.postComment`. A freshly posted comment is appended to
 * local state from the action's return value, so it shows up WITHOUT a full page
 * reload. Each comment the signed-in user authored gets a delete affordance
 * wired to `actions.deleteComment` (optimistic removal, rolled back on error).
 *
 * Signed-out visitors see the thread read-only with a prompt to sign in.
 *
 * Comment authors: there is no `users` table — `comments.authorId` is a bare
 * uuid. The server joins `profiles` for a username/avatar and falls back to a
 * truncated id, then passes the resolved `authorName` in as a prop.
 *
 * Styling mirrors the `.astro` UI-kit primitives and `tokens.css` custom
 * properties, reproduced in the scoped <style> block below (Astro components
 * can't be imported into a React island).
 */

export interface CommentItem {
  id: string;
  authorId: string;
  /** Resolved display name: profile username, or a truncated id fallback. */
  authorName: string;
  avatarUrl: string | null;
  body: string;
  /** ISO 8601 timestamp. */
  createdAt: string;
}

interface CommentThreadProps {
  /** Polymorphic comment target type. Defaults to a project for M2 callers. */
  targetType?: 'project' | 'wip_update';
  /** UUID of the comment target. */
  targetId?: string;
  /** Legacy project-thread alias; prefer `targetId` for new callers. */
  projectId?: string;
  /** Signed-in user's id, or null when signed out. Drives the delete affordance. */
  currentUserId: string | null;
  /** Signed-in user's resolved display name, for optimistic append of new comments. */
  currentUserName: string | null;
  /** Server-rendered comments, newest first. */
  initialComments: CommentItem[];
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function initialOf(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

export default function CommentThread({
  targetType = 'project',
  targetId,
  projectId,
  currentUserId,
  currentUserName,
  initialComments,
}: CommentThreadProps) {
  const commentTargetId = targetId ?? projectId;

  if (!commentTargetId) {
    throw new Error('CommentThread requires a targetId');
  }

  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const signedIn = currentUserId !== null;

  const submit = async () => {
    if (submitting) return;

    const body = draft.trim();
    if (!body) {
      setFormError('Write something before posting.');
      return;
    }

    setFormError(null);
    setSubmitting(true);

    try {
      const { data, error } = await actions.postComment({
        target_type: targetType,
        target_id: commentTargetId,
        body,
      });

      if (error) {
        if (isInputError(error)) {
          const messages = Object.values(error.fields)
            .flat()
            .filter((m): m is string => Boolean(m));
          setFormError(messages.join('. ') || 'Please check your comment and try again.');
        } else if (error.code === 'UNAUTHORIZED') {
          setFormError('Your session expired — sign in again to comment.');
        } else {
          setFormError(error.message || 'Could not post your comment. Try again.');
        }
        return;
      }

      // Append from the action's return value — no page reload.
      const posted: CommentItem = {
        id: data.id,
        authorId: data.authorId,
        authorName: currentUserName ?? `${data.authorId.slice(0, 8)}…`,
        avatarUrl: null,
        body: data.body,
        createdAt: new Date(data.createdAt).toISOString(),
      };
      setComments((prev) => [posted, ...prev]);
      setDraft('');
    } catch {
      setFormError('Could not post your comment. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id: string) => {
    if (deletingId) return;

    setRowError(null);
    setDeletingId(id);

    // Optimistic removal; keep a copy to restore on failure.
    const snapshot = comments;
    setComments((prev) => prev.filter((c) => c.id !== id));

    try {
      const { error } = await actions.deleteComment(id);
      if (error) {
        setComments(snapshot);
        setRowError(
          error.code === 'UNAUTHORIZED'
            ? 'Your session expired — sign in again to delete this comment.'
            : error.message || 'Could not delete that comment. Try again.',
        );
      }
    } catch {
      setComments(snapshot);
      setRowError('Could not delete that comment. Try again.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="ct">
      <h2 className="ct-heading">
        DISCUSSION <span className="ct-count">({comments.length})</span>
      </h2>

      {signedIn ? (
        <form
          className="ct-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <textarea
            className="ct-input"
            rows={3}
            value={draft}
            placeholder="Add a comment…"
            maxLength={5000}
            onChange={(e) => setDraft(e.target.value)}
          />
          {formError && (
            <p className="ct-error" role="alert">
              {formError}
            </p>
          )}
          <div className="ct-form-actions">
            <button type="submit" className="ct-btn" disabled={submitting}>
              {submitting ? 'Posting…' : 'Post Comment'}
            </button>
          </div>
        </form>
      ) : (
        <p className="ct-signin">
          <a href="/sign-in">Sign in</a> to join the discussion.
        </p>
      )}

      {rowError && (
        <p className="ct-error" role="alert">
          {rowError}
        </p>
      )}

      {comments.length === 0 ? (
        <p className="ct-empty">No comments yet. Be the first to say something.</p>
      ) : (
        <ul className="ct-list">
          {comments.map((comment) => {
            const mine =
              currentUserId !== null &&
              comment.authorId.toLowerCase() === currentUserId.toLowerCase();
            return (
              <li key={comment.id} className="ct-item">
                <div className="ct-avatar" aria-hidden="true">
                  {comment.avatarUrl ? (
                    <img src={comment.avatarUrl} alt="" />
                  ) : (
                    <span>{initialOf(comment.authorName)}</span>
                  )}
                </div>
                <div className="ct-body">
                  <div className="ct-meta">
                    <span className="ct-author">{comment.authorName}</span>
                    <span className="ct-time">{formatTimestamp(comment.createdAt)}</span>
                    {mine && (
                      <button
                        type="button"
                        className="ct-delete"
                        disabled={deletingId === comment.id}
                        onClick={() => void remove(comment.id)}
                      >
                        {deletingId === comment.id ? 'Deleting…' : 'Delete'}
                      </button>
                    )}
                  </div>
                  <p className="ct-text">{comment.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <style>{`
        .ct { font-family: var(--font-body); }
        .ct-heading {
          font-family: var(--font-display);
          font-size: 13px;
          letter-spacing: 0.04em;
          color: var(--text-primary);
          margin: 0 0 16px;
        }
        .ct-count { color: var(--text-secondary); }
        .ct-form {
          background-color: var(--surface);
          border: 1px solid var(--surface-border);
          border-radius: var(--radius);
          padding: 16px;
          margin-bottom: 24px;
        }
        .ct-input {
          width: 100%;
          background: var(--bg);
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          color: var(--text-primary);
          font-family: var(--font-body);
          font-size: 14px;
          padding: 9px 11px;
          resize: vertical;
          min-height: 68px;
        }
        .ct-input:focus {
          outline: none;
          border-color: var(--accent);
        }
        .ct-form-actions {
          margin-top: 12px;
        }
        .ct-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background-color: var(--accent);
          border: none;
          border-radius: var(--radius);
          color: var(--text-on-accent);
          font-family: var(--font-body);
          font-size: 13px;
          font-weight: 500;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          padding: 9px 18px;
          cursor: pointer;
        }
        .ct-btn:hover:not(:disabled) { background-color: var(--accent-hover); }
        .ct-btn:disabled { opacity: 0.6; cursor: progress; }
        .ct-signin {
          color: var(--text-secondary);
          font-size: 14px;
          margin: 0 0 24px;
        }
        .ct-signin a { color: var(--accent); }
        .ct-empty {
          color: var(--text-secondary);
          font-size: 14px;
          margin: 0;
        }
        .ct-error { color: var(--accent); font-size: 13px; margin: 10px 0 0; }
        .ct-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .ct-item {
          display: flex;
          gap: 12px;
        }
        .ct-avatar {
          width: 32px;
          height: 32px;
          border-radius: var(--radius-sm);
          background-color: var(--surface);
          border: 1px solid var(--surface-border);
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          color: var(--text-secondary);
          font-size: 13px;
        }
        .ct-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .ct-body { min-width: 0; flex: 1; }
        .ct-meta {
          display: flex;
          align-items: baseline;
          flex-wrap: wrap;
          gap: 10px;
        }
        .ct-author {
          color: var(--text-primary);
          font-size: 13px;
          font-weight: 500;
          overflow-wrap: anywhere;
        }
        .ct-time { color: var(--text-secondary); font-size: 12px; }
        .ct-delete {
          background: none;
          border: none;
          color: var(--text-secondary);
          font-family: var(--font-body);
          font-size: 12px;
          padding: 0;
          cursor: pointer;
          text-decoration: underline;
        }
        .ct-delete:hover:not(:disabled) { color: var(--accent); }
        .ct-delete:disabled { cursor: progress; opacity: 0.6; }
        .ct-text {
          color: var(--text-primary);
          font-size: 14px;
          line-height: 1.6;
          margin: 6px 0 0;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }
      `}</style>
    </div>
  );
}
