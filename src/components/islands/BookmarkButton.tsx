import { actions } from 'astro:actions';
import { useState } from 'react';

interface BookmarkButtonProps {
  /** Project uuid — the bookmark target. */
  projectId: string;
  /** Server-rendered state for the current user. */
  initialBookmarked: boolean;
  /** Whether a user is signed in; signed-out users are prompted to sign in. */
  signedIn: boolean;
  /** Render the compact icon-only treatment used in project cards. */
  compact?: boolean;
}

/**
 * Toggle a project's bookmark with an optimistic UI update.
 *
 * The initial state is rendered by the server from the bookmarks table, so a
 * bookmarked project remains marked after a full page reload. The action's
 * response is authoritative and reconciles the optimistic state.
 */
export default function BookmarkButton({
  projectId,
  initialBookmarked,
  signedIn,
  compact = false,
}: BookmarkButtonProps) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const onClick = async () => {
    if (pending) return;

    if (!signedIn) {
      setMessage('Sign in to bookmark this project.');
      return;
    }

    const previous = bookmarked;
    setBookmarked(!previous);
    setMessage(null);
    setPending(true);

    try {
      const { data, error } = await actions.toggleBookmark({ project_id: projectId });

      if (error) {
        setBookmarked(previous);
        setMessage(
          error.code === 'UNAUTHORIZED'
            ? 'Your session expired — sign in again to bookmark this project.'
            : error.message || 'Could not update your bookmark. Try again.',
        );
        return;
      }

      setBookmarked(data.bookmarked);
    } catch {
      setBookmarked(previous);
      setMessage('Could not update your bookmark. Try again.');
    } finally {
      setPending(false);
    }
  };

  return (
    <span className={`bookmark ${compact ? 'bookmark-compact' : ''}`}>
      <button
        type="button"
        className="bookmark-button"
        aria-pressed={bookmarked}
        aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark this project'}
        data-bookmarked={bookmarked ? 'true' : 'false'}
        disabled={pending}
        onClick={() => void onClick()}
      >
        <span className="bookmark-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill={bookmarked ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={1.5}
            aria-hidden="true"
          >
            <path
              d="M6 3.5A1.5 1.5 0 0 1 7.5 2h9A1.5 1.5 0 0 1 18 3.5V22l-6-3.5L6 22V3.5Z"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        {!compact && <span>{bookmarked ? 'Bookmarked' : 'Bookmark'}</span>}
      </button>
      {message && (
        <span className="bookmark-message" role="status">
          {message} {!signedIn && <a href="/sign-in">Sign in</a>}
        </span>
      )}

      <style>{`
        .bookmark {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-family: var(--font-body);
        }
        .bookmark-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          padding: 6px 10px;
          background: transparent;
          color: var(--text-secondary);
          font: inherit;
          font-size: 12px;
          letter-spacing: 0.04em;
          cursor: pointer;
          transition: color 0.12s ease, border-color 0.12s ease;
        }
        .bookmark-button:hover:not(:disabled),
        .bookmark-button[data-bookmarked='true'] {
          border-color: var(--accent);
          color: var(--accent);
        }
        .bookmark-button:disabled {
          cursor: progress;
          opacity: 0.7;
        }
        .bookmark-icon {
          display: inline-flex;
          width: 15px;
          height: 15px;
        }
        .bookmark-icon svg {
          width: 100%;
          height: 100%;
        }
        .bookmark-message {
          color: var(--text-secondary);
          font-size: 12px;
        }
        .bookmark-message a { color: var(--accent); }
        .bookmark-compact .bookmark-button {
          width: 30px;
          height: 30px;
          padding: 0;
        }
      `}</style>
    </span>
  );
}
