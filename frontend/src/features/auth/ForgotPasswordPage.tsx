import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Mail, ArrowLeft, KeyRound } from 'lucide-react';
import { apiClient } from '../../services/api';
import { Button } from '../../components/common/Button';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [simulatedToken, setSimulatedToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await apiClient.post('/auth/forgot-password', { email });
      setSubmitted(true);
      if (res.data.data?.simulatedResetToken) {
        setSimulatedToken(res.data.data.simulatedResetToken);
      }
    } catch {
      setSubmitted(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 mb-3">
            <KeyRound className="w-6 h-6 text-emerald-400" />
          </div>
          <h1 className="text-xl font-bold text-white">Reset Account Password</h1>
          <p className="text-xs text-slate-400 mt-1">Enter your registered email address to receive recovery instructions.</p>
        </div>

        <div className="glass-card rounded-2xl p-6 border border-slate-800 shadow-2xl">
          {submitted ? (
            <div className="space-y-4 text-center">
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300">
                If an account exists, a secure token has been generated.
              </div>

              {simulatedToken && (
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-left">
                  <p className="text-[10px] text-slate-400 font-semibold uppercase">Simulated Recovery Token:</p>
                  <p className="text-xs font-mono text-cyan-400 break-all select-all mt-1">{simulatedToken}</p>
                </div>
              )}

              <Link to="/login" className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:underline mt-2">
                <ArrowLeft className="w-3.5 h-3.5" /> Return to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Registered Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@acme.com"
                    required
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
                  />
                </div>
              </div>

              <Button type="submit" variant="primary" className="w-full" isLoading={isLoading}>
                Generate Recovery Token
              </Button>

              <div className="text-center pt-2">
                <Link to="/login" className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white">
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
