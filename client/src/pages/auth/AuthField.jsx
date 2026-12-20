export function AuthField({ id, label, labelAction, error, onToggleVisibility, type = 'text', ...props }) {
  const input = (
    <input
      {...props}
      id={id}
      type={type}
      required
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
    />
  );

  return (
    <div className="auth-field">
      <div className="auth-field-label">
        <label htmlFor={id}>{label}</label>
        {labelAction}
      </div>
      {onToggleVisibility ? (
        <div className="auth-password">
          {input}
          <button
            type="button"
            onClick={onToggleVisibility}
            aria-label={`${type === 'password' ? 'Hiện' : 'Ẩn'} ${label.toLowerCase()}`}
          >
            {type === 'password' ? 'Hiện' : 'Ẩn'}
          </button>
        </div>
      ) : input}
      {error && <p id={`${id}-error`} role="alert" className="auth-field-error">{error}</p>}
    </div>
  );
}
