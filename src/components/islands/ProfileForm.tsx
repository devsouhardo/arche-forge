import { actions, isInputError } from 'astro:actions';
import { useState } from 'react';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // keep in sync with actions/upload.ts

interface ProfileFormProps {
  initialUsername: string;
  initialBio: string;
  initialAvatarUrl: string | null;
}

type FieldErrors = Record<string, string>;

/**
 * Profile settings form (issue #83). Avatar upload reuses `actions.uploadImage`
 * (the same action SubmitForm.tsx uses for project images) so there is a single
 * upload path; the resulting URL is then submitted along with the rest of the
 * profile via `actions.updateProfile`.
 */
export default function ProfileForm({
  initialUsername,
  initialBio,
  initialAvatarUrl,
}: ProfileFormProps) {
  const [username, setUsername] = useState(initialUsername);
  const [bio, setBio] = useState(initialBio);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setFormError(null);
    setFieldErrors({});

    if (avatarFile) {
      if (!avatarFile.type.toLowerCase().startsWith('image/')) {
        setFieldErrors({ avatar_url: 'Only image files are allowed' });
        return;
      }
      if (avatarFile.size > MAX_IMAGE_SIZE) {
        setFieldErrors({ avatar_url: 'Image must be 5 MB or smaller' });
        return;
      }
    }

    setSubmitting(true);

    try {
      let nextAvatarUrl = initialAvatarUrl;
      if (avatarFile) {
        const formData = new FormData();
        formData.append('file', avatarFile);
        const { data, error } = await actions.uploadImage(formData);
        if (error || !data) {
          setFieldErrors({ avatar_url: error?.message ?? 'Avatar upload failed' });
          setFormError('Avatar upload failed.');
          setSubmitting(false);
          return;
        }
        nextAvatarUrl = data.url;
      }

      const { data, error } = await actions.updateProfile({
        username,
        bio,
        avatar_url: nextAvatarUrl,
      });

      if (error) {
        if (isInputError(error)) {
          const mapped: FieldErrors = {};
          for (const [key, messages] of Object.entries(error.fields)) {
            if (messages && messages.length > 0) mapped[key] = messages.join('. ');
          }
          setFieldErrors(mapped);
          setFormError('Please fix the highlighted fields.');
        } else if (error.code === 'CONFLICT') {
          setFieldErrors({ username: error.message });
          setFormError('Please fix the highlighted fields.');
        } else {
          setFormError(error.message || 'Something went wrong. Please try again.');
        }
        setSubmitting(false);
        return;
      }

      window.location.href = `/u/${encodeURIComponent(data.username)}`;
    } catch (err) {
      setFormError((err as Error).message || 'Unexpected error. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <form
      className="pf"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="pf-card">
        <div className="pf-field">
          <label className="pf-label" htmlFor="avatar">
            Avatar
          </label>
          <div className="pf-avatar-row">
            <div className="pf-avatar-preview" aria-hidden="true">
              {avatarFile ? (
                <img src={URL.createObjectURL(avatarFile)} alt="" />
              ) : initialAvatarUrl ? (
                <img src={initialAvatarUrl} alt="" />
              ) : (
                <span>{(username.trim()[0] ?? '?').toUpperCase()}</span>
              )}
            </div>
            <input
              id="avatar"
              className="pf-input pf-file"
              type="file"
              accept="image/*"
              onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
            />
          </div>
          {fieldErrors.avatar_url && <p className="pf-error">{fieldErrors.avatar_url}</p>}
        </div>

        <div className="pf-field">
          <label className="pf-label" htmlFor="username">
            Username <span className="pf-req">*</span>
          </label>
          <input
            id="username"
            className="pf-input"
            type="text"
            value={username}
            minLength={3}
            maxLength={32}
            onChange={(e) => setUsername(e.target.value)}
          />
          <p className="pf-hint">
            3-32 characters: lowercase letters, numbers, hyphens, underscores.
          </p>
          {fieldErrors.username && <p className="pf-error">{fieldErrors.username}</p>}
        </div>

        <div className="pf-field">
          <label className="pf-label" htmlFor="bio">
            Bio
          </label>
          <textarea
            id="bio"
            className="pf-input pf-textarea"
            rows={5}
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
          {fieldErrors.bio && <p className="pf-error">{fieldErrors.bio}</p>}
        </div>

        {formError && (
          <p className="pf-error pf-form-error" role="alert">
            {formError}
          </p>
        )}

        <div className="pf-actions">
          <button type="submit" className="pf-btn pf-btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save Profile'}
          </button>
        </div>
      </div>

      <style>{`
        .pf { font-family: var(--font-body); }
        .pf-card {
          background-color: var(--surface);
          border: 1px solid var(--surface-border);
          border-radius: var(--radius);
          padding: 24px;
        }
        .pf-field { margin-bottom: 20px; }
        .pf-field:last-of-type { margin-bottom: 0; }
        .pf-label {
          display: block;
          color: var(--text-secondary);
          font-size: 13px;
          margin-bottom: 6px;
        }
        .pf-req { color: var(--accent); }
        .pf-input {
          width: 100%;
          background: var(--bg);
          border: 1px solid var(--surface-border);
          border-radius: var(--radius-sm);
          color: var(--text-primary);
          font-family: var(--font-body);
          font-size: 14px;
          padding: 9px 11px;
        }
        .pf-input:focus {
          outline: none;
          border-color: var(--accent);
        }
        .pf-textarea { resize: vertical; min-height: 96px; }
        .pf-file { padding: 8px; cursor: pointer; }
        .pf-avatar-row { display: flex; align-items: center; gap: 16px; }
        .pf-avatar-preview {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 56px;
          height: 56px;
          flex: 0 0 56px;
          overflow: hidden;
          border: 1px solid var(--accent);
          border-radius: 50%;
          background: var(--bg);
          color: var(--accent);
          font-family: var(--font-display);
          font-size: 18px;
        }
        .pf-avatar-preview img { width: 100%; height: 100%; object-fit: cover; }
        .pf-avatar-row .pf-input { flex: 1; }
        .pf-hint {
          color: var(--text-secondary);
          font-size: 12px;
          margin: 6px 0 0;
        }
        .pf-btn {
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
        .pf-btn-primary { background-color: var(--accent); border: none; color: var(--text-on-accent); }
        .pf-btn-primary:hover { background-color: var(--accent-hover); }
        .pf-btn-primary:disabled { opacity: 0.6; cursor: progress; }
        .pf-error { color: var(--accent); font-size: 13px; margin: 6px 0 0; }
        .pf-form-error { margin-top: 20px; }
        .pf-actions { margin-top: 24px; }
      `}</style>
    </form>
  );
}
