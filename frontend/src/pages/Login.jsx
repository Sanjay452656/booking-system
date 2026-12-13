import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';
import API from '../api/axios';
import { useAuth, useToast } from '../context/contexts';
import Spinner from '../components/Spinner';

export default function Login() {
    const [form, setForm] = useState({ email: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();

    const handleChange = (e) => {
        setError('');
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const res = await API.post('/auth/login', form);
            login(res.data);
            toast.success(`Welcome back, ${res.data.user.name?.split(' ')[0]}`);
            navigate('/');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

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
            <div className="glass-card anim-scale-in" style={{ width: '100%', maxWidth: '420px', padding: '2.25rem' }}>
                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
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
                        Welcome back
                    </h1>
                    <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                        Sign in to manage bookings and reserve seats
                    </p>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
                    <div className="form-group">
                        <label className="label" htmlFor="email">Email address</label>
                        <input
                            id="email"
                            name="email"
                            type="email"
                            className={`input ${error ? 'input-error' : ''}`}
                            placeholder="you@example.com"
                            value={form.email}
                            onChange={handleChange}
                            autoComplete="email"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="label" htmlFor="password">Password</label>
                        <div style={{ position: 'relative' }}>
                            <input
                                id="password"
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                className={`input ${error ? 'input-error' : ''}`}
                                placeholder="Enter your password"
                                value={form.password}
                                onChange={handleChange}
                                autoComplete="current-password"
                                style={{ paddingRight: '2.75rem' }}
                                required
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
                    </div>

                    {error && (
                        <div
                            role="alert"
                            style={{
                                background: 'var(--color-danger-dim)',
                                border: '1px solid rgba(200, 100, 100, 0.28)',
                                borderRadius: '10px',
                                padding: '0.65rem 0.875rem',
                                fontSize: '0.82rem',
                                color: '#E08A8A',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                            }}
                        >
                            <AlertCircle size={15} style={{ flexShrink: 0 }} />
                            <span>{error}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        className="btn btn-primary btn-lg"
                        disabled={loading}
                        style={{ marginTop: '0.25rem', width: '100%' }}
                    >
                        {loading ? <><Spinner size={18} /> Signing in…</> : <>Sign in <ArrowRight size={16} /></>}
                    </button>
                </form>

                <div className="divider" />

                <p style={{ textAlign: 'center', fontSize: '0.85rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                    New to Eventify?{' '}
                    <Link to="/signup" style={{ color: 'var(--color-accent)', fontWeight: 600, textDecoration: 'none' }}>
                        Create an account
                    </Link>
                </p>
            </div>
        </div>
    );
}
