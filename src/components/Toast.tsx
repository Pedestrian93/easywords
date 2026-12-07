import { CheckCircle2, X } from "lucide-react";

export interface ToastState {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastProps {
  toast: ToastState | null;
  onClose: () => void;
}

export function Toast({ toast, onClose }: ToastProps) {
  if (!toast) return null;
  return (
    <div className="toast" role="status">
      <CheckCircle2 size={19} />
      <span>{toast.message}</span>
      {toast.actionLabel && toast.onAction ? (
        <button
          type="button"
          onClick={() => {
            toast.onAction?.();
            onClose();
          }}
        >
          {toast.actionLabel}
        </button>
      ) : null}
      <button className="toast-close" type="button" aria-label="关闭提示" onClick={onClose}>
        <X size={16} />
      </button>
    </div>
  );
}
