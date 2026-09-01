import { actions } from 'astro:actions';
import { useState } from 'react';

interface CloseTestRequestButtonProps {
  /** UUID of the test request to close. */
  testRequestId: string;
}

/**
 * Owner-only control for closing a test request.
 *
 * The page mounts this island only for the project owner. The action remains
 * the authoritative authorization boundary, and a reload reflects the closed
 * status plus the now-hidden tester form.
 */
export default function CloseTestRequestButton({ testRequestId }: CloseTestRequestButtonProps) {
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const closeRequest = async () => {
    if (closing) return;

    setClosing(true);
    setError(null);

    try {
      const { error: actionError } = await actions.closeTestRequest({ id: testRequestId });

      if (actionError) {
        setError(
          actionError.code === 'UNAUTHORIZED'
            ? 'Your session expired — sign in again to close this request.'
            : actionError.message || 'Could not close the testing request. Try again.',
        );
        return;
      }

      window.location.reload();
    } catch {
      setError('Could not close the testing request. Try again.');
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className="ctr">
      <button
        type="button"
        className="ctr-button"
        disabled={closing}
        onClick={() => void closeRequest()}
      >
        {closing ? 'CLOSING…' : 'CLOSE REQUEST'}
      </button>
      {error && (
        <p className="ctr-error" role="alert">
          {error}
        </p>
      )}

      <style>{`
        .ctr {
          font-family: var(--font-body);
        }
        .ctr-button {
          border: 1px solid var(--accent);
          border-radius: var(--radius);
          padding: 10px 16px;
          background: transparent;
          color: var(--accent);
          font: inherit;
          font-size: 12px;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          cursor: pointer;
        }
        .ctr-button:hover:not(:disabled) {
          background: var(--accent);
          color: var(--text-on-accent);
        }
        .ctr-button:disabled {
          cursor: progress;
          opacity: 0.7;
        }
        .ctr-error {
          margin: 8px 0 0;
          color: var(--accent);
          font-size: 12px;
          line-height: 1.5;
        }
      `}</style>
    </div>
  );
}
