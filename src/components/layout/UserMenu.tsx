import React, { useState, useRef, useEffect } from 'react';
import { LogOut, ChevronDown, User, Shield, Target, Check, Radio } from 'lucide-react';
import { AuthUser } from '../../types';

interface UserMenuProps {
  user: AuthUser;
  onLogout: () => void;
  onSwitchDemoRole?: (role: 'SALES_REP' | 'SALES_MANAGER' | 'ADMIN') => void;
}

export const UserMenu: React.FC<UserMenuProps> = ({ user, onLogout, onSwitchDemoRole }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'ADMIN':
        return <span className="bg-purple-100 text-purple-800 text-[10px] font-extrabold px-2 py-0.5 rounded-md">ADMIN</span>;
      case 'SALES_MANAGER':
        return <span className="bg-blue-100 text-blue-800 text-[10px] font-extrabold px-2 py-0.5 rounded-md">SALES MANAGER</span>;
      default:
        return <span className="bg-orange-100 text-orange-800 text-[10px] font-extrabold px-2 py-0.5 rounded-md">SALES REP</span>;
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2.5 p-1.5 pr-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
        aria-label="User menu"
      >
        <div className="w-8 h-8 rounded-lg bg-orange-600 text-white font-black text-xs flex items-center justify-center shadow-2xs">
          {getInitials(user.name)}
        </div>
        <div className="hidden md:block text-left">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-800 leading-tight block truncate max-w-[130px]">
              {user.name}
            </span>
          </div>
          <span className="text-[10px] text-slate-500 font-semibold block leading-none mt-0.5">
            {user.role.replace('_', ' ')}
          </span>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* User Profile Card */}
          <div className="px-4 py-3 border-b border-slate-100 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 truncate">{user.name}</span>
              {getRoleBadge(user.role)}
            </div>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
            {user.phone && (
              <p className="text-[10px] text-slate-400 font-mono">{user.phone}</p>
            )}
          </div>

          {/* Quota & Station Context */}
          {user.monthlyQuotaUGX && user.monthlyQuotaUGX > 0 && (
            <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 font-semibold flex items-center gap-1">
                  <Target className="w-3.5 h-3.5 text-orange-600" /> Monthly Target
                </span>
                <span className="font-black text-slate-900">
                  UGX {(user.monthlyQuotaUGX / 1000000).toFixed(0)}M
                </span>
              </div>
            </div>
          )}

          {/* Role Switcher for Phase 1 Testing */}
          {onSwitchDemoRole && (
            <div className="px-3 py-2 border-b border-slate-100">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 block mb-1.5">
                Switch Role Profile (Phase 1 Dev)
              </span>
              <div className="space-y-1">
                <button
                  onClick={() => {
                    onSwitchDemoRole('SALES_REP');
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                    user.role === 'SALES_REP'
                      ? 'bg-orange-50 text-orange-900 font-bold'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-orange-600" /> Willis (Sales Rep)
                  </span>
                  {user.role === 'SALES_REP' && <Check className="w-3.5 h-3.5 text-orange-600" />}
                </button>

                <button
                  onClick={() => {
                    onSwitchDemoRole('SALES_MANAGER');
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                    user.role === 'SALES_MANAGER'
                      ? 'bg-blue-50 text-blue-900 font-bold'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-blue-600" /> Allen (Sales Manager)
                  </span>
                  {user.role === 'SALES_MANAGER' && <Check className="w-3.5 h-3.5 text-blue-600" />}
                </button>

                <button
                  onClick={() => {
                    onSwitchDemoRole('ADMIN');
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                    user.role === 'ADMIN'
                      ? 'bg-purple-50 text-purple-900 font-bold'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Radio className="w-3.5 h-3.5 text-purple-600" /> Station Admin
                  </span>
                  {user.role === 'ADMIN' && <Check className="w-3.5 h-3.5 text-purple-600" />}
                </button>
              </div>
            </div>
          )}

          {/* Logout Button */}
          <div className="p-1.5">
            <button
              onClick={() => {
                setIsOpen(false);
                onLogout();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer text-left"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out of Session</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
