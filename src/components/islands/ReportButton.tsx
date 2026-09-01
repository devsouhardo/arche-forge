import { actions, isInputError } from 'astro:actions';
import { useState } from 'react';

/**
 * Small report affordance reusable by project and comment surfaces.
 *
 * The comment thread is being introduced separately in issue #18; it can
 * render this component beside each comment with `targetType="comment"`.
 */
export type ReportTargetType = 'project' | 'comment';

interface ReportButtonProps {
  targetType: ReportTargetType;
  targetId: string;
}

export default function ReportButton({ targetType, targetId }: ReportButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (submitting) return;

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setMessage('Add a reason before submitting.');
      return;
    }

    setSubmitting(true);
    setMessage(null);

    try {
      const { error } = await actions.reportContent({
        target_type: targetType,
        target_id: targetId,
        reason: trimmedReason,
      });

      if (error) {
        if (isInputError(error)) {
          const errors = Object.values(error.fields)
            .flat()
            .filter((entry): entry is string => Boolean(entry));
          setMessage(errors.join('. ') || 'Please check the report and try again.');
        } else if (error.code === 'UNAUTHORIZED') {
          setMessage('Sign in to report content.');
        } else {
          setMessage(error.message || 'Could not submit the report. Try again.');
        }
        return;
      }

      setReason('');
      setMessage('Report submitted.');
    } catch {
      setMessage('Could not submit the report. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <span className="report-affordance">
      <button
        type="button"
        className="report-trigger"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen((current) => !current);
          setMessage(null);
        }}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M12 3 3.5 20h17L12 3Z" strokeLinejoin="round" />
          <path d="M12 9v5M12 17v.1" strokeLinecap="round" />
        </svg>
        Report
      </button>

      {open && (
        <div className="report-dialog" role="dialog" aria-label="Report content">
          <label className="report-label" htmlFor={`report-reason-${targetType}-${targetId}`}>
            Why are you reporting this?
          </label>
          <textarea
            id={`report-reason-${targetType}-${targetId}`}
            className="report-input"
            rows={3}
            maxLength={5000}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Describe the issue…"
          />
          {message && (
            <p className="report-message" role="status">
              {message}
            </p>
          )}
          <div className="report-actions">
            <button type="button" className="report-cancel" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="report-submit"
              disabled={submitting}
              onClick={() => void submit()}
            >
              {submitting ? 'Sending…' : 'Submit Report'}
            </button>
          </div>
        </div>
      )}

      <style>{`
        .report-affordance {
          position: relative;
          display: inline-block;
          font-family: var(--font-body);
        }
        .report-trigger {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: 0;
          padding: 4px 0;
          background: none;
          color: var(--text-secondary);
          font: inherit;
          font-size: 12px;
          cursor: pointer;
        }
        .report-trigger:hover,
        .report-trigger[aria-expanded='true'] { color: var(--accent); }
        .report-trigger svg { width: 14px; height: 14px; }
        .report-dialog {
          position: absolute;
          z-index: 2;
          top: calc(100% + 8px);
          right: 0;
          width: min(320px, calc(100vw - 40px));
          padding: 14px;
          background: var(--surface);
          border: 1px solid var(--surface-border);
          border-radius: var(--radius);
          box-shadow: 0 12px 28px rgb(0 0 0 / 24%);
        }
        .report-label {
          display: block;
          margin-bottom: 8px;
          color: var(--text-primary);
          font-size: 12px;
        }
        .report-input {
          display: block;
          box-sizing: border-box;
          width: 100%;
          resize: vertical;
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          padding: 8px;
          background: var(--bg);
          color: var(--text-primary);
          font: inherit;
          font-size: 12px;
        }
        .report-input:focus { outline: 1px solid var(--accent); }
        .report-message { margin: 8px 0 0; color: var(--accent); font-size: 12px; }
        .report-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; }
        .report-cancel,
        .report-submit {
          border-radius: var(--radius-sm);
          padding: 7px 10px;
          font: inherit;
          font-size: 11px;
          cursor: pointer;
        }
        .report-cancel { border: 1px solid var(--surface-border); background: transparent; color: var(--text-secondary); }
        .report-submit { border: 1px solid var(--accent); background: var(--accent); color: var(--text-on-accent); }
        .report-submit:disabled { cursor: progress; opacity: .6; }
      `}</style>
    </span>
  );
}
