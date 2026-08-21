import React from 'react';
import { Loader2, Radio } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
  description?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Initializing Boona Sales Engine...',
  description = 'Connecting to station session services & database layer',
}) => {
  return (
    <div className="min-h-[400px] flex flex-col items-center justify-center p-8 space-y-4 text-center">
      <div className="relative">
        <div className="w-14 h-14 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shadow-sm">
          <Radio className="w-7 h-7 animate-pulse" />
        </div>
        <div className="absolute -bottom-1 -right-1 bg-white p-1 rounded-full border border-slate-200 shadow-xs">
          <Loader2 className="w-4 h-4 text-orange-600 animate-spin" />
        </div>
      </div>

      <div className="space-y-1 max-w-sm">
        <h4 className="font-bold text-slate-900 text-sm">{message}</h4>
        <p className="text-xs text-slate-500">{description}</p>
      </div>

      <div className="w-48 h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full bg-orange-600 rounded-full animate-pulse w-2/3" />
      </div>
    </div>
  );
};
