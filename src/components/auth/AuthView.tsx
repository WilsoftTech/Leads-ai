import React, { useState } from 'react';
import { Radio, Lock, Mail, ArrowRight, ShieldCheck, UserCheck, Sparkles, AlertCircle } from 'lucide-react';
import { AuthUser } from '../../types';

interface AuthViewProps {
  onLoginSuccess: (user: AuthUser, token: string) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('salesrep@boonafm.ug');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || data.error || 'Authentication failed');
      }

      onLoginSuccess(data.user, data.token);
    } catch (err) {
      setErrorMessage((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickDemoLogin = async (role: 'SALES_REP' | 'SALES_MANAGER' | 'ADMIN') => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || data.error || 'Demo login failed');
      }

      onLoginSuccess(data.user, data.token);
    } catch (err) {
      setErrorMessage((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8">
      {/* Background Graphic Accent */}
      <div className="w-full max-w-md space-y-6">
        {/* Brand Card */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-orange-600 text-white shadow-lg shadow-orange-500/30 mb-2">
            <Radio className="w-8 h-8" />
          </div>
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">BOONA SALES AI</h1>
            <span className="bg-orange-100 text-orange-800 text-xs font-black px-2 py-0.5 rounded-md">
              92.9 FM
            </span>
          </div>
          <p className="text-xs text-slate-500 font-medium">
            Western Uganda Broadcast Sales Intelligence & Lead System
          </p>
        </div>

        {/* Login Form Container */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-900">Station Operator Sign In</h2>
            <p className="text-xs text-slate-500">Access authenticated commercial workspace and CRM models</p>
          </div>

          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Station Corporate Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="salesrep@boonafm.ug"
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-medium"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 block">Security Password</label>
                <span className="text-[10px] text-slate-400">Account credentials</span>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password-input"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-medium"
                />
              </div>
            </div>

            <button
              id="btn-submit-login"
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-md shadow-orange-500/20 transition-all cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <span>Authenticating Session...</span>
              ) : (
                <>
                  <span>Sign In to Commercial Desk</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Operator Profiles */}
          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block text-center">
              One-Click Role Demonstration (Phase 1)
            </span>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleQuickDemoLogin('SALES_REP')}
                disabled={isLoading}
                className="w-full p-2.5 bg-slate-50 hover:bg-orange-50/60 border border-slate-200 hover:border-orange-300 rounded-xl text-left transition-all flex items-center justify-between cursor-pointer group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-800 font-black text-xs flex items-center justify-center">
                    WK
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800 group-hover:text-orange-900 block leading-tight">
                      Willis Karugaba
                    </span>
                    <span className="text-[10px] text-slate-500">Sales Rep (15M UGX Quota)</span>
                  </div>
                </div>
                <span className="text-[10px] bg-orange-100 text-orange-800 font-bold px-2 py-0.5 rounded">
                  SALES REP
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickDemoLogin('SALES_MANAGER')}
                disabled={isLoading}
                className="w-full p-2.5 bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-300 rounded-xl text-left transition-all flex items-center justify-between cursor-pointer group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-800 font-black text-xs flex items-center justify-center">
                    AK
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800 group-hover:text-blue-900 block leading-tight">
                      Allen Kemigisha
                    </span>
                    <span className="text-[10px] text-slate-500">Sales Manager (45M UGX Quota)</span>
                  </div>
                </div>
                <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded">
                  MANAGER
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickDemoLogin('ADMIN')}
                disabled={isLoading}
                className="w-full p-2.5 bg-slate-50 hover:bg-purple-50/60 border border-slate-200 hover:border-purple-300 rounded-xl text-left transition-all flex items-center justify-between cursor-pointer group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-800 font-black text-xs flex items-center justify-center">
                    AD
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800 group-hover:text-purple-900 block leading-tight">
                      Station Administrator
                    </span>
                    <span className="text-[10px] text-slate-500">Full Station & Rate Card Controls</span>
                  </div>
                </div>
                <span className="text-[10px] bg-purple-100 text-purple-800 font-bold px-2 py-0.5 rounded">
                  ADMIN
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Secure JWT Session
            </span>
            <span className="flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5 text-orange-600" /> Prisma ORM v6
            </span>
          </div>
        </div>

        {/* Regional Footer Context */}
        <div className="text-center text-xs text-slate-400 space-y-1">
          <p>Broadcasting to Bushenyi, Mbarara, Sheema, Ntungamo, Rubirizi & Mitooma</p>
          <p className="text-[10px]">Boona FM 92.9 • Phase 1 Foundation Active</p>
        </div>
      </div>
    </div>
  );
};
