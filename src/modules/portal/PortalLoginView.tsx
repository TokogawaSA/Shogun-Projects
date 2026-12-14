import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  Mail,
  KeyRound,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { portalApi, setPortalToken } from './portalApi';

interface PortalLoginViewProps {
  onAuthenticated: () => void;
}

export const PortalLoginView: React.FC<PortalLoginViewProps> = ({ onAuthenticated }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [devPreview, setDevPreview] = useState<{
    otp: string;
    magicToken: string;
    magicLink: string;
  } | null>(null);

  // Auto-verify magic link token when redirected from email link (?token=...)
  useEffect(() => {
    const magicToken = searchParams.get('token');
    if (!magicToken) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .verifyAuth({ token: magicToken })
      .then((res) => {
        if (cancelled) return;
        setPortalToken(res.token);
        searchParams.delete('token');
        setSearchParams(searchParams, { replace: true });
        onAuthenticated();
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err?.response?.data?.error ||
            'Magic sign-in link is invalid or has expired. Please request a new link.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams, onAuthenticated]);

  const handleRequestLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      const res = await portalApi.requestMagicLink({ email: email.trim() });
      setInfoMessage(res.message);
      if (import.meta.env.DEV && res.devPreview) {
        setDevPreview(res.devPreview);
      }
      setStep('verify');
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          'Unable to dispatch magic link. Please check your email address.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || otp.trim().length !== 6) return;
    setLoading(true);
    setError(null);

    try {
      const res = await portalApi.verifyAuth({
        email: email.trim(),
        otp: otp.trim(),
      });
      setPortalToken(res.token);
      onAuthenticated();
    } catch (err: any) {
      setError(
        err?.response?.data?.error || 'Invalid or expired 6-digit verification code.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            External Client Portal
          </h1>
          <p className="text-sm text-slate-400">
            Passwordless stakeholder access to milestones, approvals, drawings &amp; SARS tax invoices.
          </p>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          {step === 'request' ? (
            <form onSubmit={handleRequestLink} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="portal-email"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Stakeholder Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="portal-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@clientcompany.co.za"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-sm font-semibold text-white flex items-center justify-center gap-2 transition"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Sending Sign-In Link...
                  </>
                ) : (
                  <>
                    Send Magic Link &amp; 6-Digit OTP <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="portal-otp"
                  className="block text-xs font-semibold text-slate-300"
                >
                  6-Digit Verification Code for <span className="text-indigo-400">{email}</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="portal-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-center text-lg font-mono tracking-[0.35em] text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {devPreview && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Sparkles className="w-3.5 h-3.5" /> Local Dev Preview
                  </div>
                  <div className="flex items-center justify-between">
                    <span>6-Digit OTP:</span>
                    <button
                      type="button"
                      onClick={() => setOtp(devPreview.otp)}
                      className="font-mono font-bold underline text-amber-300 hover:text-amber-100"
                    >
                      {devPreview.otp} (click to fill)
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-sm font-semibold text-white flex items-center justify-center gap-2 transition"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Verifying Session...
                  </>
                ) : (
                  <>
                    Verify &amp; Open Client Portal <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setOtp('');
                  setError(null);
                  setDevPreview(null);
                }}
                className="w-full py-2 text-xs text-slate-400 hover:text-slate-200 transition"
              >
                Use a different email address
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-[11px] text-slate-500">
          Secured with POPIA-compliant audit logging &amp; scoped account isolation. R0 external stakeholder seats.
        </p>
      </div>
    </div>
  );
};
