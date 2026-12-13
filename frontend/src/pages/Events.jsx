import { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
    Search, X, SlidersHorizontal, LayoutGrid, List,
    Sparkles, ArrowUpRight, AlertTriangle, CalendarX2, RotateCcw,
} from 'lucide-react';
import API from '../api/axios';
import EventCard from '../components/EventCard';
import { formatEventDate, formatPrice } from '../utils/format';

function EventsSkeleton() {
    return (
        <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: '1.25rem',
        }}>
            {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="glass-card" style={{ overflow: 'hidden' }}>
                    <div className="skeleton" style={{ height: '176px', borderRadius: 0 }} />
                    <div style={{ padding: '1.125rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div className="skeleton" style={{ height: '12px', width: '42%' }} />
                        <div className="skeleton" style={{ height: '18px', width: '85%' }} />
                        <div className="skeleton" style={{ height: '13px', width: '100%' }} />
                        <div className="skeleton" style={{ height: '13px', width: '65%' }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.5rem' }}>
                            <div className="skeleton" style={{ height: '12px', width: '30%' }} />
                            <div className="skeleton" style={{ height: '12px', width: '20%' }} />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}

export default function Events() {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Interactive filters
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('All');
    const [priceFilter, setPriceFilter] = useState('all'); // all | free | paid
    const [onlyAvailable, setOnlyAvailable] = useState(false);
    const [sortBy, setSortBy] = useState('date'); // date | price-asc | price-desc | popular
    const [viewMode, setViewMode] = useState('grid'); // grid | list

    const searchInputRef = useRef(null);

    const loadEvents = () => {
        setLoading(true);
        setError('');
        API.get('/events')
            .then((res) => setEvents(res.data))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        loadEvents();
    }, []);

    // Press "/" to focus search, "Escape" to clear when focused
    useEffect(() => {
        const handleKey = (e) => {
            if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, []);

    // Build category pills with live counts
    const categories = useMemo(() => {
        const counts = new Map();
        for (const ev of events) {
            const cat = ev.category || 'Other';
            counts.set(cat, (counts.get(cat) || 0) + 1);
        }
        return [
            { name: 'All', count: events.length },
            ...Array.from(counts.entries())
                .sort((a, b) => b[1] - a[1])
                .map(([name, count]) => ({ name, count })),
        ];
    }, [events]);

    // Featured upcoming event for hero spotlight pill
    const spotlightEvent = useMemo(() => {
        return events.find((e) => (e.availableSeats ?? 0) > 0) || events[0] || null;
    }, [events]);

    // Filter + sort pipeline
    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        const list = events.filter((ev) => {
            if (q) {
                const haystack = `${ev.title || ''} ${ev.description || ''} ${ev.location || ''} ${ev.category || ''}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            if (category !== 'All' && (ev.category || 'Other') !== category) return false;
            if (priceFilter === 'free' && ev.price !== 0) return false;
            if (priceFilter === 'paid' && ev.price === 0) return false;
            if (onlyAvailable && (ev.availableSeats ?? 0) <= 0) return false;
            return true;
        });

        return [...list].sort((a, b) => {
            if (sortBy === 'price-asc') return (a.price ?? 0) - (b.price ?? 0);
            if (sortBy === 'price-desc') return (b.price ?? 0) - (a.price ?? 0);
            if (sortBy === 'popular') {
                const ratioA = a.totalSeats ? (a.totalSeats - a.availableSeats) / a.totalSeats : 0;
                const ratioB = b.totalSeats ? (b.totalSeats - b.availableSeats) / b.totalSeats : 0;
                return ratioB - ratioA;
            }
            return new Date(a.date) - new Date(b.date);
        });
    }, [events, search, category, priceFilter, onlyAvailable, sortBy]);

    const hasActiveFilters = Boolean(search || category !== 'All' || priceFilter !== 'all' || onlyAvailable || sortBy !== 'date');

    const resetFilters = () => {
        setSearch('');
        setCategory('All');
        setPriceFilter('all');
        setOnlyAvailable(false);
        setSortBy('date');
    };

    return (
        <div className="page-content">
            {/* ── Hero ────────────────────────────────────────────────────── */}
            <section style={{
                position: 'relative',
                overflow: 'hidden',
                minHeight: '470px',
                display: 'flex',
                alignItems: 'center',
                borderBottom: '1px solid var(--color-border-muted)',
            }}>
                <div style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundImage: 'url(/hero-bg.png)',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center 38%',
                    backgroundRepeat: 'no-repeat',
                    zIndex: 0,
                }} />

                <div style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 1,
                    background: `
                        linear-gradient(to right, rgba(14,12,10,0.94) 0%, rgba(14,12,10,0.72) 58%, rgba(14,12,10,0.45) 100%),
                        linear-gradient(to top, rgba(14,12,10,1) 0%, transparent 55%)
                    `,
                }} />

                <div
                    className="container"
                    style={{
                        position: 'relative',
                        zIndex: 2,
                        padding: 'clamp(3.25rem, 7vw, 5.5rem) 1.5rem clamp(2.75rem, 5vw, 4rem)',
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1fr)',
                        gap: '2rem',
                    }}
                >
                    <div style={{ maxWidth: '680px' }}>
                        <div className="anim-fade-up" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                            <span className="section-label">
                                <Sparkles size={12} /> Curated Season
                            </span>
                            {!loading && events.length > 0 && (
                                <span style={{
                                    fontSize: '0.76rem',
                                    color: 'var(--color-text-secondary)',
                                    fontFamily: 'var(--font-mono)',
                                }}>
                                    {events.length} upcoming experiences
                                </span>
                            )}
                        </div>

                        <h1 className="anim-fade-up" style={{
                            fontSize: 'clamp(2.35rem, 5.5vw, 4rem)',
                            fontWeight: 800,
                            color: 'var(--color-text-primary)',
                            lineHeight: 1.04,
                            letterSpacing: '-0.03em',
                            margin: '1.15rem 0 0.9rem',
                        }}>
                            Discover Events{' '}
                            <span style={{
                                fontFamily: 'var(--font-serif)',
                                fontStyle: 'italic',
                                fontWeight: 400,
                                color: 'var(--color-accent)',
                                letterSpacing: '-0.01em',
                            }}>
                                Worth Showing Up For
                            </span>
                        </h1>

                        <p className="anim-fade-up anim-delay-1" style={{
                            fontSize: '1.02rem',
                            color: 'var(--color-text-secondary)',
                            maxWidth: '500px',
                            lineHeight: 1.65,
                            margin: '0 0 1.85rem',
                        }}>
                            Intimate concerts, technical summits, and studio workshops. Hold seats instantly and check in with your digital pass.
                        </p>

                        {/* Search input */}
                        <div className="anim-fade-up anim-delay-2" style={{ maxWidth: '540px', position: 'relative' }}>
                            <Search
                                size={17}
                                style={{
                                    position: 'absolute',
                                    left: '1rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    color: 'var(--color-text-muted)',
                                    pointerEvents: 'none',
                                }}
                            />
                            <input
                                ref={searchInputRef}
                                type="search"
                                className="input"
                                aria-label="Search events"
                                style={{
                                    paddingLeft: '2.85rem',
                                    paddingRight: search ? '2.75rem' : '4.5rem',
                                    height: '52px',
                                    fontSize: '0.92rem',
                                    borderRadius: '12px',
                                    background: 'rgba(18, 15, 12, 0.85)',
                                    backdropFilter: 'blur(16px)',
                                    WebkitBackdropFilter: 'blur(16px)',
                                    border: '1px solid rgba(240, 235, 227, 0.14)',
                                }}
                                placeholder="Search by title, city, or category…"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape' && search) setSearch('');
                                }}
                            />
                            {search ? (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    aria-label="Clear search"
                                    style={{
                                        position: 'absolute',
                                        right: '0.75rem',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        background: 'rgba(240, 235, 227, 0.08)',
                                        border: 'none',
                                        borderRadius: '6px',
                                        color: 'var(--color-text-primary)',
                                        cursor: 'pointer',
                                        padding: '4px',
                                        display: 'flex',
                                    }}
                                >
                                    <X size={15} />
                                </button>
                            ) : (
                                <kbd style={{
                                    position: 'absolute',
                                    right: '0.9rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    fontSize: '0.7rem',
                                    fontFamily: 'var(--font-mono)',
                                    color: 'var(--color-text-muted)',
                                    padding: '2px 7px',
                                    borderRadius: '5px',
                                    border: '1px solid rgba(240, 235, 227, 0.1)',
                                    background: 'rgba(240, 235, 227, 0.03)',
                                    pointerEvents: 'none',
                                }}>
                                    /
                                </kbd>
                            )}
                        </div>

                        {/* Spotlight next event quick-link */}
                        {spotlightEvent && !loading && (
                            <div className="anim-fade-up anim-delay-3" style={{ marginTop: '1.25rem' }}>
                                <Link
                                    to={`/events/${spotlightEvent._id}`}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.6rem',
                                        padding: '0.45rem 0.85rem',
                                        borderRadius: '10px',
                                        background: 'rgba(22, 19, 16, 0.8)',
                                        border: '1px solid rgba(240, 235, 227, 0.09)',
                                        textDecoration: 'none',
                                        fontSize: '0.78rem',
                                        color: 'var(--color-text-secondary)',
                                    }}
                                >
                                    <span style={{ color: 'var(--color-accent)', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                                        NEXT UP
                                    </span>
                                    <span style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>
                                        {spotlightEvent.title}
                                    </span>
                                    <span style={{ opacity: 0.45 }}>·</span>
                                    <span>{formatEventDate(spotlightEvent.date)}</span>
                                    <span style={{ color: 'var(--color-accent)', fontFamily: 'var(--font-mono)' }}>
                                        {formatPrice(spotlightEvent.price)}
                                    </span>
                                    <ArrowUpRight size={14} style={{ color: 'var(--color-accent)' }} />
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {/* ── Interactive Filter Bar & Results ─────────────────────────── */}
            <section style={{ padding: '2rem 0 4.5rem' }}>
                <div className="container">
                    {/* Category pills */}
                    {!loading && !error && events.length > 0 && (
                        <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '1rem',
                            marginBottom: '1.75rem',
                        }}>
                            <div
                                className="no-scrollbar"
                                role="tablist"
                                aria-label="Event categories"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    overflowX: 'auto',
                                    paddingBottom: '0.25rem',
                                }}
                            >
                                {categories.map((c) => {
                                    const active = category === c.name;
                                    return (
                                        <button
                                            key={c.name}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            onClick={() => setCategory(c.name)}
                                            className={`filter-pill ${active ? 'active' : ''}`}
                                        >
                                            <span>{c.name}</span>
                                            <span style={{
                                                fontSize: '0.7rem',
                                                fontFamily: 'var(--font-mono)',
                                                opacity: active ? 0.95 : 0.6,
                                            }}>
                                                {c.count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Secondary controls bar */}
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '0.75rem',
                                paddingTop: '0.75rem',
                                borderTop: '1px solid var(--color-border-muted)',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    <span style={{
                                        fontSize: '0.78rem',
                                        color: 'var(--color-text-muted)',
                                        fontFamily: 'var(--font-mono)',
                                        marginRight: '0.35rem',
                                    }}>
                                        Showing <strong style={{ color: 'var(--color-accent)' }}>{filtered.length}</strong> of {events.length}
                                    </span>

                                    {/* Price segmented toggle */}
                                    <div style={{
                                        display: 'inline-flex',
                                        padding: '2px',
                                        borderRadius: '9px',
                                        background: 'var(--color-surface)',
                                        border: '1px solid var(--color-border-subtle)',
                                    }}>
                                        {[
                                            { id: 'all', label: 'All' },
                                            { id: 'free', label: 'Free' },
                                            { id: 'paid', label: 'Paid' },
                                        ].map((opt) => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setPriceFilter(opt.id)}
                                                style={{
                                                    padding: '0.3rem 0.7rem',
                                                    borderRadius: '7px',
                                                    border: 'none',
                                                    fontSize: '0.76rem',
                                                    fontWeight: 600,
                                                    cursor: 'pointer',
                                                    fontFamily: 'inherit',
                                                    background: priceFilter === opt.id ? 'var(--color-surface-high)' : 'transparent',
                                                    color: priceFilter === opt.id ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                                                    transition: 'all 0.15s ease',
                                                }}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>

                                    {/* Available only toggle */}
                                    <button
                                        type="button"
                                        onClick={() => setOnlyAvailable((v) => !v)}
                                        aria-pressed={onlyAvailable}
                                        className={`filter-pill ${onlyAvailable ? 'active' : ''}`}
                                        style={{ padding: '0.35rem 0.75rem', fontSize: '0.76rem' }}
                                    >
                                        Available seats only
                                    </button>

                                    {hasActiveFilters && (
                                        <button
                                            type="button"
                                            onClick={resetFilters}
                                            className="btn btn-ghost btn-sm"
                                            style={{ fontSize: '0.75rem', minHeight: '30px', padding: '0.25rem 0.65rem' }}
                                        >
                                            <RotateCcw size={12} /> Reset
                                        </button>
                                    )}
                                </div>

                                {/* Sort + View toggle */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <label style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.4rem',
                                        background: 'var(--color-surface)',
                                        border: '1px solid var(--color-border-subtle)',
                                        borderRadius: '9px',
                                        padding: '0 0.65rem',
                                        height: '34px',
                                        color: 'var(--color-text-secondary)',
                                        fontSize: '0.78rem',
                                    }}>
                                        <SlidersHorizontal size={13} />
                                        <select
                                            value={sortBy}
                                            onChange={(e) => setSortBy(e.target.value)}
                                            aria-label="Sort events"
                                            style={{
                                                background: 'transparent',
                                                border: 'none',
                                                color: 'var(--color-text-primary)',
                                                fontSize: '0.78rem',
                                                fontFamily: 'inherit',
                                                outline: 'none',
                                                cursor: 'pointer',
                                            }}
                                        >
                                            <option value="date" style={{ background: '#161310' }}>Soonest first</option>
                                            <option value="popular" style={{ background: '#161310' }}>Filling fast</option>
                                            <option value="price-asc" style={{ background: '#161310' }}>Price: Low to High</option>
                                            <option value="price-desc" style={{ background: '#161310' }}>Price: High to Low</option>
                                        </select>
                                    </label>

                                    <div style={{
                                        display: 'inline-flex',
                                        padding: '2px',
                                        borderRadius: '9px',
                                        background: 'var(--color-surface)',
                                        border: '1px solid var(--color-border-subtle)',
                                    }}>
                                        <button
                                            type="button"
                                            onClick={() => setViewMode('grid')}
                                            aria-label="Grid view"
                                            aria-pressed={viewMode === 'grid'}
                                            style={{
                                                padding: '0.35rem 0.5rem',
                                                borderRadius: '7px',
                                                border: 'none',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                background: viewMode === 'grid' ? 'var(--color-surface-high)' : 'transparent',
                                                color: viewMode === 'grid' ? 'var(--color-accent)' : 'var(--color-text-muted)',
                                            }}
                                        >
                                            <LayoutGrid size={15} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setViewMode('list')}
                                            aria-label="List view"
                                            aria-pressed={viewMode === 'list'}
                                            style={{
                                                padding: '0.35rem 0.5rem',
                                                borderRadius: '7px',
                                                border: 'none',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                background: viewMode === 'list' ? 'var(--color-surface-high)' : 'transparent',
                                                color: viewMode === 'list' ? 'var(--color-accent)' : 'var(--color-text-muted)',
                                            }}
                                        >
                                            <List size={15} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* States */}
                    {loading && <EventsSkeleton />}

                    {error && !loading && (
                        <div className="glass-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
                            <div className="empty-icon" style={{ margin: '0 auto 1rem', color: 'var(--color-danger)' }}>
                                <AlertTriangle size={24} />
                            </div>
                            <h3 style={{ color: 'var(--color-text-primary)', margin: '0 0 0.4rem' }}>Unable to load events</h3>
                            <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', margin: '0 0 1.25rem' }}>{error}</p>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={loadEvents}>
                                <RotateCcw size={14} /> Try again
                            </button>
                        </div>
                    )}

                    {!loading && !error && filtered.length === 0 && (
                        <div className="empty-state glass-card">
                            <div className="empty-icon">
                                <CalendarX2 size={24} />
                            </div>
                            <h3 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: 0 }}>
                                {hasActiveFilters ? 'No matching events' : 'No events scheduled yet'}
                            </h3>
                            <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', margin: 0, maxWidth: '360px' }}>
                                {hasActiveFilters
                                    ? 'Try broadening your search or clearing active filters.'
                                    : 'New concerts, talks, and workshops will appear here once published.'}
                            </p>
                            {hasActiveFilters && (
                                <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                                    <RotateCcw size={14} /> Clear all filters
                                </button>
                            )}
                        </div>
                    )}

                    {!loading && !error && filtered.length > 0 && (
                        viewMode === 'grid' ? (
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fill, minmax(305px, 1fr))',
                                gap: '1.25rem',
                            }}>
                                {filtered.map((event, i) => (
                                    <EventCard key={event._id} event={event} index={i} view="grid" />
                                ))}
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                {filtered.map((event, i) => (
                                    <EventCard key={event._id} event={event} index={i} view="list" />
                                ))}
                            </div>
                        )
                    )}
                </div>
            </section>
        </div>
    );
}
