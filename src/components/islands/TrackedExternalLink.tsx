import { actions } from 'astro:actions';
import { type MouseEvent, type ReactNode, useState } from 'react';

interface TrackedExternalLinkProps {
  projectId: string;
  href: string;
  children: ReactNode;
}

/**
 * Records a project click before following its external URL. The navigation
 * still proceeds if tracking fails, so analytics cannot block the destination.
 */
export default function TrackedExternalLink({
  projectId,
  href,
  children,
}: TrackedExternalLinkProps) {
  const [pending, setPending] = useState(false);

  const follow = async (event: MouseEvent<HTMLAnchorElement>) => {
    // Preserve normal browser behavior for modified clicks and alternate
    // buttons (new tab, copy link, context menu, etc.).
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    if (pending) return;

    setPending(true);
    try {
      await actions.trackProjectClick({ project_id: projectId });
    } finally {
      window.location.assign(href);
    }
  };

  return (
    <a
      className="tracked-external-link"
      href={href}
      aria-busy={pending}
      onClick={(event) => void follow(event)}
    >
      {children}
      <svg
        viewBox="0 0 16 16"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M6 3l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <style>{`
        .tracked-external-link {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border-radius: var(--radius);
          background-color: var(--accent);
          color: var(--text-on-accent);
          font-family: var(--font-body);
          font-size: 13px;
          font-weight: 500;
          letter-spacing: 0.08em;
          padding: 10px 20px;
          text-decoration: none;
          text-transform: uppercase;
        }
        .tracked-external-link:hover { background-color: var(--accent-hover); }
        .tracked-external-link[aria-busy='true'] { cursor: progress; opacity: .7; }
      `}</style>
    </a>
  );
}
