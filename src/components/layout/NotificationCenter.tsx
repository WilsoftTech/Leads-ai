import React, { useState, useRef, useEffect } from 'react';
import { Bell, CheckCircle2, Clock, AlertCircle, Sparkles } from 'lucide-react';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'info' | 'urgent' | 'success';
  read: boolean;
}

export const NotificationCenter: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'notif_1',
      title: 'Phase 1 Foundation Operational',
      message: 'Prisma client, authentication session, and RBAC active.',
      time: 'Just now',
      type: 'success',
      read: false,
    },
    {
      id: 'notif_2',
      title: 'Boona FM 92.9 Rate Card',
      message: 'Base spot rate loaded: UGX 45,000 / 30s prime slot.',
      time: '10m ago',
      type: 'info',
      read: false,
    },
    {
      id: 'notif_3',
      title: 'Western Uganda Regional Target',
      message: 'Bushenyi, Mbarara, Sheema agribusiness sectors monitored.',
      time: '1h ago',
      type: 'urgent',
      read: true,
    },
  ]);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors shadow-2xs cursor-pointer"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-orange-600 text-white rounded-full text-[9px] font-black flex items-center justify-center animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-900">Station Notifications</span>
              {unreadCount > 0 && (
                <span className="text-[10px] font-bold bg-orange-100 text-orange-800 px-1.5 py-0.2 rounded-full">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="text-[11px] text-orange-600 hover:text-orange-700 font-semibold cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-3 hover:bg-slate-50 transition-colors ${!n.read ? 'bg-orange-50/30' : ''}`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5">
                    {n.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                    {n.type === 'urgent' && <AlertCircle className="w-4 h-4 text-orange-600" />}
                    {n.type === 'info' && <Sparkles className="w-4 h-4 text-blue-600" />}
                  </div>
                  <div className="flex-1 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-bold text-slate-800">{n.title}</h5>
                      <span className="text-[10px] text-slate-400 flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5" /> {n.time}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-snug">{n.message}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-2 border-t border-slate-100 text-center">
            <span className="text-[10px] text-slate-400 font-medium">
              Boona FM 92.9 Broadcast Sales Dispatch
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
