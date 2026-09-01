import { actions, isInputError } from 'astro:actions';
import { useState } from 'react';

interface TestReportFormProps {
  /** UUID of the test request receiving this report. */
  testRequestId: string;
  /** Whether the current visitor has an authenticated session. */
  signedIn: boolean;
}

/**
 * Tester-facing report form for a test request.
 *
 * The page only mounts this island for non-owners. The action still performs
 * its own authorization check, and the page is reloaded after a successful
 * insert so the server-rendered report list includes the new report.
 */
export default function TestReportForm({ testRequestId, signedIn }: TestReportFormProps) {
  const [summary, setSummary] = useState('');
  const [bugsFound, setBugsFound] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    if (submitting) return;

    const trimmedSummary = summary.trim();
    const trimmedBugsFound = bugsFound.trim();
    if (!trimmedSummary || !trimmedBugsFound) {
      setFormError('Add a summary and bug or UX details before submitting.');
      return;
    }

    setFormError(null);
    setSubmitting(true);

    try {
      const { error } = await actions.submitTestReport({
        test_request_id: testRequestId,
        summary: trimmedSummary,
        bugs_found: trimmedBugsFound,
      });

      if (error) {
        if (isInputError(error)) {
          const messages = Object.values(error.fields)
            .flat()
            .filter((message): message is string => Boolean(message));
          setFormError(messages.join('. ') || 'Please check the report and try again.');
        } else if (error.code === 'UNAUTHORIZED') {
          setFormError('Your session expired — sign in again to submit a report.');
        } else {
          setFormError(error.message || 'Could not submit the report. Try again.');
        }
        return;
      }

      // The report list is server-rendered. Reloading after the successful
      // insert makes the new report visible without duplicating list logic in
      // this island.
      window.location.reload();
    } catch {
      setFormError('Could not submit the report. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!signedIn) {
    return (
      <p className="trf-signin">
        <a href="/sign-in">Sign in</a> to submit a test report.
      </p>
    );
  }

  return (
    <form
      className="trf"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="trf-heading">
        <div>
          <h2 id="report-form-heading">FILE A REPORT</h2>
        </div>
        <span className="trf-mark" aria-hidden="true">
          +
        </span>
      </div>

      <div className="trf-fields">
        <label className="trf-field" htmlFor={`test-report-summary-${testRequestId}`}>
          <span className="trf-label">Summary</span>
          <input
            id={`test-report-summary-${testRequestId}`}
            className="trf-input"
            type="text"
            value={summary}
            maxLength={5000}
            required
            disabled={submitting}
            placeholder="What did you test?"
            onChange={(event) => setSummary(event.target.value)}
          />
        </label>

        <label className="trf-field" htmlFor={`test-report-bugs-${testRequestId}`}>
          <span className="trf-label">Bugs or UX details</span>
          <textarea
            id={`test-report-bugs-${testRequestId}`}
            className="trf-input trf-textarea"
            rows={5}
            value={bugsFound}
            maxLength={5000}
            required
            disabled={submitting}
            placeholder="Describe bugs, confusing moments, or ideas…"
            onChange={(event) => setBugsFound(event.target.value)}
          />
        </label>
      </div>

      {formError && (
        <p className="trf-error" role="alert">
          {formError}
        </p>
      )}

      <div className="trf-actions">
        <span className="trf-hint">Your report will be visible to the project owner.</span>
        <button type="submit" className="trf-button" disabled={submitting}>
          {submitting ? 'SUBMITTING…' : 'SUBMIT REPORT'}
        </button>
      </div>

      <style>{`
        .trf,
        .trf-signin {
          font-family: var(--font-body);
        }
        .trf {
          padding: 22px 24px;
          background: var(--surface);
          border: 1px solid var(--surface-border);
          border-radius: var(--radius);
        }
        .trf-signin {
          margin: 0;
          padding: 20px 24px;
          color: var(--text-secondary);
          background: var(--surface);
          border: 1px solid var(--surface-border);
          border-radius: var(--radius);
          font-size: 13px;
        }
        .trf-signin a {
          color: var(--accent);
        }
        .trf-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 20px;
        }
        .trf-heading h2 {
          margin: 0;
          color: var(--text-primary);
          font-family: var(--font-display);
          font-size: 13px;
          line-height: 1.5;
        }
        .trf-mark {
          color: var(--accent);
          font-size: 22px;
          line-height: 1;
        }
        .trf-fields {
          display: grid;
          grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
          gap: 16px;
        }
        .trf-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        .trf-label {
          color: var(--text-secondary);
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        .trf-input {
          width: 100%;
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          background: var(--bg);
          color: var(--text-primary);
          font: inherit;
          font-size: 13px;
          padding: 10px 11px;
        }
        .trf-input:focus {
          outline: none;
          border-color: var(--accent);
        }
        .trf-input:disabled {
          cursor: progress;
          opacity: 0.7;
        }
        .trf-textarea {
          min-height: 116px;
          resize: vertical;
          line-height: 1.6;
        }
        .trf-error {
          margin: 14px 0 0;
          color: var(--accent);
          font-size: 12px;
          line-height: 1.5;
        }
        .trf-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-top: 18px;
        }
        .trf-hint {
          color: var(--text-secondary);
          font-size: 11px;
        }
        .trf-button {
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
        .trf-button:hover:not(:disabled) {
          background: var(--accent-hover);
        }
        .trf-button:disabled {
          cursor: progress;
          opacity: 0.7;
        }
        @media (max-width: 640px) {
          .trf {
            padding: 18px;
          }
          .trf-fields {
            grid-template-columns: 1fr;
          }
          .trf-actions {
            align-items: flex-start;
            flex-direction: column;
          }
          .trf-button {
            width: 100%;
          }
        }
      `}</style>
    </form>
  );
}
