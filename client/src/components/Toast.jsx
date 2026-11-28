import { useEffect } from 'react';

// A message at the bottom of the screen that hides itself after `duration` ms.
// `action` is an optional { label, onClick } button, e.g. Undo.
export default function Toast({ message, action, onClose, duration = 5000 }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [message, onClose, duration]);

  if (!message) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{message}</span>
      {action && (
        <button type="button" className="toast-action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
