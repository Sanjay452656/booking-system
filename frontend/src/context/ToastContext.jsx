import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { Check, AlertCircle, Info, X } from 'lucide-react';
import { ToastContext } from './contexts';

let toastId = 0;

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const timersRef = useRef(new Map());

    const removeToast = useCallback((id) => {
        const timer = timersRef.current.get(id);
        if (timer) {
            clearTimeout(timer);
            timersRef.current.delete(id);
        }
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const addToast = useCallback((message, type = 'info', duration = 4200) => {
        const id = ++toastId;
        setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
        const timer = setTimeout(() => {
            timersRef.current.delete(id);
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, duration);
        timersRef.current.set(id, timer);
    }, []);

    useEffect(() => {
        const timers = timersRef.current;
        return () => {
            timers.forEach((timer) => clearTimeout(timer));
            timers.clear();
        };
    }, []);

    const toast = useMemo(() => ({
        success: (msg) => addToast(msg, 'success'),
        error:   (msg) => addToast(msg, 'error'),
        info:    (msg) => addToast(msg, 'info'),
    }), [addToast]);

    return (
        <ToastContext.Provider value={toast}>
            {children}
            <ToastRenderer toasts={toasts} onRemove={removeToast} />
        </ToastContext.Provider>
    );
}

function ToastRenderer({ toasts, onRemove }) {
    const icons = {
        success: <Check size={16} strokeWidth={2.5} />,
        error:   <AlertCircle size={16} strokeWidth={2.2} />,
        info:    <Info size={16} strokeWidth={2.2} />,
    };

    return (
        <div className="toast-container" role="region" aria-label="Notifications">
            {toasts.map((t) => (
                <div
                    key={t.id}
                    className={`toast toast-${t.type}`}
                    role="status"
                >
                    <span style={{ display: 'flex', flexShrink: 0 }}>{icons[t.type]}</span>
                    <span style={{ flex: 1, lineHeight: 1.4, color: 'var(--color-text-primary)' }}>{t.message}</span>
                    <button
                        type="button"
                        onClick={() => onRemove(t.id)}
                        aria-label="Dismiss notification"
                        style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            opacity: 0.55,
                            color: 'var(--color-text-secondary)',
                            display: 'flex',
                            padding: '2px',
                        }}
                    >
                        <X size={15} />
                    </button>
                </div>
            ))}
        </div>
    );
}

