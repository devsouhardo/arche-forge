import { actions } from 'astro:actions';
import { useState } from 'react';

interface FollowButtonProps {
  /** Profile/user uuid to follow. */
  profileId: string;
  /** Set this when the profile belongs to the signed-in user. */
  isOwnProfile: boolean;
  /** Server-rendered follow state for the current user. */
  initialFollowing?: boolean;
  /** Whether a user is signed in; signed-out users are prompted to sign in. */
  signedIn?: boolean;
}

/**
 * Follow/unfollow control for creator profiles.
 *
 * Creator profiles are introduced in issue #21. Keeping the own-profile guard
 * inside this island means it is enforced in the server-rendered output too:
 * callers can always mount this component without briefly exposing a follow
 * control for the current user's profile.
 */
export default function FollowButton({
  profileId,
  isOwnProfile,
  initialFollowing = false,
  signedIn = false,
}: FollowButtonProps) {
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const onClick = async () => {
    if (pending) return;

    if (!signedIn) {
      setMessage('Sign in to follow this creator.');
      return;
    }

    const previous = following;
    setFollowing(!previous);
    setMessage(null);
    setPending(true);

    try {
      const { data, error } = await actions.toggleFollow({ user_id: profileId });

      if (error) {
        setFollowing(previous);
        setMessage(
          error.code === 'UNAUTHORIZED'
            ? 'Your session expired — sign in again to follow this creator.'
            : error.message || 'Could not update your follow. Try again.',
        );
        return;
      }

      setFollowing(data.following);
    } catch {
      setFollowing(previous);
      setMessage('Could not update your follow. Try again.');
    } finally {
      setPending(false);
    }
  };

  if (isOwnProfile) return null;

  return (
    <span className="follow">
      <button
        type="button"
        className="follow-button"
        aria-pressed={following}
        aria-label={following ? 'Unfollow this creator' : 'Follow this creator'}
        data-following={following ? 'true' : 'false'}
        disabled={pending}
        onClick={() => void onClick()}
      >
        <span className="follow-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            aria-hidden="true"
          >
            <circle cx="9" cy="7" r="3" />
            <path d="M3 21v-1a6 6 0 0 1 12 0v1M19 8v6M22 11h-6" strokeLinecap="round" />
          </svg>
        </span>
        {following ? 'Following' : 'Follow'}
      </button>
      {message && (
        <span className="follow-message" role="status">
          {message} {!signedIn && <a href="/sign-in">Sign in</a>}
        </span>
      )}

      <style>{`
        .follow {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-family: var(--font-body);
        }
        .follow-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          border: 1px solid var(--accent);
          border-radius: var(--radius-sm);
          padding: 7px 12px;
          background: transparent;
          color: var(--accent);
          font: inherit;
          font-size: 12px;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          cursor: pointer;
          transition: color 0.12s ease, background-color 0.12s ease;
        }
        .follow-button:hover:not(:disabled),
        .follow-button[data-following='true'] {
          background: var(--accent);
          color: var(--text-on-accent);
        }
        .follow-button:disabled {
          cursor: progress;
          opacity: 0.7;
        }
        .follow-icon {
          display: inline-flex;
          width: 15px;
          height: 15px;
        }
        .follow-icon svg {
          width: 100%;
          height: 100%;
        }
        .follow-message {
          color: var(--text-secondary);
          font-size: 12px;
        }
        .follow-message a { color: var(--accent); }
      `}</style>
    </span>
  );
}
