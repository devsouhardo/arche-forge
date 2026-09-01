import { useState } from 'react';
import { actions, isInputError } from 'astro:actions';

/**
 * Project submission form (issue #9).
 *
 * Submit flow, in order:
 *   1. Upload the logo (if any) and every screenshot via `actions.uploadImage`.
 *   2. Call `actions.submitProject` with the resulting URLs.
 *   3. Redirect the browser to `/projects/<slug>` using the returned slug.
 *
 * Validation errors — client-side checks and errors returned by the actions —
 * are surfaced inline, next to the field they belong to.
 *
 * Styling mirrors the `.astro` UI-kit primitives (Button / Tag / Card) and
 * `tokens.css` custom properties; the primitives themselves are Astro
 * components and can't be imported into a React island, so their rules are
 * reproduced in the scoped <style> block below.
 */

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // keep in sync with actions/upload.ts

const CATEGORIES = [
  'Web App',
  'Mobile App',
  'Desktop App',
  'CLI Tool',
  'Library',
  'Developer Tool',
  'API / Service',
  'Game',
  'Other',
] as const;

// Values MUST match `projectStatusValues` in src/db/schema.ts exactly.
const STATUSES = [
  { value: 'released', label: 'Released' },
  { value: 'beta', label: 'Beta' },
  { value: 'wip', label: 'WIP' },
  { value: 'seeking_testers', label: 'Seeking Testers' },
] as const;

type FieldErrors = Record<string, string>;

function fileProblem(file: File): string | null {
  if (!file.type.toLowerCase().startsWith('image/')) return 'Only image files are allowed';
  if (file.size > MAX_IMAGE_SIZE) return 'Image must be 5 MB or smaller';
  return null;
}

interface TagInputProps {
  id: string;
  label: string;
  placeholder: string;
  values: string[];
  onChange: (next: string[]) => void;
  error?: string;
}

function TagInput({ id, label, placeholder, values, onChange, error }: TagInputProps) {
  const [draft, setDraft] = useState('');

  const add = () => {
    const entry = draft.trim();
    if (!entry) return;
    if (!values.some((v) => v.toLowerCase() === entry.toLowerCase())) {
      onChange([...values, entry]);
    }
    setDraft('');
  };

  const remove = (entry: string) => onChange(values.filter((v) => v !== entry));

  return (
    <div className="sf-field">
      <label className="sf-label" htmlFor={id}>
        {label}
      </label>
      <div className="sf-tag-row">
        <input
          id={id}
          className="sf-input"
          type="text"
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="sf-btn sf-btn-secondary" onClick={add}>
          Add
        </button>
      </div>
      {values.length > 0 && (
        <ul className="sf-tags">
          {values.map((entry) => (
            <li key={entry} className="sf-tag">
              <span>{entry}</span>
              <button
                type="button"
                className="sf-tag-remove"
                aria-label={`Remove ${entry}`}
                onClick={() => remove(entry)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="sf-error">{error}</p>}
    </div>
  );
}

export default function SubmitForm() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [techStack, setTechStack] = useState<string[]>([]);
  const [externalUrl, setExternalUrl] = useState('');
  const [status, setStatus] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [screenshotFiles, setScreenshotFiles] = useState<File[]>([]);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (!title.trim()) errs.title = 'Title is required';
    if (!description.trim()) errs.description = 'Description is required';
    if (!category) errs.category = 'Category is required';
    if (!status) errs.status = 'Status is required';

    if (externalUrl.trim()) {
      try {
        // Constructing a URL is the cheapest well-formedness check.
        void new URL(externalUrl.trim());
      } catch {
        errs.external_url = 'Must be a valid URL (include https://)';
      }
    }

    if (logoFile) {
      const problem = fileProblem(logoFile);
      if (problem) errs.logo_url = problem;
    }

    for (let i = 0; i < screenshotFiles.length; i += 1) {
      const problem = fileProblem(screenshotFiles[i]);
      if (problem) {
        errs.screenshots = `Screenshot ${i + 1}: ${problem}`;
        break;
      }
    }

    return errs;
  };

  const uploadOne = async (file: File): Promise<{ url?: string; error?: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data, error } = await actions.uploadImage(formData);
    if (error) return { error: error.message };
    return { url: data.url };
  };

  const submit = async () => {
    setFormError(null);

    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormError('Please fix the highlighted fields.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      // 1. Upload images first, collecting their URLs.
      let logoUrl: string | undefined;
      if (logoFile) {
        const { url, error } = await uploadOne(logoFile);
        if (error) {
          setFieldErrors({ logo_url: error });
          setFormError('Logo upload failed.');
          setSubmitting(false);
          return;
        }
        logoUrl = url;
      }

      const screenshots: string[] = [];
      for (let i = 0; i < screenshotFiles.length; i += 1) {
        // Sequential on purpose: keeps error attribution to a specific file simple.
        const { url, error } = await uploadOne(screenshotFiles[i]);
        if (error || !url) {
          setFieldErrors({ screenshots: `Screenshot ${i + 1}: ${error ?? 'upload failed'}` });
          setFormError('Screenshot upload failed.');
          setSubmitting(false);
          return;
        }
        screenshots.push(url);
      }

      // 2. Create the project with the uploaded URLs.
      const { data, error } = await actions.submitProject({
        title: title.trim(),
        description: description.trim(),
        category,
        tech_stack: techStack,
        external_url: externalUrl.trim(),
        status: status as (typeof STATUSES)[number]['value'],
        logo_url: logoUrl,
        screenshots,
        tags,
      });

      if (error) {
        if (isInputError(error)) {
          const mapped: FieldErrors = {};
          for (const [key, messages] of Object.entries(error.fields)) {
            if (messages && messages.length > 0) mapped[key] = messages.join('. ');
          }
          setFieldErrors(mapped);
          setFormError('Please fix the highlighted fields.');
        } else {
          setFormError(error.message || 'Something went wrong. Please try again.');
        }
        setSubmitting(false);
        return;
      }

      // 3. Redirect to the new project's detail page.
      window.location.href = `/projects/${data.slug}`;
    } catch (err) {
      setFormError((err as Error).message || 'Unexpected error. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <form
      className="sf"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="sf-card">
        <div className="sf-field">
          <label className="sf-label" htmlFor="title">
            Title <span className="sf-req">*</span>
          </label>
          <input
            id="title"
            className="sf-input"
            type="text"
            value={title}
            maxLength={255}
            onChange={(e) => setTitle(e.target.value)}
          />
          {fieldErrors.title && <p className="sf-error">{fieldErrors.title}</p>}
        </div>

        <div className="sf-field">
          <label className="sf-label" htmlFor="description">
            Description <span className="sf-req">*</span>
          </label>
          <textarea
            id="description"
            className="sf-input sf-textarea"
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          {fieldErrors.description && <p className="sf-error">{fieldErrors.description}</p>}
        </div>

        <div className="sf-field">
          <label className="sf-label" htmlFor="category">
            Category <span className="sf-req">*</span>
          </label>
          <select
            id="category"
            className="sf-input sf-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">Select a category…</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {fieldErrors.category && <p className="sf-error">{fieldErrors.category}</p>}
        </div>

        <TagInput
          id="tech-stack"
          label="Tech stack"
          placeholder="Add a technology, then press Enter"
          values={techStack}
          onChange={setTechStack}
          error={fieldErrors.tech_stack}
        />

        <div className="sf-field">
          <label className="sf-label" htmlFor="external-url">
            External URL
          </label>
          <input
            id="external-url"
            className="sf-input"
            type="url"
            inputMode="url"
            placeholder="https://example.com"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
          />
          {fieldErrors.external_url && <p className="sf-error">{fieldErrors.external_url}</p>}
        </div>

        <div className="sf-field">
          <label className="sf-label" htmlFor="status">
            Status <span className="sf-req">*</span>
          </label>
          <select
            id="status"
            className="sf-input sf-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Select a status…</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          {fieldErrors.status && <p className="sf-error">{fieldErrors.status}</p>}
        </div>

        <div className="sf-field">
          <label className="sf-label" htmlFor="logo">
            Logo
          </label>
          <input
            id="logo"
            className="sf-input sf-file"
            type="file"
            accept="image/*"
            onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
          />
          {logoFile && <p className="sf-hint">{logoFile.name}</p>}
          {fieldErrors.logo_url && <p className="sf-error">{fieldErrors.logo_url}</p>}
        </div>

        <div className="sf-field">
          <label className="sf-label" htmlFor="screenshots">
            Screenshots
          </label>
          <input
            id="screenshots"
            className="sf-input sf-file"
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setScreenshotFiles(e.target.files ? Array.from(e.target.files) : [])}
          />
          {screenshotFiles.length > 0 && (
            <p className="sf-hint">
              {screenshotFiles.length} file{screenshotFiles.length === 1 ? '' : 's'} selected
            </p>
          )}
          {fieldErrors.screenshots && <p className="sf-error">{fieldErrors.screenshots}</p>}
        </div>

        <TagInput
          id="tags"
          label="Tags"
          placeholder="Add a tag, then press Enter"
          values={tags}
          onChange={setTags}
          error={fieldErrors.tags}
        />

        {formError && (
          <p className="sf-error sf-form-error" role="alert">
            {formError}
          </p>
        )}

        <div className="sf-actions">
          <button type="submit" className="sf-btn sf-btn-primary" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit Project'}
          </button>
        </div>
      </div>

      <style>{`
        .sf { font-family: var(--font-body); }
        .sf-card {
          background-color: var(--surface);
          border: 1px solid var(--surface-border);
          border-radius: var(--radius);
          padding: 24px;
        }
        .sf-field { margin-bottom: 20px; }
        .sf-field:last-of-type { margin-bottom: 0; }
        .sf-label {
          display: block;
          color: var(--text-secondary);
          font-size: 13px;
          margin-bottom: 6px;
        }
        .sf-req { color: var(--accent); }
        .sf-input {
          width: 100%;
          background: var(--bg);
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          color: var(--text-primary);
          font-family: var(--font-body);
          font-size: 14px;
          padding: 9px 11px;
        }
        .sf-input:focus {
          outline: none;
          border-color: var(--accent);
        }
        .sf-textarea { resize: vertical; min-height: 96px; }
        .sf-select { appearance: none; cursor: pointer; }
        .sf-file { padding: 8px; cursor: pointer; }
        .sf-hint {
          color: var(--text-secondary);
          font-size: 12px;
          margin: 6px 0 0;
        }
        .sf-tag-row { display: flex; gap: 8px; }
        .sf-tag-row .sf-input { flex: 1; }
        .sf-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          list-style: none;
          margin: 10px 0 0;
          padding: 0;
        }
        .sf-tag {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: 1px solid var(--accent);
          border-radius: var(--radius-sm);
          background-color: transparent;
          color: var(--accent);
          font-family: var(--font-body);
          font-size: 11px;
          font-weight: 500;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          padding: 3px 6px 3px 8px;
          line-height: 1.4;
        }
        .sf-tag-remove {
          background: none;
          border: none;
          color: var(--accent);
          cursor: pointer;
          font-size: 14px;
          line-height: 1;
          padding: 0;
        }
        .sf-tag-remove:hover { color: var(--accent-hover); }
        .sf-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border-radius: var(--radius);
          font-family: var(--font-body);
          font-size: 13px;
          font-weight: 500;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          text-decoration: none;
          padding: 10px 20px;
          cursor: pointer;
        }
        .sf-btn-primary { background-color: var(--accent); border: none; color: var(--text-on-accent); }
        .sf-btn-primary:hover { background-color: var(--accent-hover); }
        .sf-btn-primary:disabled { opacity: 0.6; cursor: progress; }
        .sf-btn-secondary {
          background-color: transparent;
          border: 1px solid var(--accent);
          color: var(--accent);
        }
        .sf-btn-secondary:hover { border-color: var(--accent-hover); color: var(--accent-hover); }
        .sf-error { color: var(--accent); font-size: 13px; margin: 6px 0 0; }
        .sf-form-error { margin-top: 20px; }
        .sf-actions { margin-top: 24px; }
      `}</style>
    </form>
  );
}
