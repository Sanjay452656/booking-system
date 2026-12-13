import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Sparkles, Calendar, Users, ArrowRight,
    AlertCircle, Eye, Lightbulb,
} from 'lucide-react';
import API from '../api/axios';
import { useToast } from '../context/contexts';
import Spinner from '../components/Spinner';
import { formatEventDate, formatEventTime, formatPrice, FALLBACK_GRADIENTS } from '../utils/format';

function toLocalDatetimeInput(daysAhead, hour = 19) {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    d.setHours(hour, 0, 0, 0);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function CreateEvent() {
    const [form, setForm] = useState({
        title: '',
        description: '',
        date: '',
        price: '',
        totalSeats: '',
    });
    const [isFree, setIsFree] = useState(false);
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);

    const toast = useToast();
    const navigate = useNavigate();

    const handleChange = (e) => {
        const { id, value } = e.target;
        setErrors((prev) => ({ ...prev, [id]: '' }));
        setForm((prev) => ({ ...prev, [id]: value }));
    };

    const toggleFree = (free) => {
        setIsFree(free);
        setErrors((prev) => ({ ...prev, price: '' }));
        setForm((prev) => ({ ...prev, price: free ? '0' : (prev.price === '0' ? '' : prev.price) }));
    };

    const validate = () => {
        const errs = {};
        if (form.title.trim().length < 3) errs.title = 'Title must be at least 3 characters';
        if (form.title.trim().length > 100) errs.title = 'Title cannot exceed 100 characters';
        if (form.description.length > 500) errs.description = 'Description cannot exceed 500 characters';
        if (!form.date) {
            errs.date = 'Date and time are required';
        } else if (new Date(form.date) <= new Date()) {
            errs.date = 'Event date must be in the future';
        }
        const effectivePrice = isFree ? 0 : Number(form.price);
        if (!isFree && (form.price === '' || Number.isNaN(effectivePrice) || effectivePrice < 0)) {
            errs.price = 'Enter a valid ticket price';
        }
        const seatsNum = Number(form.totalSeats);
        if (!form.totalSeats || !Number.isInteger(seatsNum) || seatsNum < 1) {
            errs.totalSeats = 'Must have at least 1 whole seat';
        }
        return errs;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const errs = validate();
        if (Object.keys(errs).length) {
            setErrors(errs);
            return;
        }

        setLoading(true);
        try {
            const payload = {
                title: form.title.trim(),
                date: new Date(form.date).toISOString(),
                price: isFree ? 0 : Number(form.price),
                totalSeats: Number(form.totalSeats),
                ...(form.description.trim() ? { description: form.description.trim() } : {}),
            };
            const res = await API.post('/events', payload);
            toast.success('Event published live!');
            navigate(`/events/${res.data._id}`);
        } catch (err) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    };

    const previewPrice = isFree ? 0 : (form.price === '' ? null : Number(form.price));
    const previewSeats = form.totalSeats ? Number(form.totalSeats) : null;

    return (
        <div className="page-content">
            <div className="container" style={{ padding: '3rem 1.5rem 5rem', maxWidth: '1040px' }}>
                {/* Header */}
                <div className="anim-fade-up" style={{ marginBottom: '2.25rem' }}>
                    <span className="section-label" style={{ marginBottom: '0.75rem' }}>
                        <Sparkles size={12} /> Organizer Studio
                    </span>
                    <h1 style={{
                        fontSize: 'clamp(1.75rem, 3.5vw, 2.35rem)',
                        fontWeight: 800,
                        color: 'var(--color-text-primary)',
                        margin: '0.5rem 0 0.35rem',
                        letterSpacing: '-0.025em',
                    }}>
                        Publish an Event
                    </h1>
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.92rem', margin: 0 }}>
                        Configure ticketing, capacity, and schedule with a live listing preview.
                    </p>
                </div>

                <div className="create-grid">
                    {/* Form */}
                    <form
                        onSubmit={handleSubmit}
                        className="glass-card anim-fade-up"
                        style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.35rem' }}
                    >
                        {/* Title */}
                        <div className="form-group">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <label className="label" htmlFor="title" style={{ marginBottom: 0 }}>
                                    Event Title <span style={{ color: 'var(--color-danger)' }}>*</span>
                                </label>
                                <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--color-text-muted)' }}>
                                    {form.title.length}/100
                                </span>
                            </div>
                            <input
                                id="title"
                                type="text"
                                maxLength={100}
                                className={`input ${errors.title ? 'input-error' : ''}`}
                                placeholder="e.g. Midnight Acoustic Sessions"
                                value={form.title}
                                onChange={handleChange}
                            />
                            {errors.title && (
                                <span className="error-text"><AlertCircle size={13} /> {errors.title}</span>
                            )}
                        </div>

                        {/* Description */}
                        <div className="form-group">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <label className="label" htmlFor="description" style={{ marginBottom: 0 }}>
                                    Description
                                </label>
                                <span style={{
                                    fontSize: '0.7rem',
                                    fontFamily: 'var(--font-mono)',
                                    color: form.description.length > 460 ? 'var(--color-warning)' : 'var(--color-text-muted)',
                                }}>
                                    {form.description.length}/500
                                </span>
                            </div>
                            <textarea
                                id="description"
                                maxLength={500}
                                className={`input ${errors.description ? 'input-error' : ''}`}
                                placeholder="Share highlights, lineup, dress code, or what attendees should bring…"
                                value={form.description}
                                onChange={handleChange}
                                rows={4}
                                style={{ resize: 'vertical', minHeight: '112px' }}
                            />
                            {errors.description && (
                                <span className="error-text"><AlertCircle size={13} /> {errors.description}</span>
                            )}
                        </div>

                        {/* Date & Quick Presets */}
                        <div className="form-group">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                                <label className="label" htmlFor="date" style={{ marginBottom: 0 }}>
                                    Date &amp; Start Time <span style={{ color: 'var(--color-danger)' }}>*</span>
                                </label>
                                <div style={{ display: 'flex', gap: '0.35rem' }}>
                                    {[
                                        { label: '+7 days', days: 7 },
                                        { label: '+14 days', days: 14 },
                                        { label: '+30 days', days: 30 },
                                    ].map((preset) => (
                                        <button
                                            key={preset.days}
                                            type="button"
                                            onClick={() => {
                                                setErrors((prev) => ({ ...prev, date: '' }));
                                                setForm((prev) => ({ ...prev, date: toLocalDatetimeInput(preset.days) }));
                                            }}
                                            style={{
                                                padding: '2px 8px',
                                                borderRadius: '6px',
                                                fontSize: '0.7rem',
                                                fontFamily: 'var(--font-mono)',
                                                background: 'var(--color-surface-elevated)',
                                                border: '1px solid var(--color-border-subtle)',
                                                color: 'var(--color-text-secondary)',
                                                cursor: 'pointer',
                                            }}
                                        >
                                            {preset.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <input
                                id="date"
                                type="datetime-local"
                                className={`input ${errors.date ? 'input-error' : ''}`}
                                value={form.date}
                                onChange={handleChange}
                            />
                            {errors.date && (
                                <span className="error-text"><AlertCircle size={13} /> {errors.date}</span>
                            )}
                        </div>

                        {/* Pricing & Capacity */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                            <div className="form-group">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <label className="label" htmlFor="price" style={{ marginBottom: 0 }}>
                                        Ticket Price (₹) <span style={{ color: 'var(--color-danger)' }}>*</span>
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => toggleFree(!isFree)}
                                        style={{
                                            padding: '2px 8px',
                                            borderRadius: '6px',
                                            fontSize: '0.7rem',
                                            fontFamily: 'var(--font-mono)',
                                            cursor: 'pointer',
                                            border: isFree ? '1px solid rgba(90, 158, 114, 0.4)' : '1px solid var(--color-border-subtle)',
                                            background: isFree ? 'var(--color-success-dim)' : 'var(--color-surface-elevated)',
                                            color: isFree ? 'var(--color-success)' : 'var(--color-text-secondary)',
                                        }}
                                    >
                                        {isFree ? 'Free Event' : 'Make Free'}
                                    </button>
                                </div>
                                <input
                                    id="price"
                                    type="number"
                                    min={0}
                                    step="1"
                                    disabled={isFree}
                                    className={`input ${errors.price ? 'input-error' : ''}`}
                                    placeholder={isFree ? '0 (Free entry)' : 'e.g. 999'}
                                    value={isFree ? '0' : form.price}
                                    onChange={handleChange}
                                />
                                {errors.price && (
                                    <span className="error-text"><AlertCircle size={13} /> {errors.price}</span>
                                )}
                            </div>

                            <div className="form-group">
                                <label className="label" htmlFor="totalSeats" style={{ marginBottom: '2px' }}>
                                    Total Capacity <span style={{ color: 'var(--color-danger)' }}>*</span>
                                </label>
                                <input
                                    id="totalSeats"
                                    type="number"
                                    min={1}
                                    step="1"
                                    className={`input ${errors.totalSeats ? 'input-error' : ''}`}
                                    placeholder="e.g. 150"
                                    value={form.totalSeats}
                                    onChange={handleChange}
                                />
                                {errors.totalSeats && (
                                    <span className="error-text"><AlertCircle size={13} /> {errors.totalSeats}</span>
                                )}
                            </div>
                        </div>

                        <div className="divider" style={{ margin: '0.25rem 0' }} />

                        <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
                            {loading ? <><Spinner size={18} /> Publishing event…</> : <>Publish Event <ArrowRight size={16} /></>}
                        </button>
                    </form>

                    {/* Live Preview Sidebar */}
                    <aside style={{ position: 'sticky', top: '84px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--color-text-muted)',
                            letterSpacing: '0.09em',
                            textTransform: 'uppercase',
                        }}>
                            <Eye size={13} /> Live Listing Preview
                        </div>

                        <div className="glass-card" style={{ overflow: 'hidden' }}>
                            <div
                                className="event-card-header"
                                style={{ height: '148px', background: FALLBACK_GRADIENTS[0] }}
                            >
                                <div style={{
                                    position: 'absolute',
                                    top: '0.75rem',
                                    left: '0.75rem',
                                    right: '0.75rem',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    zIndex: 2,
                                }}>
                                    <span className="badge badge-category">Event</span>
                                    <span className="badge badge-seats-ok">
                                        {previewSeats ? `${previewSeats} seats` : 'Capacity'}
                                    </span>
                                </div>

                                <div style={{ position: 'absolute', bottom: '0.7rem', left: '0.85rem', zIndex: 2 }}>
                                    <span className="price-tag" style={{
                                        padding: '0.25rem 0.65rem',
                                        borderRadius: '999px',
                                        background: 'rgba(14, 12, 10, 0.78)',
                                        border: '1px solid rgba(212, 175, 94, 0.28)',
                                    }}>
                                        {previewPrice === null ? '₹—' : formatPrice(previewPrice)}
                                    </span>
                                </div>
                            </div>

                            <div style={{ padding: '1.125rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    fontSize: '0.74rem',
                                    color: 'var(--color-accent)',
                                    fontFamily: 'var(--font-mono)',
                                }}>
                                    <Calendar size={12} />
                                    <span>{form.date ? formatEventDate(form.date) : 'Select a date'}</span>
                                    {form.date && formatEventTime(form.date) && (
                                        <span style={{ color: 'var(--color-text-secondary)' }}>· {formatEventTime(form.date)}</span>
                                    )}
                                </div>

                                <h3 style={{
                                    fontSize: '1rem',
                                    fontWeight: 700,
                                    color: 'var(--color-text-primary)',
                                    margin: 0,
                                    lineHeight: 1.32,
                                }}>
                                    {form.title.trim() || 'Your Event Title'}
                                </h3>

                                <p style={{
                                    fontSize: '0.8rem',
                                    color: 'var(--color-text-secondary)',
                                    margin: 0,
                                    lineHeight: 1.5,
                                    overflow: 'hidden',
                                    display: '-webkit-box',
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: 'vertical',
                                }}>
                                    {form.description.trim() || 'A concise description helps attendees decide fast.'}
                                </p>

                                <div style={{
                                    marginTop: '0.5rem',
                                    paddingTop: '0.65rem',
                                    borderTop: '1px solid var(--color-border-muted)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    fontSize: '0.75rem',
                                    color: 'var(--color-text-muted)',
                                }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                        <Users size={13} /> {previewSeats ? `${previewSeats} available` : 'No limit set'}
                                    </span>
                                    <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}>Reserve</span>
                                </div>
                            </div>
                        </div>

                        {/* Guidelines */}
                        <div style={{
                            padding: '1rem 1.125rem',
                            borderRadius: '12px',
                            background: 'var(--color-surface)',
                            border: '1px solid var(--color-border-subtle)',
                        }}>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                color: 'var(--color-accent)',
                                marginBottom: '0.5rem',
                            }}>
                                <Lightbulb size={14} /> Publishing Notes
                            </div>
                            <ul style={{
                                fontSize: '0.78rem',
                                color: 'var(--color-text-secondary)',
                                lineHeight: 1.65,
                                paddingLeft: '1.1rem',
                                margin: 0,
                            }}>
                                <li>Event date must be in the future.</li>
                                <li>Toggle &ldquo;Make Free&rdquo; for ₹0 RSVP-only events.</li>
                                <li>Seat counts are decremented atomically at checkout.</li>
                            </ul>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
}
