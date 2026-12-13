export function formatEventDate(dateStr, options = {}) {
    if (!dateStr) return 'TBD';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return 'TBD';
    return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...options,
    });
}

export function formatEventTime(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function formatPrice(price) {
    if (price === 0) return 'Free';
    if (price == null || Number.isNaN(Number(price))) return '₹—';
    return `₹${Number(price).toLocaleString('en-IN')}`;
}

export function formatCountdown(expiresAt, nowMs = Date.now()) {
    if (!expiresAt) return null;
    const diff = new Date(expiresAt).getTime() - nowMs;
    if (diff <= 0) return '00:00';
    const totalSeconds = Math.floor(diff / 1000);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FALLBACK_GRADIENTS = [
    'linear-gradient(135deg, #2A1F16 0%, #483320 100%)',
    'linear-gradient(135deg, #192118 0%, #2B3B24 100%)',
    'linear-gradient(135deg, #1E1A26 0%, #31293E 100%)',
    'linear-gradient(135deg, #251B14 0%, #3E2D1D 100%)',
    'linear-gradient(135deg, #182127 0%, #243440 100%)',
    'linear-gradient(135deg, #231719 0%, #3A2226 100%)',
];
