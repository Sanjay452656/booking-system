export default function Spinner({ size = 22, className = '' }) {
    return (
        <div
            className={`anim-spin ${className}`}
            aria-hidden="true"
            style={{
                width: size,
                height: size,
                borderRadius: '50%',
                border: '2px solid rgba(212, 175, 94, 0.2)',
                borderTopColor: 'var(--color-accent)',
                flexShrink: 0,
            }}
        />
    );
}

export function FullPageSpinner({ label = 'Curating events…' }) {
    return (
        <div
            role="status"
            aria-live="polite"
            style={{
                minHeight: '55vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column',
                gap: '1rem',
            }}
        >
            <Spinner size={36} />
            <span style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', fontFamily: 'var(--font-mono)' }}>
                {label}
            </span>
        </div>
    );
}
