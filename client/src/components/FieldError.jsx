// Shows an error message under a field (or a form) and links it for screen readers via `id`.
export default function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p className="field-error" id={id} role="alert">
      {message}
    </p>
  );
}
