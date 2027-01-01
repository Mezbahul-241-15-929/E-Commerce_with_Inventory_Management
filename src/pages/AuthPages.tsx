import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, Store } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { signIn } from '../lib/auth-client';
import { apiRequest } from '../lib/api';

interface AuthPageProps {
  onNavigate: (path: string) => void;
  queryString?: string;
}

export const LoginPage: React.FC<AuthPageProps> = ({ onNavigate, queryString = '' }) => {
  const { login } = useAuth();
  const redirect = new URLSearchParams(queryString).get('redirect') || '';

  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(identity.trim(), password);
      toast.success(`Welcome back, ${(user.fullName || user.email).split(' ')[0]}!`);
      const role = String(user.role || '').toLowerCase();
      const isAdmin = ['admin', 'administrator', 'manager'].includes(role);
      if (redirect && redirect.startsWith('/')) onNavigate(redirect);
      else onNavigate(isAdmin ? '/dashboard' : '/account');
    } catch (err: any) {
      setError(err?.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await signIn.social({
        provider: 'google',
        callbackURL: `${window.location.origin}/account`,
      });
      if (res?.error) throw new Error(res.error.message);
    } catch (err: any) {
      setError(err?.message || 'Google sign-in is unavailable right now.');
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-20 animate-fade-in">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="text-center mb-7">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Store className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-slate-950">Sign in</h1>
          <p className="mt-1 text-sm text-slate-500">Welcome back to ISMAIL TRADING</p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email or Username</label>
            <input
              required
              value={identity}
              onChange={(e) => setIdentity(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">Password</label>
              <button
                type="button"
                onClick={() => onNavigate('/forgot-password')}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                required
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-11 w-full rounded-lg border border-slate-300 pl-3.5 pr-10 text-sm focus:border-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Toggle password visibility"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign In
          </button>
        </form>

        <div className="relative my-5 flex items-center justify-center">
          <span className="w-full border-t border-slate-200" />
          <span className="bg-white px-3 text-[11px] font-medium text-slate-400 absolute">OR</span>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          Continue with Google
        </button>

        <p className="mt-6 text-center text-xs text-slate-600">
          Don't have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/register')}
            className="font-semibold text-blue-700 hover:underline"
          >
            Create an account
          </button>
        </p>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const { register } = useAuth();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirm: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      toast.success('Account created! Welcome to ISMAIL TRADING.');
      onNavigate('/account');
    } catch (err: any) {
      setError(err?.message || 'Could not create account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16 animate-fade-in">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="text-center mb-7">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Store className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-slate-950">Create an account</h1>
          <p className="mt-1 text-sm text-slate-500">Track orders, save addresses, and check out faster.</p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Your full name"
              className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="01XXXXXXXXX"
              className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <input
                required
                minLength={6}
                type={showPwd ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimum 6 characters"
                className="h-11 w-full rounded-lg border border-slate-300 pl-3.5 pr-10 text-sm focus:border-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirm Password</label>
            <input
              required
              minLength={6}
              type={showPwd ? 'text' : 'password'}
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
              placeholder="Repeat password"
              className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Account
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-semibold text-blue-700 hover:underline"
          >
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const [step, setStep] = useState<'email' | 'otp' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await apiRequest('/api/password-reset/request', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setStep('otp');
      setMsg('If an account exists for that email, a 6-digit code has been sent.');
    } catch (err: any) {
      setError(err?.message || 'Unable to send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const submitOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ ok: boolean; resetToken: string }>('/api/password-reset/verify', {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
      });
      setResetToken(res.resetToken);
      setStep('password');
      setMsg('Code verified. Enter your new password.');
    } catch (err: any) {
      setError(err?.message || 'Invalid or expired code.');
    } finally {
      setLoading(false);
    }
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await apiRequest('/api/password-reset/complete', {
        method: 'POST',
        body: JSON.stringify({ resetToken, newPassword }),
      });
      toast.success('Password reset successfully!');
      onNavigate('/login');
    } catch (err: any) {
      setError(err?.message || 'Could not reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 animate-fade-in">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Reset your password</h1>
          <p className="mt-1 text-sm text-slate-500">
            {step === 'email' && 'Enter your email address to receive a verification code.'}
            {step === 'otp' && 'Enter the 6-digit code sent to your email.'}
            {step === 'password' && 'Choose a new password for your account.'}
          </p>
        </div>

        {error && <p className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</p>}
        {msg && <p className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-700">{msg}</p>}

        {step === 'email' && (
          <form onSubmit={submitEmail} className="space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm"
            />
            <button disabled={loading} className="h-11 w-full rounded-lg bg-slate-900 text-sm font-semibold text-white">
              {loading ? 'Sending...' : 'Send Reset Code'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={submitOtp} className="space-y-4">
            <input
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="6-digit code"
              className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm tracking-[0.35em]"
            />
            <button disabled={loading} className="h-11 w-full rounded-lg bg-slate-900 text-sm font-semibold text-white">
              {loading ? 'Verifying...' : 'Verify Code'}
            </button>
          </form>
        )}

        {step === 'password' && (
          <form onSubmit={submitPassword} className="space-y-4">
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 characters)"
              className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm"
            />
            <button disabled={loading} className="h-11 w-full rounded-lg bg-slate-900 text-sm font-semibold text-white">
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={() => onNavigate('/login')}
          className="w-full text-center text-xs font-medium text-slate-600 hover:text-slate-950"
        >
          Back to sign in
        </button>
      </div>
    </div>
  );
};
