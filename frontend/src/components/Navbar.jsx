import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { CalendarDays, Plus, Ticket, LogOut, Menu, X } from 'lucide-react';
import { useAuth, useToast } from '../context/contexts';

export default function Navbar() {
    const { user, logout } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);

    const handleLogout = () => {
        logout();
        toast.info('Signed out of Eventify');
        navigate('/');
        setMenuOpen(false);
    };

    const closeMenu = () => setMenuOpen(false);

    return (
        <nav className="navbar" aria-label="Primary navigation">
            <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                {/* Brand */}
                <Link to="/" className="navbar-logo" onClick={closeMenu}>
                    <img src="/logo.svg" alt="" width="24" height="24" style={{ flexShrink: 0 }} />
                    <span>Eventify</span>
                </Link>

                {/* Desktop Nav */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }} className="hidden-mobile">
                    <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end>
                        <CalendarDays size={15} />
                        Discover
                    </NavLink>

                    {user?.role === 'ORGANIZER' && (
                        <NavLink to="/create-event" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            <Plus size={15} />
                            Create Event
                        </NavLink>
                    )}

                    {user && (
                        <NavLink to="/bookings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            <Ticket size={15} />
                            My Bookings
                        </NavLink>
                    )}
                </div>

                {/* Desktop Auth */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }} className="hidden-mobile">
                    {user ? (
                        <>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.55rem',
                                padding: '0.25rem 0.75rem 0.25rem 0.25rem',
                                background: 'var(--color-surface)',
                                borderRadius: '999px',
                                border: '1px solid var(--color-border-subtle)',
                            }}>
                                <div style={{
                                    width: 28,
                                    height: 28,
                                    borderRadius: '50%',
                                    background: 'var(--color-accent)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    color: '#0E0C0A',
                                }}>
                                    {user.name?.[0]?.toUpperCase() || 'U'}
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                        {user.name?.split(' ')[0]}
                                    </span>
                                    {user.role === 'ORGANIZER' && (
                                        <span style={{
                                            fontSize: '0.62rem',
                                            fontFamily: 'var(--font-mono)',
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.06em',
                                            color: 'var(--color-accent)',
                                            background: 'var(--color-accent-dim)',
                                            padding: '1px 6px',
                                            borderRadius: '999px',
                                        }}>
                                            Host
                                        </span>
                                    )}
                                </div>
                            </div>
                            <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={handleLogout}
                                aria-label="Sign out"
                            >
                                <LogOut size={14} />
                                Sign out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/login" className="btn btn-ghost btn-sm">Sign in</Link>
                            <Link to="/signup" className="btn btn-primary btn-sm">Get Started</Link>
                        </>
                    )}
                </div>

                {/* Mobile hamburger */}
                <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    className="show-mobile btn-ghost"
                    style={{
                        borderRadius: '8px',
                        padding: '0.45rem',
                        color: 'var(--color-text-primary)',
                        cursor: 'pointer',
                    }}
                    aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                    aria-expanded={menuOpen}
                >
                    {menuOpen ? <X size={20} /> : <Menu size={20} />}
                </button>
            </div>

            {/* Mobile dropdown */}
            {menuOpen && (
                <div
                    className="anim-slide-down"
                    style={{
                        position: 'absolute',
                        top: '64px',
                        left: 0,
                        right: 0,
                        background: 'rgba(14, 12, 10, 0.98)',
                        borderBottom: '1px solid rgba(240, 235, 227, 0.08)',
                        padding: '1rem 1.25rem 1.25rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.375rem',
                        backdropFilter: 'blur(24px)',
                    }}
                >
                    <NavLink to="/" className="nav-link" onClick={closeMenu} end>
                        <CalendarDays size={15} /> Discover Events
                    </NavLink>
                    {user?.role === 'ORGANIZER' && (
                        <NavLink to="/create-event" className="nav-link" onClick={closeMenu}>
                            <Plus size={15} /> Create Event
                        </NavLink>
                    )}
                    {user && (
                        <NavLink to="/bookings" className="nav-link" onClick={closeMenu}>
                            <Ticket size={15} /> My Bookings
                        </NavLink>
                    )}
                    <div className="divider" style={{ margin: '0.5rem 0' }} />
                    {user ? (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.25rem' }}>
                            <span style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
                                Signed in as <strong style={{ color: 'var(--color-text-primary)' }}>{user.name}</strong>
                            </span>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                                <LogOut size={14} /> Sign out
                            </button>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', gap: '0.625rem', paddingTop: '0.25rem' }}>
                            <Link to="/login" className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={closeMenu}>Sign in</Link>
                            <Link to="/signup" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={closeMenu}>Get Started</Link>
                        </div>
                    )}
                </div>
            )}
        </nav>
    );
}
