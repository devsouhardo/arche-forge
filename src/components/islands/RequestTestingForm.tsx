import { actions, isInputError } from 'astro:actions';
import { useState } from 'react';

import CloseTestRequestButton from './CloseTestRequestButton.tsx';

interface RequestTestingFormProps {
  /** UUID of the project whose owner is requesting testing. */
  projectId: string;
  /** An existing open request, when one has already been submitted. */
  existingRequestId: string | null;
  existingRequestCreatedAt: string | null;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

/**
 * Owner-only entry point for the Testing Hub. The page supplies an existing
 * request when one is open; the action also checks this server-side so a
 * stale page cannot create a second open request.
 */
export default function RequestTestingForm({
  projectId,
  existingRequestId,
  existingRequestCreatedAt,
}: RequestTestingFormProps) {
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    if (submitting) return;

    setFormError(null);
    setSubmitting(true);

    try {
      const { error } = await actions.requestTesting({
        project_id: projectId,
        notes: notes.trim() || null,
      });

      if (error) {
        if (isInputError(error)) {
          const messages = Object.values(error.fields)
            .flat()
            .filter((message): message is string => Boolean(message));
          setFormError(messages.join('. ') || 'Please check the request and try again.');
        } else if (error.code === 'UNAUTHORIZED') {
          setFormError('Your session expired — sign in again to request testing.');
        } else if (error.code === 'CONFLICT') {
          setFormError(
            'This project already has an open testing request. Refresh the page to view it.',
          );
        } else {
          setFormError(error.message || 'Could not request testing. Try again.');
        }
        return;
      }

      window.location.reload();
    } catch {
      setFormError('Could not request testing. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (existingRequestId) {
    return (
      <section className="rtr rtr-existing" aria-labelledby="request-testing-heading">
        <div className="rtr-heading">
          <div>
            <p className="rtr-kicker">PROJECT OWNER</p>
            <h2 id="request-testing-heading">TESTING REQUEST OPEN</h2>
          </div>
          <span className="rtr-mark" aria-hidden="true">
            ✓
          </span>
        </div>
        <p className="rtr-copy">
          This project is already available in the Testing Hub. Close the current request before
          opening another.
        </p>
        <div className="rtr-existing-actions">
          <a className="rtr-link" href={`/testing/${existingRequestId}`}>
            VIEW REQUEST &rarr;
          </a>
          <CloseTestRequestButton testRequestId={existingRequestId} />
        </div>
        {existingRequestCreatedAt && (
          <p className="rtr-hint">Requested {formatDate(existingRequestCreatedAt)}</p>
        )}
        <style>{styles}</style>
      </section>
    );
  }

  return (
    <form
      className="rtr"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="rtr-heading">
        <div>
          <p className="rtr-kicker">PROJECT OWNER</p>
          <h2 id="request-testing-heading">REQUEST TESTING</h2>
        </div>
        <span className="rtr-mark" aria-hidden="true">
          ?
        </span>
      </div>
      <p className="rtr-copy">
        Invite the Arche Forge community to test this project and share feedback with you.
      </p>
      <label className="rtr-field">
        <span className="rtr-label">Notes for testers</span>
        <textarea
          id="testing-request-notes"
          name="notes"
          className="rtr-input rtr-textarea"
          rows={4}
          maxLength={5000}
          value={notes}
          disabled={submitting}
          placeholder="What should testers focus on?"
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>

      {formError && (
        <p className="rtr-error" role="alert">
          {formError}
        </p>
      )}

      <div className="rtr-actions">
        <span className="rtr-hint">Your request will appear in the Testing Hub.</span>
        <button type="submit" className="rtr-button" disabled={submitting}>
          {submitting ? 'REQUESTING…' : 'REQUEST TESTING'}
        </button>
      </div>
      <style>{styles}</style>
    </form>
  );
}

const styles = `
  .rtr {
    padding: 22px 24px;
    background: var(--surface);
    border: 1px solid var(--surface-border);
    border-radius: var(--radius);
    font-family: var(--font-body);
  }
  .rtr-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 18px;
  }
  .rtr-kicker {
    margin: 0 0 8px;
    color: var(--accent);
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .rtr-heading h2 {
    margin: 0;
    color: var(--text-primary);
    font-family: var(--font-display);
    font-size: 13px;
    line-height: 1.5;
  }
  .rtr-mark {
    color: var(--accent);
    font-size: 20px;
    line-height: 1;
  }
  .rtr-copy {
    max-width: 680px;
    margin: 0 0 18px;
    color: var(--text-secondary);
    font-size: 13px;
    line-height: 1.6;
  }
  .rtr-field {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .rtr-label {
    color: var(--text-secondary);
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .rtr-input {
    width: 100%;
    border: 1px solid var(--surface-border);
    border-radius: var(--radius-sm);
    background: var(--bg);
    color: var(--text-primary);
    font: inherit;
    font-size: 13px;
    padding: 10px 11px;
  }
  .rtr-input:focus {
    outline: none;
    border-color: var(--accent);
  }
  .rtr-input:disabled {
    cursor: progress;
    opacity: 0.7;
  }
  .rtr-textarea {
    min-height: 104px;
    resize: vertical;
    line-height: 1.6;
  }
  .rtr-error {
    margin: 14px 0 0;
    color: var(--accent);
    font-size: 12px;
    line-height: 1.5;
  }
  .rtr-actions,
  .rtr-existing-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-top: 18px;
  }
  .rtr-existing-actions {
    justify-content: flex-start;
    flex-wrap: wrap;
  }
  .rtr-hint {
    margin: 14px 0 0;
    color: var(--text-secondary);
    font-size: 11px;
  }
  .rtr-actions .rtr-hint {
    margin: 0;
  }
  .rtr-link {
    color: var(--accent);
    font-size: 12px;
    letter-spacing: 0.06em;
    text-decoration: none;
  }
  .rtr-link:hover {
    color: var(--accent-hover);
  }
  .rtr-button {
    flex-shrink: 0;
    border: 0;
    border-radius: var(--radius);
    background: var(--accent);
    color: var(--text-on-accent);
    font: inherit;
    font-size: 12px;
    letter-spacing: 0.06em;
    padding: 10px 16px;
    text-transform: uppercase;
    cursor: pointer;
  }
  .rtr-button:hover:not(:disabled) {
    background: var(--accent-hover);
  }
  .rtr-button:disabled {
    cursor: progress;
    opacity: 0.7;
  }
  @media (max-width: 640px) {
    .rtr {
      padding: 18px;
    }
    .rtr-actions {
      align-items: flex-start;
      flex-direction: column;
    }
    .rtr-button {
      width: 100%;
    }
  }
`;
