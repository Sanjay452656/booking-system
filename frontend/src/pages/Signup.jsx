import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Ticket, Mic2, AlertCircle, ArrowRight } from 'lucide-react';
import API from '../api/axios';
import { useAuth, useToast } from '../context/contexts';
import Spinner from '../components/Spinner';

function getPasswordStrength(password) {
    if (!password) return { score: 0, label: '', color: 'transparent' };
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 10) score += 1;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;

    if (score <= 1) return { score: 1, label: 'Weak', color: 'var(--color-danger)' };
    if (score === 2) return { score: 2, label: 'Fair', color: 'var(--color-warning)' };
    if (score === 3) return { score: 3, label: 'Good', color: 'var(--color-accent)' };
    return { score: 4, label: 'Strong', color: 'var(--color-success)' };
}

export default function Signup() {
    const [form, setForm] = useState({ name: '', email: '', password: '', role: 'USER' });
    const [showPassword, setShowPassword] = useState(false);
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();

    const handleChange = (e) => {
        const { name, value } = e.target;
        setErrors((prev) => ({ ...prev, [name]: '' }));
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const validate = () => {
        const errs = {};
        if (form.name.trim().length < 2) errs.name = 'Name must be at least 2 characters';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email address';
        if (form.password.length < 6) errs.password = 'Password must be at least 6 characters';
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
            await API.post('/auth/register', {
                ...form,
                name: form.name.trim(),
                email: form.email.trim(),
            });
            const res = await API.post('/auth/login', {
                email: form.email.trim(),
                password: form.password,
            });
            login(res.data);
            toast.success(`Account ready — welcome, ${form.name.trim().split(' ')[0]}`);
            navigate('/');
        } catch (err) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    };

    const strength = getPasswordStrength(form.password);

    return (
        <div
            className="page-content"
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '100dvh',
                padding: '5.5rem 1rem 2.5rem',
            }}
        >
            <div className="glass-card anim-scale-in" style={{ width: '100%', maxWidth: '450px', padding: '2.25rem' }}>
                <div style={{ textAlign: 'center', marginBottom: '1.85rem' }}>
                    <div style={{
                        width: 56,
                        height: 56,
                        borderRadius: '14px',
                        margin: '0 auto 1rem',
                        background: 'var(--color-accent-dim)',
                        border: '1px solid rgba(212, 175, 94, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}>
                        <img src="/logo.svg" alt="Eventify" width="32" height="32" />
                    </div>
                    <h1 style={{
                        fontSize: '1.6rem',
                        fontWeight: 800,
                        color: 'var(--color-text-primary)',
                        margin: '0 0 0.35rem',
                        letterSpacing: '-0.025em',
                    }}>
                        Create your account
                    </h1>
                    <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                        Book front-row seats or host unforgettable gatherings
                    </p>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem' }}>
                    <div className="form-group">
                        <label className="label" htmlFor="signup-name">Full Name</label>
                        <input
                            id="signup-name"
                            name="name"
                            type="text"
                            className={`input ${errors.name ? 'input-error' : ''}`}
                            placeholder="Aarav Mehta"
                            value={form.name}
                            onChange={handleChange}
                            autoComplete="name"
                        />
                        {errors.name && (
                            <span className="error-text"><AlertCircle size={13} /> {errors.name}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="label" htmlFor="signup-email">Email Address</label>
                        <input
                            id="signup-email"
                            name="email"
                            type="email"
                            className={`input ${errors.email ? 'input-error' : ''}`}
                            placeholder="you@example.com"
                            value={form.email}
                            onChange={handleChange}
                            autoComplete="email"
                        />
                        {errors.email && (
                            <span className="error-text"><AlertCircle size={13} /> {errors.email}</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="label" htmlFor="signup-password">Password</label>
                        <div style={{ position: 'relative' }}>
                            <input
                                id="signup-password"
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                className={`input ${errors.password ? 'input-error' : ''}`}
                                placeholder="Minimum 6 characters"
                                value={form.password}
                                onChange={handleChange}
                                autoComplete="new-password"
                                style={{ paddingRight: '2.75rem' }}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                style={{
                                    position: 'absolute',
                                    right: '0.75rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--color-text-muted)',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    padding: '4px',
                                }}
                            >
                                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                            </button>
                        </div>
                        {form.password && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}>
                                <div style={{ display: 'flex', gap: '4px', flex: 1 }}>
                                    {[1, 2, 3, 4].map((step) => (
                                        <div
                                            key={step}
                                            style={{
                                                height: '3px',
                                                flex: 1,
                                                borderRadius: '2px',
                                                background: step <= strength.score ? strength.color : 'rgba(240, 235, 227, 0.08)',
                                                transition: 'background 0.2s ease',
                                            }}
                                        />
                                    ))}
                                </div>
                                <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: strength.color }}>
                                    {strength.label}
                                </span>
                            </div>
                        )}
                        {errors.password && (
                            <span className="error-text"><AlertCircle size={13} /> {errors.password}</span>
                        )}
                    </div>

                    {/* Role selector */}
                    <div className="form-group">
                        <span className="label">Account type</span>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.625rem' }}>
                            {[
                                { value: 'USER', label: 'Attendee', sub: 'Discover & book', icon: <Ticket size={16} /> },
                                { value: 'ORGANIZER', label: 'Organizer', sub: 'Host & publish', icon: <Mic2 size={16} /> },
                            ].map(({ value, label, sub, icon }) => {
                                const selected = form.role === value;
                                return (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setForm((prev) => ({ ...prev, role: value }))}
                                        aria-pressed={selected}
                                        style={{
                                            padding: '0.85rem 0.75rem',
                                            borderRadius: '10px',
                                            border: selected
                                                ? '1.5px solid var(--color-accent)'
                                                : '1px solid var(--color-border-subtle)',
                                            background: selected
                                                ? 'var(--color-accent-dim)'
                                                : 'var(--input-bg)',
                                            color: selected ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'all 0.18s ease',
                                            fontFamily: 'inherit',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.65rem',
                                        }}
                                    >
                                        <div style={{
                                            width: 32,
                                            height: 32,
                                            borderRadius: '8px',
                                            background: selected ? 'rgba(212, 175, 94, 0.2)' : 'rgba(240, 235, 227, 0.04)',
                                            color: selected ? 'var(--color-accent)' : 'var(--color-text-muted)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                        }}>
                                            {icon}
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '0.85rem', lineHeight: 1.2 }}>{label}</div>
                                            <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>{sub}</div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary btn-lg"
                        disabled={loading}
                        style={{ marginTop: '0.35rem', width: '100%' }}
                    >
                        {loading ? <><Spinner size={18} /> Creating account…</> : <>Create account <ArrowRight size={16} /></>}
                    </button>
                </form>

                <div className="divider" />

                <p style={{ textAlign: 'center', fontSize: '0.85rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                    Already have an account?{' '}
                    <Link to="/login" style={{ color: 'var(--color-accent)', fontWeight: 600, textDecoration: 'none' }}>
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    );
}
