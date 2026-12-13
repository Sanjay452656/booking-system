import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    ArrowLeft, Calendar, Clock, MapPin, Users, User,
    Share2, CalendarPlus, ShieldCheck, Minus, Plus,
    CheckCircle2, AlertTriangle, Flame, Ticket, Timer, XCircle,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth, useToast } from '../context/contexts';
import { FullPageSpinner } from '../components/Spinner';
import Spinner from '../components/Spinner';
import {
    formatEventDate,
    formatEventTime,
    formatPrice,
    formatCountdown,
    FALLBACK_GRADIENTS,
} from '../utils/format';
import { loadRazorpayScript } from '../utils/razorpay';

function downloadIcsFile(event) {
    const start = new Date(event.date);
    if (Number.isNaN(start.getTime())) return;
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    const toIcsDate = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const esc = (str = '') => String(str).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');

    const ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Eventify//Live Events//EN',
        'BEGIN:VEVENT',
        `UID:${event._id}@eventify`,
        `DTSTAMP:${toIcsDate(new Date())}`,
        `DTSTART:${toIcsDate(start)}`,
        `DTEND:${toIcsDate(end)}`,
        `SUMMARY:${esc(event.title)}`,
        `DESCRIPTION:${esc(event.description || '')}`,
        `LOCATION:${esc(event.location || '')}`,
        'END:VEVENT',
        'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(event.title || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

export default function EventDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const toast = useToast();

    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [quantity, setQuantity] = useState(1);
    const [bookingLoading, setBookingLoading] = useState(false);
    const [booked, setBooked] = useState(false);
    const [pendingHold, setPendingHold] = useState(null); // { _id, quantity, expiresAt }
    const [nowMs, setNowMs] = useState(() => Date.now());

    useEffect(() => {
        setLoading(true);
        API.get(`/events/${id}`)
            .then((res) => setEvent(res.data))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, [id]);

    // Tick countdown when a seat hold is active
    useEffect(() => {
        if (!pendingHold?.expiresAt) return undefined;
        const interval = setInterval(() => {
            const now = Date.now();
            setNowMs(now);
            if (new Date(pendingHold.expiresAt).getTime() <= now) {
                setPendingHold(null);
                toast.info('Your 5-minute seat hold expired.');
            }
        }, 1000);
        return () => clearInterval(interval);
    }, [pendingHold, toast]);

    const openRazorpayForBooking = async (hold) => {
        const ok = await loadRazorpayScript();
        if (!ok) {
            toast.error('Could not load payment gateway. Please try again.');
            setBookingLoading(false);
            return;
        }

        const oRes = await API.post('/payments/create-order', { bookingId: hold._id });

        const options = {
            key: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_placeholder',
            amount: oRes.data.amount,
            currency: oRes.data.currency,
            name: 'Eventify',
            description: `${event.title} (${hold.quantity} ${hold.quantity > 1 ? 'seats' : 'seat'})`,
            order_id: oRes.data.orderId,
            prefill: { name: user.name, email: user.email },
            theme: { color: '#D4AF5E' },

            handler: async (response) => {
                try {
                    await API.post('/payments/verify', {
                        razorpay_order_id: response.razorpay_order_id,
                        razorpay_payment_id: response.razorpay_payment_id,
                        razorpay_signature: response.razorpay_signature,
                        bookingId: hold._id,
                    });
                    setPendingHold(null);
                    setBooked(true);
                    toast.success('Payment verified. Your seats are confirmed!');
                } catch (err) {
                    toast.error(`Verification failed: ${err.message}`);
                } finally {
                    setBookingLoading(false);
                }
            },

            modal: {
                ondismiss: () => {
                    setBookingLoading(false);
                    toast.info('Checkout paused — your seats remain held for 5 minutes.');
                },
            },
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
    };

    const handleBook = async () => {
        if (!user) {
            navigate('/login');
            return;
        }

        setBookingLoading(true);
        try {
            // Create PENDING booking & reserve seats atomically
            const bRes = await API.post('/bookings', { eventId: event._id, quantity });
            const created = bRes.data.booking;
            const hold = {
                _id: created._id,
                quantity,
                expiresAt: created.expiresAt,
            };

            setEvent((prev) => ({
                ...prev,
                availableSeats: Math.max(0, prev.availableSeats - quantity),
            }));

            // Free events bypass Razorpay and confirm directly
            if (event.price === 0) {
                await API.post('/bookings/confirm', { bookingId: created._id });
                setBooked(true);
                setBookingLoading(false);
                toast.success('Reservation confirmed! Check your pass in My Bookings.');
                return;
            }

            setPendingHold(hold);
            await openRazorpayForBooking(hold);
        } catch (err) {
            toast.error(err.message);
            setBookingLoading(false);
        }
    };

    const handleResumePayment = async () => {
        if (!pendingHold) return;
        setBookingLoading(true);
        try {
            await openRazorpayForBooking(pendingHold);
        } catch (err) {
            toast.error(err.message);
            setBookingLoading(false);
        }
    };

    const handleReleaseHold = async () => {
        if (!pendingHold) return;
        setBookingLoading(true);
        try {
            await API.post('/bookings/cancel', { bookingId: pendingHold._id });
            setEvent((prev) => ({
                ...prev,
                availableSeats: prev.availableSeats + pendingHold.quantity,
            }));
            setPendingHold(null);
            toast.info('Seat hold released.');
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBookingLoading(false);
        }
    };

    const handleShare = async () => {
        try {
            if (navigator.share) {
                await navigator.share({ title: event.title, url: window.location.href });
            } else {
                await navigator.clipboard.writeText(window.location.href);
                toast.success('Event link copied to clipboard');
            }
        } catch {
            // User cancelled native share sheet
        }
    };

    if (loading) {
        return <div className="page-content"><FullPageSpinner label="Loading event details…" /></div>;
    }

    if (error || !event) {
        return (
            <div className="page-content container" style={{ paddingTop: '6rem', textAlign: 'center' }}>
                <div className="glass-card" style={{ maxWidth: '460px', margin: '0 auto', padding: '2.5rem' }}>
                    <div className="empty-icon" style={{ margin: '0 auto 1rem', color: 'var(--color-danger)' }}>
                        <AlertTriangle size={24} />
                    </div>
                    <h2 style={{ color: 'var(--color-text-primary)', margin: '0 0 0.5rem' }}>Event not found</h2>
                    <p style={{ color: 'var(--color-text-secondary)', margin: '0 0 1.5rem', fontSize: '0.88rem' }}>
                        {error || 'This event may have been removed or the link is invalid.'}
                    </p>
                    <Link to="/" className="btn btn-primary">
                        <ArrowLeft size={16} /> Back to Discover
                    </Link>
                </div>
            </div>
        );
    }

    const gradient = FALLBACK_GRADIENTS[(event._id?.charCodeAt(0) || 0) % FALLBACK_GRADIENTS.length];
    const soldOut = event.availableSeats === 0;
    const seatsLow = event.availableSeats > 0 && event.availableSeats <= Math.min(20, Math.ceil(event.totalSeats * 0.2));
    const fillPercent = event.totalSeats > 0
        ? Math.round((event.availableSeats / event.totalSeats) * 100)
        : 0;
    const holdCountdown = pendingHold ? formatCountdown(pendingHold.expiresAt, nowMs) : null;

    return (
        <div className="page-content">
            {/* ── Hero Banner ─────────────────────────────────────────── */}
            <div style={{
                minHeight: '340px',
                position: 'relative',
                overflow: 'hidden',
                background: event.image ? '#0E0C0A' : gradient,
                display: 'flex',
                alignItems: 'flex-end',
                borderBottom: '1px solid var(--color-border-subtle)',
            }}>
                {event.image && (
                    <div style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundImage: `url(${event.image})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center 40%',
                    }} />
                )}

                <div style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(to bottom, rgba(14,12,10,0.3) 0%, rgba(14,12,10,0.92) 100%)',
                }} />

                <div className="container" style={{ position: 'relative', zIndex: 2, padding: '2.5rem 1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                        <Link
                            to="/"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                color: 'var(--color-text-primary)',
                                fontSize: '0.82rem',
                                textDecoration: 'none',
                                padding: '0.4rem 0.75rem',
                                borderRadius: '8px',
                                background: 'rgba(14, 12, 10, 0.6)',
                                border: '1px solid rgba(240, 235, 227, 0.14)',
                                backdropFilter: 'blur(10px)',
                            }}
                        >
                            <ArrowLeft size={14} /> All Events
                        </Link>

                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={handleShare}>
                                <Share2 size={14} /> Share
                            </button>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadIcsFile(event)}>
                                <CalendarPlus size={14} /> Add to Calendar
                            </button>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                        {event.category && (
                            <span className="badge badge-category">{event.category}</span>
                        )}
                        <span className="badge badge-seats-ok">{formatPrice(event.price)}</span>
                    </div>

                    <h1 style={{
                        fontSize: 'clamp(1.75rem, 4.2vw, 2.75rem)',
                        fontWeight: 800,
                        color: 'var(--color-text-primary)',
                        lineHeight: 1.12,
                        letterSpacing: '-0.025em',
                        margin: 0,
                        maxWidth: '820px',
                    }}>
                        {event.title}
                    </h1>
                </div>
            </div>

            {/* ── Main Content Grid ───────────────────────────────────── */}
            <div className="container" style={{ padding: '2.5rem 1.5rem 5rem' }}>
                <div className="detail-grid">
                    {/* Left: Details */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        {/* Key metadata cards */}
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                            gap: '0.85rem',
                        }}>
                            {[
                                {
                                    icon: <Calendar size={16} />,
                                    label: 'Date',
                                    value: formatEventDate(event.date, { weekday: 'short' }),
                                },
                                {
                                    icon: <Clock size={16} />,
                                    label: 'Start Time',
                                    value: formatEventTime(event.date) || 'Scheduled',
                                },
                                ...(event.location ? [{
                                    icon: <MapPin size={16} />,
                                    label: 'Venue',
                                    value: event.location,
                                }] : []),
                                {
                                    icon: <User size={16} />,
                                    label: 'Hosted by',
                                    value: event.organiser?.name || event.organiser?.email || 'Eventify Host',
                                },
                            ].map(({ icon, label, value }) => (
                                <div key={label} className="glass-card" style={{ padding: '1rem 1.125rem', display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                                    <div style={{
                                        width: 34,
                                        height: 34,
                                        borderRadius: '9px',
                                        background: 'var(--color-accent-dim)',
                                        color: 'var(--color-accent)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        flexShrink: 0,
                                    }}>
                                        {icon}
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{
                                            fontSize: '0.68rem',
                                            fontFamily: 'var(--font-mono)',
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.08em',
                                            color: 'var(--color-text-muted)',
                                            marginBottom: '2px',
                                        }}>
                                            {label}
                                        </div>
                                        <div style={{
                                            fontSize: '0.88rem',
                                            fontWeight: 600,
                                            color: 'var(--color-text-primary)',
                                            wordBreak: 'break-word',
                                        }}>
                                            {value}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Seat Availability */}
                        <div className="glass-card" style={{ padding: '1.35rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    fontFamily: 'var(--font-mono)',
                                    letterSpacing: '0.08em',
                                    color: 'var(--color-text-secondary)',
                                    textTransform: 'uppercase',
                                }}>
                                    <Users size={14} /> Seat Availability
                                </span>
                                <span style={{
                                    fontSize: '0.82rem',
                                    fontWeight: 700,
                                    fontFamily: 'var(--font-mono)',
                                    color: soldOut ? 'var(--color-danger)' : seatsLow ? 'var(--color-warning)' : 'var(--color-success)',
                                }}>
                                    {soldOut ? 'Sold Out' : `${event.availableSeats} / ${event.totalSeats} open`}
                                </span>
                            </div>
                            <div style={{
                                height: '7px',
                                background: 'rgba(240, 235, 227, 0.08)',
                                borderRadius: '99px',
                                overflow: 'hidden',
                            }}>
                                <div style={{
                                    height: '100%',
                                    borderRadius: '99px',
                                    width: `${fillPercent}%`,
                                    background: soldOut
                                        ? 'var(--color-danger)'
                                        : seatsLow
                                            ? 'var(--color-warning)'
                                            : 'var(--color-accent)',
                                    transition: 'width 0.5s var(--ease-spring)',
                                }} />
                            </div>
                        </div>

                        {/* About */}
                        {event.description && (
                            <div className="glass-card" style={{ padding: '1.5rem' }}>
                                <h2 style={{
                                    fontSize: '1.05rem',
                                    fontWeight: 700,
                                    color: 'var(--color-text-primary)',
                                    margin: '0 0 0.85rem',
                                }}>
                                    About this event
                                </h2>
                                <p style={{
                                    color: 'var(--color-text-secondary)',
                                    lineHeight: 1.75,
                                    fontSize: '0.94rem',
                                    margin: 0,
                                    whiteSpace: 'pre-line',
                                }}>
                                    {event.description}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Right: Sticky Booking Widget */}
                    <aside style={{ position: 'sticky', top: '84px' }}>
                        {booked ? (
                            <div className="glass-card anim-scale-in" style={{ padding: '2rem', textAlign: 'center' }}>
                                <div style={{
                                    width: 56,
                                    height: 56,
                                    borderRadius: '50%',
                                    margin: '0 auto 1rem',
                                    background: 'var(--color-success-dim)',
                                    color: 'var(--color-success)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}>
                                    <CheckCircle2 size={28} />
                                </div>
                                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 0.4rem' }}>
                                    You&apos;re on the list
                                </h3>
                                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', margin: '0 0 1.5rem', lineHeight: 1.55 }}>
                                    {quantity} {quantity > 1 ? 'seats' : 'seat'} confirmed for {event.title}. Your digital pass is ready.
                                </p>
                                <Link to="/bookings" className="btn btn-primary" style={{ width: '100%' }}>
                                    <Ticket size={16} /> View My Ticket Pass
                                </Link>
                            </div>
                        ) : pendingHold ? (
                            <div className="glass-card anim-scale-in" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <span className="badge badge-pending">
                                        <Timer size={12} /> Hold Active
                                    </span>
                                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '1rem', fontWeight: 700, color: 'var(--color-warning)' }}>
                                        {holdCountdown}
                                    </span>
                                </div>

                                <div>
                                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 0.35rem' }}>
                                        Complete your payment
                                    </h3>
                                    <p style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.5 }}>
                                        We&apos;re holding <strong>{pendingHold.quantity}</strong> {pendingHold.quantity > 1 ? 'seats' : 'seat'} for you. Complete checkout before the timer ends.
                                    </p>
                                </div>

                                <div style={{
                                    padding: '0.9rem 1rem',
                                    borderRadius: '10px',
                                    background: 'rgba(14, 12, 10, 0.55)',
                                    border: '1px solid var(--color-border-subtle)',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                }}>
                                    <span style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>Amount due</span>
                                    <span className="price-tag" style={{ fontSize: '1.1rem' }}>
                                        {formatPrice(event.price * pendingHold.quantity)}
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    className="btn btn-primary btn-lg"
                                    onClick={handleResumePayment}
                                    disabled={bookingLoading}
                                    style={{ width: '100%' }}
                                >
                                    {bookingLoading ? <><Spinner size={18} /> Opening checkout…</> : 'Resume Payment'}
                                </button>

                                <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    onClick={handleReleaseHold}
                                    disabled={bookingLoading}
                                    style={{ width: '100%' }}
                                >
                                    <XCircle size={14} /> Release Seat Hold
                                </button>
                            </div>
                        ) : (
                            <div className="glass-card" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                                    <div>
                                        <h3 style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 0.2rem' }}>
                                            Reserve Seats
                                        </h3>
                                        <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', margin: 0 }}>
                                            5-minute hold during checkout
                                        </p>
                                    </div>
                                    <span className="price-tag" style={{ fontSize: '1.2rem' }}>
                                        {formatPrice(event.price)}
                                    </span>
                                </div>

                                <div className="divider" style={{ margin: 0 }} />

                                {/* Quantity selector + quick presets */}
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <span className="label" style={{ marginBottom: 0 }}>Ticket Quantity</span>
                                        {!soldOut && (
                                            <div style={{ display: 'flex', gap: '0.35rem' }}>
                                                {[1, 2, 4].filter((n) => n <= event.availableSeats).map((preset) => (
                                                    <button
                                                        key={preset}
                                                        type="button"
                                                        onClick={() => setQuantity(preset)}
                                                        style={{
                                                            padding: '2px 8px',
                                                            borderRadius: '6px',
                                                            fontSize: '0.72rem',
                                                            fontFamily: 'var(--font-mono)',
                                                            cursor: 'pointer',
                                                            border: quantity === preset
                                                                ? '1px solid rgba(212, 175, 94, 0.5)'
                                                                : '1px solid var(--color-border-subtle)',
                                                            background: quantity === preset ? 'var(--color-accent-dim)' : 'transparent',
                                                            color: quantity === preset ? 'var(--color-accent)' : 'var(--color-text-muted)',
                                                        }}
                                                    >
                                                        {preset}x
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="qty-stepper">
                                        <button
                                            type="button"
                                            className="qty-btn"
                                            aria-label="Decrease quantity"
                                            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                                            disabled={quantity <= 1 || soldOut}
                                        >
                                            <Minus size={16} />
                                        </button>
                                        <span className="qty-value">{soldOut ? 0 : quantity}</span>
                                        <button
                                            type="button"
                                            className="qty-btn"
                                            aria-label="Increase quantity"
                                            onClick={() => setQuantity((q) => Math.min(event.availableSeats, q + 1))}
                                            disabled={quantity >= event.availableSeats || soldOut}
                                        >
                                            <Plus size={16} />
                                        </button>
                                    </div>
                                </div>

                                {/* Price breakdown */}
                                <div style={{
                                    background: 'rgba(14, 12, 10, 0.55)',
                                    border: '1px solid var(--color-border-subtle)',
                                    borderRadius: '10px',
                                    padding: '1rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.55rem',
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', color: 'var(--color-text-secondary)' }}>
                                        <span>{formatPrice(event.price)} × {quantity} {quantity > 1 ? 'seats' : 'seat'}</span>
                                        <span style={{ fontFamily: 'var(--font-mono)' }}>{formatPrice(event.price * quantity)}</span>
                                    </div>
                                    <div style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        fontSize: '1rem',
                                        fontWeight: 700,
                                        color: 'var(--color-text-primary)',
                                        borderTop: '1px solid var(--color-border-subtle)',
                                        paddingTop: '0.6rem',
                                    }}>
                                        <span>Total</span>
                                        <span className="price-tag" style={{ fontSize: '1.08rem' }}>
                                            {event.price === 0 ? 'Free' : formatPrice(event.price * quantity)}
                                        </span>
                                    </div>
                                </div>

                                {seatsLow && (
                                    <div style={{
                                        background: 'var(--color-warning-dim)',
                                        border: '1px solid rgba(196, 136, 74, 0.28)',
                                        borderRadius: '9px',
                                        padding: '0.65rem 0.85rem',
                                        fontSize: '0.8rem',
                                        color: '#E3A765',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.5rem',
                                    }}>
                                        <Flame size={15} style={{ flexShrink: 0 }} />
                                        <span>Only {event.availableSeats} seats remaining.</span>
                                    </div>
                                )}

                                {soldOut ? (
                                    <button type="button" className="btn btn-secondary btn-lg" disabled style={{ width: '100%' }}>
                                        Sold Out
                                    </button>
                                ) : !user ? (
                                    <Link to="/login" className="btn btn-primary btn-lg" style={{ width: '100%' }}>
                                        Sign in to Reserve
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-lg"
                                        onClick={handleBook}
                                        disabled={bookingLoading}
                                        style={{ width: '100%' }}
                                    >
                                        {bookingLoading ? (
                                            <><Spinner size={18} /> Processing…</>
                                        ) : event.price === 0 ? (
                                            <><Ticket size={17} /> Confirm Free Seat{quantity > 1 ? 's' : ''}</>
                                        ) : (
                                            <>Proceed to Checkout</>
                                        )}
                                    </button>
                                )}

                                <p style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.4rem',
                                    margin: 0,
                                    fontSize: '0.74rem',
                                    color: 'var(--color-text-muted)',
                                }}>
                                    <ShieldCheck size={14} />
                                    {event.price === 0 ? 'Instant confirmation · No card required' : 'Encrypted checkout powered by Razorpay'}
                                </p>
                            </div>
                        )}
                    </aside>
                </div>
            </div>
        </div>
    );
}
