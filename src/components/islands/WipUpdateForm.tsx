import { actions, isInputError } from 'astro:actions';
import { useState } from 'react';

interface WipUpdateFormProps {
  /** UUID of the WIP project whose progress feed receives the update. */
  projectId: string;
}

const PROGRESS_STAGES = [
  { value: 'Planning', label: 'Planning' },
  { value: 'Prototype', label: 'Prototype' },
  { value: 'In Progress', label: 'In Progress' },
  { value: 'Testing', label: 'Testing' },
  { value: 'Ready to Launch', label: 'Ready to Launch' },
] as const;

/**
 * Owner-only progress update form for the WIP feedback thread.
 *
 * The page decides whether this island is mounted. The action still performs
 * the authoritative owner check on the server, and a successful response
 * reloads the thread so the new update appears in the server-rendered feed.
 */
export default function WipUpdateForm({ projectId }: WipUpdateFormProps) {
  const [progressStage, setProgressStage] = useState<string>(PROGRESS_STAGES[0].value);
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    if (submitting) return;

    const trimmedBody = body.trim();
    if (!trimmedBody) {
      setFormError('Write an update before posting.');
      return;
    }

    setFormError(null);
    setSubmitting(true);

    try {
      const { error } = await actions.postWipUpdate({
        project_id: projectId,
        progress_stage: progressStage,
        body: trimmedBody,
      });

      if (error) {
        if (isInputError(error)) {
          const messages = Object.values(error.fields)
            .flat()
            .filter((message): message is string => Boolean(message));
          setFormError(messages.join('. ') || 'Please check the update and try again.');
        } else if (error.code === 'UNAUTHORIZED') {
          setFormError('Your session expired — sign in again to post an update.');
        } else {
          setFormError(error.message || 'Could not post the update. Try again.');
        }
        return;
      }

      // The WIP page reads the complete feed on the server. Reloading after the
      // successful insert makes the new update visible in that feed immediately.
      window.location.reload();
    } catch {
      setFormError('Could not post the update. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      className="wuf"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="wuf-heading">
        <div>
          <p className="wuf-kicker">PROJECT OWNER</p>
          <h2>POST PROGRESS UPDATE</h2>
        </div>
        <span className="wuf-mark" aria-hidden="true">
          +
        </span>
      </div>

      <div className="wuf-fields">
        <label className="wuf-field">
          <span className="wuf-label">Progress stage</span>
          <select
            id="wip-progress-stage"
            name="progress_stage"
            className="wuf-input wuf-select"
            value={progressStage}
            required
            disabled={submitting}
            onChange={(event) => setProgressStage(event.target.value)}
          >
            {PROGRESS_STAGES.map((stage) => (
              <option value={stage.value} key={stage.value}>
                {stage.label}
              </option>
            ))}
          </select>
        </label>

        <label className="wuf-field wuf-body-field">
          <span className="wuf-label">Update</span>
          <textarea
            id="wip-update-body"
            name="body"
            className="wuf-input wuf-textarea"
            rows={4}
            maxLength={5000}
            value={body}
            required
            disabled={submitting}
            placeholder="What changed since your last update?"
            onChange={(event) => setBody(event.target.value)}
          />
        </label>
      </div>

      {formError && (
        <p className="wuf-error" role="alert">
          {formError}
        </p>
      )}

      <div className="wuf-actions">
        <span className="wuf-hint">Updates are posted to the top of the feed.</span>
        <button type="submit" className="wuf-button" disabled={submitting}>
          {submitting ? 'POSTING…' : 'POST UPDATE'}
        </button>
      </div>

      <style>{`
        .wuf {
          padding: 22px 24px;
          background: var(--surface);
          border: 1px solid var(--surface-border);
          border-radius: var(--radius);
          font-family: var(--font-body);
        }
        .wuf-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 20px;
        }
        .wuf-kicker {
          margin: 0 0 8px;
          color: var(--accent);
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        .wuf-heading h2 {
          margin: 0;
          color: var(--text-primary);
          font-family: var(--font-display);
          font-size: 13px;
          line-height: 1.5;
        }
        .wuf-mark {
          color: var(--accent);
          font-size: 22px;
          line-height: 1;
        }
        .wuf-fields {
          display: grid;
          grid-template-columns: minmax(160px, 0.4fr) minmax(0, 1fr);
          gap: 16px;
        }
        .wuf-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        .wuf-label {
          color: var(--text-secondary);
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        .wuf-input {
          width: 100%;
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          background: var(--bg);
          color: var(--text-primary);
          font: inherit;
          font-size: 13px;
          padding: 10px 11px;
        }
        .wuf-input:focus {
          outline: none;
          border-color: var(--accent);
        }
        .wuf-input:disabled {
          cursor: progress;
          opacity: 0.7;
        }
        .wuf-select {
          min-height: 40px;
        }
        .wuf-textarea {
          min-height: 104px;
          resize: vertical;
          line-height: 1.6;
        }
        .wuf-error {
          margin: 14px 0 0;
          color: var(--accent);
          font-size: 12px;
          line-height: 1.5;
        }
        .wuf-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-top: 18px;
        }
        .wuf-hint {
          color: var(--text-secondary);
          font-size: 11px;
        }
        .wuf-button {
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
        .wuf-button:hover:not(:disabled) {
          background: var(--accent-hover);
        }
        .wuf-button:disabled {
          cursor: progress;
          opacity: 0.7;
        }
        @media (max-width: 640px) {
          .wuf {
            padding: 18px;
          }
          .wuf-fields {
            grid-template-columns: 1fr;
          }
          .wuf-actions {
            align-items: flex-start;
            flex-direction: column;
          }
          .wuf-button {
            width: 100%;
          }
        }
      `}</style>
    </form>
  );
}
