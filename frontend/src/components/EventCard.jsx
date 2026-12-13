import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, ArrowUpRight, Users } from 'lucide-react';
import { formatEventDate, formatEventTime, formatPrice, FALLBACK_GRADIENTS } from '../utils/format';

export default function EventCard({ event, index = 0, view = 'grid' }) {
    const navigate = useNavigate();
    const gradient = FALLBACK_GRADIENTS[index % FALLBACK_GRADIENTS.length];
    const seatsLeft = event.availableSeats ?? 0;
    const totalSeats = event.totalSeats || 1;
    const seatsLow = seatsLeft > 0 && seatsLeft <= Math.min(20, Math.ceil(totalSeats * 0.2));
    const soldOut = seatsLeft === 0;
    const bookedRatio = Math.min(100, Math.max(0, Math.round(((totalSeats - seatsLeft) / totalSeats) * 100)));
    const delay = `anim-delay-${Math.min((index % 6) + 1, 6)}`;

    const handleOpen = () => navigate(`/events/${event._id}`);
    const handleKeyDown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpen();
        }
    };

    if (view === 'list') {
        return (
            <article
                className={`glass-card glass-card-lift event-list-card anim-fade-up ${delay}`}
                onClick={handleOpen}
                onKeyDown={handleKeyDown}
                role="button"
                tabIndex={0}
            >
                {/* Thumbnail */}
                <div style={{
                    height: '112px',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    position: 'relative',
                    background: event.image ? '#12100E' : gradient,
                }}>
                    {event.image && (
                        <div
                            className="event-card-media"
                            style={{ backgroundImage: `url(${event.image})` }}
                        />
                    )}
                    {event.category && (
                        <span className="badge badge-category" style={{ position: 'absolute', top: '0.5rem', left: '0.5rem', zIndex: 2 }}>
                            {event.category}
                        </span>
                    )}
                </div>

                {/* Details */}
                <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            fontSize: '0.76rem',
                            color: 'var(--color-accent)',
                            fontFamily: 'var(--font-mono)',
                        }}>
                            <Calendar size={13} />
                            {formatEventDate(event.date)}
                            {formatEventTime(event.date) ? ` · ${formatEventTime(event.date)}` : ''}
                        </span>
                        {event.location && (
                            <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                fontSize: '0.76rem',
                                color: 'var(--color-text-muted)',
                            }}>
                                <MapPin size={13} />
                                {event.location}
                            </span>
                        )}
                    </div>

                    <h3 style={{
                        fontSize: '1.05rem',
                        fontWeight: 700,
                        color: 'var(--color-text-primary)',
                        margin: 0,
                        letterSpacing: '-0.015em',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}>
                        {event.title}
                    </h3>

                    {event.description && (
                        <p style={{
                            fontSize: '0.82rem',
                            color: 'var(--color-text-secondary)',
                            margin: 0,
                            lineHeight: 1.5,
                            overflow: 'hidden',
                            display: '-webkit-box',
                            WebkitLineClamp: 1,
                            WebkitBoxOrient: 'vertical',
                        }}>
                            {event.description}
                        </p>
                    )}
                </div>

                {/* Right meta */}
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: '0.5rem',
                    paddingRight: '0.35rem',
                }}>
                    <span className="price-tag" style={{ fontSize: '1rem' }}>
                        {formatPrice(event.price)}
                    </span>
                    {soldOut ? (
                        <span className="badge badge-cancelled">Sold Out</span>
                    ) : seatsLow ? (
                        <span className="badge badge-seats-low">{seatsLeft} left</span>
                    ) : (
                        <span className="badge badge-seats-ok">{seatsLeft} seats</span>
                    )}
                </div>
            </article>
        );
    }

    return (
        <article
            className={`glass-card glass-card-lift event-card anim-fade-up ${delay}`}
            onClick={handleOpen}
            onKeyDown={handleKeyDown}
            role="button"
            tabIndex={0}
        >
            {/* Header media */}
            <div
                className="event-card-header"
                style={{ background: event.image ? '#12100E' : gradient }}
            >
                {event.image && (
                    <div
                        className="event-card-media"
                        style={{ backgroundImage: `url(${event.image})` }}
                    />
                )}

                {event.image && (
                    <div style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(to bottom, rgba(14,12,10,0.22) 0%, rgba(14,12,10,0.45) 100%)',
                        pointerEvents: 'none',
                    }} />
                )}

                {/* Top bar badges */}
                <div style={{
                    position: 'absolute',
                    top: '0.75rem',
                    left: '0.75rem',
                    right: '0.75rem',
                    zIndex: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                }}>
                    <span className="badge badge-category">
                        {event.category || 'Event'}
                    </span>

                    {soldOut ? (
                        <span className="badge badge-cancelled">Sold Out</span>
                    ) : seatsLow ? (
                        <span className="badge badge-seats-low">{seatsLeft} left</span>
                    ) : (
                        <span className="badge badge-seats-ok">{seatsLeft} seats</span>
                    )}
                </div>

                {/* Price pill bottom-left */}
                <div style={{ position: 'absolute', bottom: '0.7rem', left: '0.85rem', zIndex: 2 }}>
                    <span className="price-tag" style={{
                        padding: '0.25rem 0.65rem',
                        borderRadius: '999px',
                        background: 'rgba(14, 12, 10, 0.78)',
                        border: '1px solid rgba(212, 175, 94, 0.28)',
                        backdropFilter: 'blur(8px)',
                        fontSize: '0.8rem',
                    }}>
                        {formatPrice(event.price)}
                    </span>
                </div>
            </div>

            {/* Card body */}
            <div style={{ padding: '1.125rem', display: 'flex', flexDirection: 'column', gap: '0.55rem', flex: 1 }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontSize: '0.74rem',
                    color: 'var(--color-accent)',
                    fontFamily: 'var(--font-mono)',
                }}>
                    <Calendar size={12} />
                    <span>{formatEventDate(event.date)}</span>
                    {formatEventTime(event.date) && (
                        <>
                            <span style={{ opacity: 0.4 }}>·</span>
                            <span style={{ color: 'var(--color-text-secondary)' }}>{formatEventTime(event.date)}</span>
                        </>
                    )}
                </div>

                <h3 style={{
                    fontSize: '1rem',
                    fontWeight: 700,
                    color: 'var(--color-text-primary)',
                    lineHeight: 1.32,
                    margin: 0,
                    overflow: 'hidden',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    letterSpacing: '-0.015em',
                }}>
                    {event.title}
                </h3>

                {event.description && (
                    <p style={{
                        fontSize: '0.8rem',
                        color: 'var(--color-text-secondary)',
                        lineHeight: 1.55,
                        margin: 0,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                    }}>
                        {event.description}
                    </p>
                )}

                <div style={{ marginTop: 'auto', paddingTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {event.location && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            fontSize: '0.76rem',
                            color: 'var(--color-text-muted)',
                        }}>
                            <MapPin size={13} style={{ flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {event.location}
                            </span>
                        </div>
                    )}

                    {/* Subtle seat fill progress bar */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{
                            flex: 1,
                            height: '3px',
                            borderRadius: '99px',
                            background: 'rgba(240, 235, 227, 0.08)',
                            overflow: 'hidden',
                        }}>
                            <div style={{
                                height: '100%',
                                width: `${bookedRatio}%`,
                                background: soldOut ? 'var(--color-danger)' : seatsLow ? 'var(--color-warning)' : 'var(--color-accent)',
                                transition: 'width 0.4s ease',
                            }} />
                        </div>
                        <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            fontSize: '0.68rem',
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--color-text-muted)',
                        }}>
                            <Users size={11} />
                            {bookedRatio}% filled
                        </span>
                    </div>
                </div>

                {/* Footer CTA */}
                <div style={{
                    marginTop: '0.45rem',
                    paddingTop: '0.7rem',
                    borderTop: '1px solid var(--color-border-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}>
                    <span style={{
                        fontSize: '0.72rem',
                        color: 'var(--color-text-muted)',
                        fontFamily: 'var(--font-mono)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                    }}>
                        {soldOut ? 'Waitlist closed' : 'Instant booking'}
                    </span>
                    <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        color: soldOut ? 'var(--color-text-muted)' : 'var(--color-accent)',
                    }}>
                        {soldOut ? 'Sold out' : 'Reserve'}
                        {!soldOut && <ArrowUpRight size={14} />}
                    </span>
                </div>
            </div>
        </article>
    );
}
