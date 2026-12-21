import { useEffect, useId, useRef, type ReactNode } from 'react';

/** Diálogo modal accesible (elemento <dialog> nativo: foco atrapado, Esc cierra, aria-modal implícito). */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Volver',
  danger,
  busy,
  confirmDisabled,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Mientras hay una operación en curso se bloquean los botones (evita el doble clic). */
  busy?: boolean;
  /** Deshabilita «Confirmar» (por ejemplo, si el formulario tiene un conflicto). */
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      aria-labelledby={titleId}
      className="dialog"
    >
      <h3 id={titleId}>{title}</h3>
      <div className="dialog-body">{children}</div>
      <div className="actions dialog-actions">
        <button type="button" className="secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </button>
        <button type="button" className={danger ? 'danger' : ''} onClick={onConfirm} disabled={busy || confirmDisabled}>
          {busy ? 'Procesando…' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
