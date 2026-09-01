import { actions } from 'astro:actions';
import { useState } from 'react';

/**
 * LikeButton island (issue #18).
 *
 * Icon + count for a project. Clicking calls `actions.toggleLike` with an
 * OPTIMISTIC update: the icon/count flip immediately, then reconcile from the
 * action's `{ liked, count }` response (or roll back if it errored).
 *
 * Signed-out visitors see the current count but the control is inert — clicking
 * surfaces a prompt to sign in rather than firing the action (which would throw
 * `UNAUTHORIZED`).
 *
 * Styling mirrors the `.astro` UI-kit primitives (StatBadge inline variant) and
 * `tokens.css` custom properties; the primitives are Astro components and can't
 * be imported into a React island, so the relevant rules are reproduced in the
 * scoped <style> block below.
 */

interface LikeButtonProps {
  /** Project uuid — the like target (`target_type: 'project'`). */
  projectId: string;
  /** Server-rendered like count for this project. */
  initialCount: number;
  /** Whether the current user has already liked this project. */
  initialLiked: boolean;
  /** Whether a user is signed in; when false the control only prompts sign-in. */
  signedIn: boolean;
}

export default function LikeButton({
  projectId,
  initialCount,
  initialLiked,
  signedIn,
}: LikeButtonProps) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const onClick = async () => {
    if (pending) return;

    if (!signedIn) {
      setMessage('Sign in to like this project.');
      return;
    }

    // --- Optimistic update -------------------------------------------------
    const prevLiked = liked;
    const prevCount = count;
    const nextLiked = !prevLiked;
    setLiked(nextLiked);
    setCount(prevCount + (nextLiked ? 1 : -1));
    setMessage(null);
    setPending(true);

    try {
      const { data, error } = await actions.toggleLike({
        target_type: 'project',
        target_id: projectId,
      });

      if (error) {
        // --- Roll back -----------------------------------------------------
        setLiked(prevLiked);
        setCount(prevCount);
        setMessage(
          error.code === 'UNAUTHORIZED'
            ? 'Your session expired — sign in again to like this project.'
            : error.message || 'Could not update your like. Try again.',
        );
        return;
      }

      // --- Reconcile with the authoritative server state -----------------
      setLiked(data.liked);
      setCount(data.count);
    } catch {
      setLiked(prevLiked);
      setCount(prevCount);
      setMessage('Could not update your like. Try again.');
    } finally {
      setPending(false);
    }
  };

  return (
    <span className="lb">
      <button
        type="button"
        className="lb-btn"
        aria-pressed={liked}
        aria-label={`${liked ? 'Unlike' : 'Like'} this project (${count} ${count === 1 ? 'like' : 'likes'})`}
        data-liked={liked ? 'true' : 'false'}
        disabled={pending}
        onClick={() => void onClick()}
      >
        <span className="lb-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            style={{ width: '100%', height: '100%' }}
            fill={liked ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={1.5}
            aria-hidden="true"
          >
            <path
              d="M12 2l2.9 6.5 7.1.6-5.4 4.7 1.6 7-6.2-3.8-6.2 3.8 1.6-7-5.4-4.7 7.1-.6z"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className="lb-count">{count}</span>
      </button>
      {message && (
        <span className="lb-message" role="status">
          {message} {!signedIn && <a href="/sign-in">Sign in</a>}
        </span>
      )}

      <style>{`
        .lb {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-family: var(--font-body);
        }
        .lb-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: none;
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          color: var(--text-secondary);
          font-family: var(--font-body);
          font-size: 13px;
          padding: 5px 10px;
          cursor: pointer;
          transition: color 0.12s ease, border-color 0.12s ease;
        }
        .lb-btn:hover:not(:disabled) {
          color: var(--accent);
          border-color: var(--accent);
        }
        .lb-btn[data-liked='true'] {
          color: var(--accent);
          border-color: var(--accent);
        }
        .lb-btn:disabled {
          cursor: progress;
          opacity: 0.7;
        }
        .lb-icon {
          display: inline-flex;
          width: 15px;
          height: 15px;
        }
        .lb-count {
          font-size: 13px;
          line-height: 1;
        }
        .lb-message {
          color: var(--text-secondary);
          font-size: 12px;
        }
        .lb-message a {
          color: var(--accent);
        }
      `}</style>
    </span>
  );
}
