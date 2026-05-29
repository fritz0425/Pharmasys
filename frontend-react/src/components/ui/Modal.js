import { useEffect } from 'react';

function Modal({ children, isOpen, onClose, title }) {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 px-3 py-5 sm:px-4 sm:py-8"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="my-auto w-full max-w-3xl rounded-[1.75rem] bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 sm:px-5">
          <h3 className="text-lg font-semibold text-slate-900 sm:text-xl">{title}</h3>
          <button
            className="rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-600"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
        </div>
        <div className="max-h-[calc(100vh-9rem)] overflow-y-auto p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
}

export default Modal;
