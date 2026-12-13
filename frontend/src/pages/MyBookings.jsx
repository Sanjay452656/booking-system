import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
    Ticket, Calendar, Clock, Timer, ArrowUpRight,
    CheckCircle2, XCircle, AlertTriangle, RotateCcw,
    QrCode, X, Copy, Printer, CreditCard,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth, useToast } from '../context/contexts';
import { FullPageSpinner } from '../components/Spinner';
import Spinner from '../components/Spinner';
import { formatEventDate, formatEventTime, formatPrice, formatCountdown } from '../utils/format';
import { loadRazorpayScript } from '../utils/razorpay';

function StatusBadge({ status }) {
    const config = {
        PENDING:   { cls: 'badge-pending',   Icon: Timer,        label: 'Hold Active' },
        CONFIRMED: { cls: 'badge-confirmed', Icon: CheckCircle2, label: 'Confirmed' },
        CANCELLED: { cls: 'badge-cancelled', Icon: XCircle,      label: 'Cancelled' },
    };
    const { cls, Icon, label } = config[status] || config.PENDING;
    return (
        <span className={`badge ${cls}`}>
            <Icon size={12} /> {label}
        </span>
    );
}

// Deterministic decorative pass barcode SVG derived from booking ID
function PassBarcode({ code = '' }) {
    const bars = useMemo(() => {
        const seed = code || 'eventify-pass';
        const list = [];
        for (let i = 0; i < 36; i++) {
            const charCode = seed.charCodeAt(i % seed.length);
            const width = (charCode + i) % 3 === 0 ? 3 : (charCode % 2 === 0 ? 2 : 1);
            const gap = ((charCode >> 1) + i) % 2 === 0 ? 2 : 3;
            list.push({ width, gap });
        }
        return list;
    }, [code]);

    let x = 0;
    return (
        <svg viewBox="0 0 180 42" width="100%" height="42" aria-hidden="true" style={{ display: 'block' }}>
            {bars.map((b, idx) => {
                const currentX = x;
                x += b.width + b.gap;
                if (currentX > 176) return null;
                return (
                    <rect
                        key={idx}
                        x={currentX}
                        y={2}
                        width={b.width}
                        height={38}
                        rx={0.5}
                        fill="currentColor"
                        opacity={idx % 5 === 0 ? 0.95 : 0.7}
                    />
                );
            })}
        </svg>
    );
}

function TicketPassModal({ booking, user, onClose }) {
    const toast = useToast();
    if (!booking) return null;

    const ev = booking.event;
    const refCode = booking._id?.slice(-8).toUpperCase() || 'PASS0000';

    const copyRef = async () => {
        try {
            await navigator.clipboard.writeText(booking._id);
            toast.success('Booking ID copied');
        } catch {
            toast.error('Could not copy booking ID');
        }
    };

    return (
        <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Digital Ticket Pass"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="modal-panel">
                {/* Pass Header */}
                <div style={{
                    padding: '1.35rem 1.5rem 1.15rem',
                    background: 'linear-gradient(135deg, rgba(212, 175, 94, 0.16) 0%, rgba(22, 19, 16, 0.95) 100%)',
                    borderBottom: '1px solid var(--color-border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <img src="/logo.svg" alt="" width="20" height="20" />
                        <span style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            letterSpacing: '0.12em',
                            color: 'var(--color-accent)',
                            textTransform: 'uppercase',
                        }}>
                            Admit Pass · #{refCode}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close pass"
                        style={{
                            background: 'rgba(240, 235, 227, 0.06)',
                            border: 'none',
                            borderRadius: '8px',
                            color: 'var(--color-text-secondary)',
                            width: 30,
                            height: 30,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                        }}
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Event Details */}
                <div style={{ padding: '1.5rem' }}>
                    <StatusBadge status={booking.status} />
                    <h2 style={{
                        fontSize: '1.35rem',
                        fontWeight: 800,
                        color: 'var(--color-text-primary)',
                        margin: '0.75rem 0 1.25rem',
                        lineHeight: 1.2,
                        letterSpacing: '-0.02em',
                    }}>
                        {ev?.title || 'Event'}
                    </h2>

                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '1rem',
                        fontSize: '0.84rem',
                    }}>
                        <div>
                            <div className="label">Date</div>
                            <div style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>
                                {ev?.date ? formatEventDate(ev.date) : '—'}
                            </div>
                        </div>
                        <div>
                            <div className="label">Time</div>
                            <div style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>
                                {ev?.date ? formatEventTime(ev.date) : '—'}
                            </div>
                        </div>
                        <div>
                            <div className="label">Attendee</div>
                            <div style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>
                                {user?.name || 'Guest'}
                            </div>
                        </div>
                        <div>
                            <div className="label">Admits</div>
                            <div style={{ color: 'var(--color-accent)', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                                {booking.quantity} {booking.quantity > 1 ? 'SEATS' : 'SEAT'}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Perforated stub */}
                <div className="ticket-perforation" style={{
                    padding: '1.25rem 1.5rem 1.5rem',
                    background: 'rgba(14, 12, 10, 0.55)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                }}>
                    <div style={{ color: 'var(--color-text-primary)' }}>
                        <PassBarcode code={booking._id} />
                    </div>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.72rem',
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--color-text-muted)',
                    }}>
                        <span>REF: {booking._id}</span>
                        <span>{ev?.price != null ? formatPrice(ev.price * booking.quantity) : ''}</span>
                    </div>

                    <div style={{ display: 'flex', gap: '0.625rem' }}>
                        <button type="button" className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={copyRef}>
                            <Copy size={14} /> Copy ID
                        </button>
                        <button type="button" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => window.print()}>
                            <Printer size={14} /> Print Pass
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function CancelConfirmModal({ booking, loading, onConfirm, onClose }) {
    if (!booking) return null;
    return (
        <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm booking cancellation"
            onClick={(e) => {
                if (e.target === e.currentTarget && !loading) onClose();
            }}
        >
            <div className="modal-panel" style={{ maxWidth: '400px', padding: '1.75rem' }}>
                <div style={{
                    width: 44,
                    height: 44,
                    borderRadius: '12px',
                    background: 'var(--color-danger-dim)',
                    color: 'var(--color-danger)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '1rem',
                }}>
                    <AlertTriangle size={22} />
                </div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 0.4rem' }}>
                    Release held seats?
                </h3>
                <p style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)', margin: '0 0 1.35rem', lineHeight: 1.55 }}>
                    Cancelling this reservation for <strong>{booking.event?.title || 'this event'}</strong> will immediately return {booking.quantity} {booking.quantity > 1 ? 'seats' : 'seat'} to public availability.
                </p>
                <div style={{ display: 'flex', gap: '0.625rem', justifyContent: 'flex-end' }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={loading}>
                        Keep Hold
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={onConfirm} disabled={loading}>
                        {loading ? <><Spinner size={14} /> Cancelling…</> : 'Confirm Cancel'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function MyBookings() {
    const { user } = useAuth();
    const toast = useToast();

    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('ALL');
    const [cancellingTarget, setCancellingTarget] = useState(null);
    const [cancelBusy, setCancelBusy] = useState(false);
    const [payingId, setPayingId] = useState(null);
    const [ticketBooking, setTicketBooking] = useState(null);
    const [nowMs, setNowMs] = useState(() => Date.now());

    const fetchBookings = () => {
        setLoading(true);
        setError('');
        API.get('/bookings/my')
            .then((res) => setBookings(res.data))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        fetchBookings();
    }, []);

    // Live 1s ticker when any PENDING booking exists
    const hasPending = bookings.some((b) => b.status === 'PENDING');
    useEffect(() => {
        if (!hasPending) return undefined;
        const interval = setInterval(() => setNowMs(Date.now()), 1000);
        return () => clearInterval(interval);
    }, [hasPending]);

    const handleConfirmCancel = async () => {
        if (!cancellingTarget) return;
        setCancelBusy(true);
        try {
            await API.post('/bookings/cancel', { bookingId: cancellingTarget._id });
            setBookings((prev) =>
                prev.map((b) => (b._id === cancellingTarget._id ? { ...b, status: 'CANCELLED' } : b))
            );
            toast.success('Hold cancelled and seats released.');
            setCancellingTarget(null);
        } catch (err) {
            toast.error(err.message);
        } finally {
            setCancelBusy(false);
        }
    };

    const handleCompletePayment = async (booking) => {
        setPayingId(booking._id);
        try {
            if (booking.event?.price === 0) {
                await API.post('/bookings/confirm', { bookingId: booking._id });
                setBookings((prev) =>
                    prev.map((b) => (b._id === booking._id ? { ...b, status: 'CONFIRMED' } : b))
                );
                toast.success('Reservation confirmed!');
                setPayingId(null);
                return;
            }

            const ok = await loadRazorpayScript();
            if (!ok) {
                toast.error('Could not load payment gateway.');
                setPayingId(null);
                return;
            }

            const oRes = await API.post('/payments/create-order', { bookingId: booking._id });
            const options = {
                key: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_placeholder',
                amount: oRes.data.amount,
                currency: oRes.data.currency,
                name: 'Eventify',
                description: booking.event?.title || 'Event Booking',
                order_id: oRes.data.orderId,
                prefill: { name: user?.name, email: user?.email },
                theme: { color: '#D4AF5E' },
                handler: async (response) => {
                    try {
                        await API.post('/payments/verify', {
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                            bookingId: booking._id,
                        });
                        setBookings((prev) =>
                            prev.map((b) => (b._id === booking._id ? { ...b, status: 'CONFIRMED' } : b))
                        );
                        toast.success('Payment verified. Booking confirmed!');
                    } catch (err) {
                        toast.error(`Verification failed: ${err.message}`);
                    } finally {
                        setPayingId(null);
                    }
                },
                modal: {
                    ondismiss: () => setPayingId(null),
                },
            };

            const rzp = new window.Razorpay(options);
            rzp.open();
        } catch (err) {
            toast.error(err.message);
            setPayingId(null);
        }
    };

    const counts = useMemo(() => ({
        ALL: bookings.length,
        CONFIRMED: bookings.filter((b) => b.status === 'CONFIRMED').length,
        PENDING: bookings.filter((b) => b.status === 'PENDING').length,
        CANCELLED: bookings.filter((b) => b.status === 'CANCELLED').length,
    }), [bookings]);

    const visibleBookings = useMemo(() => {
        if (activeTab === 'ALL') return bookings;
        return bookings.filter((b) => b.status === activeTab);
    }, [bookings, activeTab]);

    return (
        <div className="page-content">
            <div className="container" style={{ padding: '3rem 1.5rem 5rem' }}>
                {/* Header */}
                <div className="anim-fade-up" style={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '1rem',
                    marginBottom: '2rem',
                }}>
                    <div>
                        <span className="section-label" style={{ marginBottom: '0.75rem' }}>
                            <Ticket size={12} /> Wallet &amp; Reservations
                        </span>
                        <h1 style={{
                            fontSize: 'clamp(1.75rem, 3.5vw, 2.35rem)',
                            fontWeight: 800,
                            color: 'var(--color-text-primary)',
                            margin: '0.5rem 0 0.3rem',
                            letterSpacing: '-0.025em',
                        }}>
                            My Bookings
                        </h1>
                        <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', margin: 0 }}>
                            Access confirmed digital passes, resume pending checkouts, or release seat holds.
                        </p>
                    </div>

                    <Link to="/" className="btn btn-secondary btn-sm">
                        Browse More Events <ArrowUpRight size={14} />
                    </Link>
                </div>

                {loading && <FullPageSpinner label="Loading your reservations…" />}

                {error && !loading && (
                    <div className="glass-card" style={{ padding: '2.25rem', textAlign: 'center' }}>
                        <div className="empty-icon" style={{ margin: '0 auto 1rem', color: 'var(--color-danger)' }}>
                            <AlertTriangle size={22} />
                        </div>
                        <p style={{ color: '#E08A8A', margin: '0 0 1rem' }}>{error}</p>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={fetchBookings}>
                            <RotateCcw size={14} /> Try again
                        </button>
                    </div>
                )}

                {!loading && !error && bookings.length === 0 && (
                    <div className="empty-state glass-card">
                        <div className="empty-icon">
                            <Ticket size={24} />
                        </div>
                        <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: 0 }}>
                            No reservations yet
                        </h3>
                        <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', margin: 0, maxWidth: '340px' }}>
                            Your confirmed passes and active seat holds will appear here once you book an event.
                        </p>
                        <Link to="/" className="btn btn-primary btn-sm" style={{ marginTop: '0.4rem' }}>
                            Discover Events <ArrowUpRight size={15} />
                        </Link>
                    </div>
                )}

                {!loading && !error && bookings.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        {/* Filter Tabs */}
                        <div role="tablist" aria-label="Filter bookings by status" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {[
                                { id: 'ALL', label: 'All' },
                                { id: 'CONFIRMED', label: 'Confirmed' },
                                { id: 'PENDING', label: 'Pending' },
                                { id: 'CANCELLED', label: 'Cancelled' },
                            ].map((tab) => {
                                const active = activeTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`filter-pill ${active ? 'active' : ''}`}
                                    >
                                        <span>{tab.label}</span>
                                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', opacity: 0.75 }}>
                                            {counts[tab.id]}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Booking List */}
                        {visibleBookings.length === 0 ? (
                            <div className="glass-card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                                No {activeTab.toLowerCase()} bookings found.
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                                {visibleBookings.map((booking, i) => {
                                    const ev = booking.event;
                                    const isPending = booking.status === 'PENDING';
                                    const isConfirmed = booking.status === 'CONFIRMED';
                                    const countdown = isPending && booking.expiresAt
                                        ? formatCountdown(booking.expiresAt, nowMs)
                                        : null;
                                    const isExpired = countdown === '00:00';

                                    const accentBar = isConfirmed
                                        ? 'var(--color-success)'
                                        : isPending
                                            ? 'var(--color-warning)'
                                            : 'var(--color-danger)';

                                    return (
                                        <article
                                            key={booking._id}
                                            className={`glass-card anim-fade-up anim-delay-${Math.min((i % 6) + 1, 6)}`}
                                            style={{
                                                padding: '1.35rem 1.5rem',
                                                display: 'flex',
                                                gap: '1.25rem',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                flexWrap: 'wrap',
                                                borderLeft: `3px solid ${accentBar}`,
                                            }}
                                        >
                                            {/* Left Info */}
                                            <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                                                    <StatusBadge status={booking.status} />
                                                    {isPending && countdown && (
                                                        <span style={{
                                                            fontSize: '0.74rem',
                                                            fontFamily: 'var(--font-mono)',
                                                            color: isExpired ? 'var(--color-danger)' : 'var(--color-warning)',
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '0.3rem',
                                                        }}>
                                                            <Clock size={12} />
                                                            {isExpired ? 'Hold expired' : `Expires in ${countdown}`}
                                                        </span>
                                                    )}
                                                    <span style={{
                                                        fontSize: '0.72rem',
                                                        fontFamily: 'var(--font-mono)',
                                                        color: 'var(--color-text-muted)',
                                                    }}>
                                                        #{booking._id.slice(-6).toUpperCase()}
                                                    </span>
                                                </div>

                                                <h3 style={{
                                                    fontSize: '1.08rem',
                                                    fontWeight: 700,
                                                    color: 'var(--color-text-primary)',
                                                    margin: 0,
                                                    letterSpacing: '-0.015em',
                                                }}>
                                                    {ev?.title || 'Event Unavailable'}
                                                </h3>

                                                <div style={{ display: 'flex', gap: '1.15rem', flexWrap: 'wrap', fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
                                                    {ev?.date && (
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                                            <Calendar size={13} style={{ color: 'var(--color-accent)' }} />
                                                            {formatEventDate(ev.date)}
                                                        </span>
                                                    )}
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                                        <Ticket size={13} style={{ color: 'var(--color-accent)' }} />
                                                        {booking.quantity} {booking.quantity > 1 ? 'seats' : 'seat'}
                                                    </span>
                                                    {ev?.price != null && (
                                                        <span className="price-tag" style={{ fontSize: '0.82rem' }}>
                                                            {formatPrice(ev.price * booking.quantity)}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Right Actions */}
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                                                {ev?._id && (
                                                    <Link to={`/events/${ev._id}`} className="btn btn-ghost btn-sm">
                                                        Event Details
                                                    </Link>
                                                )}

                                                {isConfirmed && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-primary btn-sm"
                                                        onClick={() => setTicketBooking(booking)}
                                                    >
                                                        <QrCode size={14} /> View Pass
                                                    </button>
                                                )}

                                                {isPending && !isExpired && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="btn btn-primary btn-sm"
                                                            onClick={() => handleCompletePayment(booking)}
                                                            disabled={payingId === booking._id}
                                                        >
                                                            {payingId === booking._id ? (
                                                                <><Spinner size={13} /> Processing…</>
                                                            ) : (
                                                                <><CreditCard size={14} /> {ev?.price === 0 ? 'Confirm' : 'Complete Payment'}</>
                                                            )}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-danger btn-sm"
                                                            onClick={() => setCancellingTarget(booking)}
                                                        >
                                                            Cancel Hold
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>

            <TicketPassModal
                booking={ticketBooking}
                user={user}
                onClose={() => setTicketBooking(null)}
            />

            <CancelConfirmModal
                booking={cancellingTarget}
                loading={cancelBusy}
                onConfirm={handleConfirmCancel}
                onClose={() => setCancellingTarget(null)}
            />
        </div>
    );
}
