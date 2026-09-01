import { actions } from 'astro:actions';
import { useState } from 'react';

export const PROJECT_STATUSES = ['released', 'beta', 'wip', 'seeking_testers'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface AdminReport {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  createdAt: string;
  targetTitle: string;
  targetPreview: string;
  targetHref: string | null;
  projectId: string | null;
  projectStatus: ProjectStatus | null;
  isFeatured: boolean;
}

interface Props {
  initialReports: AdminReport[];
}

const STATUS_LABELS: Record<ProjectStatus, string> = {
  released: 'Released',
  beta: 'Beta',
  wip: 'WIP',
  seeking_testers: 'Seeking Testers',
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function AdminModerationQueue({ initialReports }: Props) {
  const [reports, setReports] = useState(initialReports);
  const [pending, setPending] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});

  const setMessage = (reportId: string, message: string) => {
    setMessages((current) => ({ ...current, [reportId]: message }));
  };

  const flagProject = async (
    report: AdminReport,
    status: ProjectStatus,
    isFeatured: boolean,
    message: string,
  ) => {
    if (!report.projectId) {
      setMessage(report.id, 'The reported target is not a project. Resolve the report instead.');
      return;
    }

    const actionKey = `${report.id}:flag`;
    setPending(actionKey);
    setMessage(report.id, 'Saving moderation change…');

    try {
      const { data, error } = await actions.adminFlagProject({
        project_id: report.projectId,
        status,
        is_featured: isFeatured,
      });

      if (error || !data) {
        setMessage(report.id, error?.message || 'Could not update the project.');
        return;
      }

      setReports((current) =>
        current.map((item) =>
          item.projectId === data.id
            ? {
                ...item,
                projectStatus: data.status as ProjectStatus,
                isFeatured: data.isFeatured,
              }
            : item,
        ),
      );
      setMessage(report.id, message);
    } catch {
      setMessage(report.id, 'Could not update the project. Try again.');
    } finally {
      setPending(null);
    }
  };

  const resolve = async (report: AdminReport) => {
    const actionKey = `${report.id}:resolve`;
    setPending(actionKey);
    setMessage(report.id, 'Resolving report…');

    try {
      const { error } = await actions.resolveReport(report.id);
      if (error) {
        setMessage(report.id, error.message || 'Could not resolve the report.');
        return;
      }

      setReports((current) => current.filter((item) => item.id !== report.id));
    } catch {
      setMessage(report.id, 'Could not resolve the report. Try again.');
    } finally {
      setPending(null);
    }
  };

  return (
    <section className="moderation-queue" aria-labelledby="reports-heading">
      <div className="queue-heading">
        <div>
          <p className="eyebrow">MODERATION QUEUE</p>
          <h2 id="reports-heading">OPEN REPORTS</h2>
        </div>
        <span className="queue-count" role="img" aria-label={`${reports.length} open reports`}>
          {reports.length}
        </span>
      </div>

      {reports.length === 0 ? (
        <div className="empty-state">
          <p className="empty-mark" aria-hidden="true">
            ✓
          </p>
          <p className="empty-title">NO OPEN REPORTS</p>
          <p className="empty-copy">The queue is clear. New community reports will appear here.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <caption className="sr-only">Open reports awaiting moderation</caption>
            <thead>
              <tr>
                <th scope="col">Reported target</th>
                <th scope="col">Reason</th>
                <th scope="col">Received</th>
                <th scope="col" className="actions-heading">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => {
                const projectStatus = report.projectStatus ?? 'released';
                const flagPending = pending === `${report.id}:flag`;
                const resolvePending = pending === `${report.id}:resolve`;

                return (
                  <tr key={report.id}>
                    <td className="target-cell">
                      <div className="target-type">{report.targetType.replace('_', ' ')}</div>
                      <div className="target-title">
                        {report.targetHref ? (
                          <a href={report.targetHref}>{report.targetTitle}</a>
                        ) : (
                          report.targetTitle
                        )}
                      </div>
                      <p className="target-preview">{report.targetPreview}</p>
                      {report.projectStatus && (
                        <div className="target-meta">
                          <span className="status-chip">{STATUS_LABELS[projectStatus]}</span>
                          {report.isFeatured && <span className="featured-chip">FEATURED</span>}
                        </div>
                      )}
                    </td>
                    <td className="reason-cell">{report.reason}</td>
                    <td className="date-cell">{formatDate(report.createdAt)}</td>
                    <td className="action-cell">
                      {report.projectId && (
                        <>
                          <div className="status-action">
                            <label htmlFor={`status-${report.id}`}>Set status</label>
                            <select
                              id={`status-${report.id}`}
                              value={projectStatus}
                              disabled={pending !== null}
                              onChange={(event) => {
                                const value = event.target.value as ProjectStatus;
                                void flagProject(
                                  report,
                                  value,
                                  report.isFeatured,
                                  'Project status updated.',
                                );
                              }}
                            >
                              {PROJECT_STATUSES.map((status) => (
                                <option value={status} key={status}>
                                  {STATUS_LABELS[status]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="button-row">
                            <button
                              type="button"
                              className="action-button danger"
                              disabled={pending !== null}
                              onClick={() => {
                                // The current project model has no separate unpublished
                                // status. WIP is the least destructive moderation flag;
                                // removing it from featured also prevents promotion.
                                void flagProject(
                                  report,
                                  'wip',
                                  false,
                                  'Project unpublished and unfeatured.',
                                );
                              }}
                            >
                              {flagPending ? 'SAVING…' : 'UNPUBLISH'}
                            </button>
                            <button
                              type="button"
                              className="action-button secondary"
                              disabled={pending !== null}
                              onClick={() => {
                                void flagProject(
                                  report,
                                  projectStatus,
                                  !report.isFeatured,
                                  report.isFeatured
                                    ? 'Project removed from featured.'
                                    : 'Project featured.',
                                );
                              }}
                            >
                              {report.isFeatured ? 'UNFEATURE' : 'FEATURE'}
                            </button>
                          </div>
                        </>
                      )}
                      <button
                        type="button"
                        className="action-button resolve"
                        disabled={pending !== null}
                        onClick={() => void resolve(report)}
                      >
                        {resolvePending ? 'RESOLVING…' : 'RESOLVE REPORT'}
                      </button>
                      {messages[report.id] && (
                        <p className="action-message" role="status">
                          {messages[report.id]}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <style>{`
        .moderation-queue {
          max-width: 1180px;
          margin: 0 auto;
          padding: 0 32px 96px;
        }
        .queue-heading {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 20px;
        }
        .eyebrow,
        .target-type,
        .status-action label {
          margin: 0 0 8px;
          color: var(--accent);
          font-size: 11px;
          letter-spacing: .12em;
          text-transform: uppercase;
        }
        .queue-heading h2 {
          margin: 0;
          font-family: var(--font-display);
          font-size: 18px;
          line-height: 1.5;
        }
        .queue-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 34px;
          height: 34px;
          border: 1px solid var(--accent);
          border-radius: 50%;
          color: var(--accent);
          font-size: 13px;
          font-weight: 700;
        }
        .table-wrap {
          overflow-x: auto;
          border: 1px solid var(--surface-border);
          border-radius: var(--radius);
          background: var(--surface);
        }
        table {
          width: 100%;
          border-collapse: collapse;
          min-width: 920px;
          text-align: left;
        }
        th {
          padding: 14px 16px;
          border-bottom: 1px solid var(--surface-border);
          color: var(--text-secondary);
          font-size: 11px;
          font-weight: 500;
          letter-spacing: .08em;
          text-transform: uppercase;
        }
        td {
          padding: 18px 16px;
          border-bottom: 1px solid var(--surface-border);
          vertical-align: top;
          font-size: 12px;
        }
        tbody tr:last-child td { border-bottom: 0; }
        .target-cell { width: 30%; }
        .target-type { margin-bottom: 6px; color: var(--text-secondary); font-size: 10px; }
        .target-title { font-size: 14px; font-weight: 700; }
        .target-title a { color: var(--text-primary); text-decoration: none; }
        .target-title a:hover { color: var(--accent); }
        .target-preview {
          display: -webkit-box;
          overflow: hidden;
          margin: 8px 0 10px;
          color: var(--text-secondary);
          line-height: 1.5;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 3;
        }
        .target-meta { display: flex; flex-wrap: wrap; gap: 6px; }
        .status-chip,
        .featured-chip {
          display: inline-flex;
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          padding: 3px 6px;
          color: var(--text-secondary);
          font-size: 10px;
          letter-spacing: .04em;
          text-transform: uppercase;
        }
        .featured-chip { border-color: var(--accent); color: var(--accent); }
        .reason-cell { width: 24%; color: var(--text-primary); line-height: 1.55; white-space: pre-wrap; }
        .date-cell { width: 15%; color: var(--text-secondary); white-space: nowrap; }
        .actions-heading { min-width: 260px; }
        .action-cell { min-width: 260px; }
        .status-action { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
        .status-action label { margin: 0; color: var(--text-secondary); font-size: 10px; letter-spacing: .06em; }
        select {
          width: 100%;
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          padding: 7px 8px;
          background: var(--bg);
          color: var(--text-primary);
          font: inherit;
          font-size: 11px;
        }
        select:focus { outline: 1px solid var(--accent); }
        .button-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
        .action-button {
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          padding: 7px 9px;
          background: transparent;
          color: var(--text-primary);
          font: inherit;
          font-size: 10px;
          letter-spacing: .04em;
          cursor: pointer;
        }
        .action-button:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
        .action-button.danger { border-color: var(--accent); color: var(--accent); }
        .action-button.resolve { width: 100%; background: var(--accent); color: var(--text-on-accent); }
        .action-button.resolve:hover:not(:disabled) { background: var(--accent-hover); color: var(--text-on-accent); }
        .action-button:disabled { cursor: progress; opacity: .55; }
        .action-message { margin: 10px 0 0; color: var(--accent); font-size: 11px; line-height: 1.4; }
        .empty-state {
          padding: 72px 24px;
          border: 1px dashed var(--surface-border);
          border-radius: var(--radius);
          text-align: center;
        }
        .empty-mark { margin: 0; color: var(--accent); font-size: 28px; }
        .empty-title { margin: 14px 0 8px; font-family: var(--font-display); font-size: 14px; }
        .empty-copy { margin: 0; color: var(--text-secondary); font-size: 12px; }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }
        @media (max-width: 700px) {
          .moderation-queue { padding-right: 20px; padding-left: 20px; }
          .queue-heading h2 { font-size: 15px; }
        }
      `}</style>
    </section>
  );
}
