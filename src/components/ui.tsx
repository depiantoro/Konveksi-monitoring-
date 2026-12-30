import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  FileImage,
  Inbox,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export const StatusLabel: React.FC<{ label: string; tone: BadgeTone }> = ({ label, tone }) => {
  const colorClass = {
    success: 'text-[#15803D] dark:text-[#4ADE80]',
    warning: 'text-[#B45309] dark:text-[#FBBF24]',
    danger: 'text-[#C80405] dark:text-[#FF6B6B]',
    info: 'text-[#1D4ED8] dark:text-[#60A5FA]',
    neutral: 'text-[#4B5563] dark:text-[#9CA3AF]',
  }[tone];

  return <span className={`text-xs font-semibold whitespace-nowrap ${colorClass}`}>{label}</span>;
};

export const PrimaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }
> = ({ children, icon, className = '', ...props }) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#111315] text-white dark:bg-[#F3F4F6] dark:text-[#111315] font-semibold text-sm hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity cursor-pointer whitespace-nowrap shrink-0 ${className}`}
  >
    {icon}
    <span>{children}</span>
  </button>
);

export const CrimsonButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }
> = ({ children, icon, className = '', ...props }) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#C80405] text-white dark:bg-[#E80102] font-semibold text-sm hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity cursor-pointer whitespace-nowrap shrink-0 ${className}`}
  >
    {icon}
    <span>{children}</span>
  </button>
);

export const SecondaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }
> = ({ children, icon, className = '', ...props }) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#141619] text-[#111315] dark:text-[#F3F4F6] font-semibold text-sm hover:bg-[#ECEEF2] dark:hover:bg-[#1F2227] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0 ${className}`}
  >
    {icon}
    <span>{children}</span>
  </button>
);

export const Panel: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div
    className={`bg-white dark:bg-[#141619] border border-[#E5E7EB] dark:border-[#262A31] rounded-2xl ${className}`}
  >
    {children}
  </div>
);

export const SearchInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}> = ({ value, onChange, placeholder, className = '' }) => (
  <div className={`relative ${className}`}>
    <Search className="w-4 h-4 text-[#6B7280] dark:text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#141619] text-sm text-[#111315] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
    />
  </div>
);

export const SegmentedFilter: React.FC<{
  options: { value: string; label: string }[];
  selected: string;
  onSelect: (value: string) => void;
}> = ({ options, selected, onSelect }) => (
  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#ECEEF2] dark:bg-[#1F2227] overflow-x-auto max-w-full">
    {options.map((opt) => {
      const active = opt.value === selected;
      return (
        <button
          key={opt.value}
          type="button"
          onClick={() => onSelect(opt.value)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            active
              ? 'bg-white dark:bg-[#141619] text-[#111315] dark:text-[#F3F4F6] shadow-xs'
              : 'text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111315] dark:hover:text-[#F3F4F6]'
          }`}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

export const ProgressBar: React.FC<{
  percent: number;
  tone?: 'crimson' | 'success' | 'info' | 'warning';
  heightClass?: string;
}> = ({ percent, tone = 'crimson', heightClass = 'h-2' }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const fill = {
    crimson: 'bg-[#C80405] dark:bg-[#FF4D4F]',
    success: 'bg-[#15803D] dark:bg-[#22C55E]',
    info: 'bg-[#1D4ED8] dark:bg-[#3B82F6]',
    warning: 'bg-[#D97706] dark:bg-[#F59E0B]',
  }[tone];

  return (
    <div className={`w-full ${heightClass} rounded-full bg-[#ECEEF2] dark:bg-[#1F2227] overflow-hidden`}>
      <div className={`h-full rounded-full transition-all duration-200 ${fill}`} style={{ width: `${clamped}%` }} />
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6">
    <div className="w-12 h-12 rounded-2xl bg-[#ECEEF2] dark:bg-[#1F2227] flex items-center justify-center mb-4">
      <Inbox className="w-6 h-6 text-[#6B7280] dark:text-[#9CA3AF]" />
    </div>
    <h3 className="text-base font-semibold text-[#111315] dark:text-[#F3F4F6]">{title}</h3>
    <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF] mt-1 max-w-md">{description}</p>
    {actionLabel && onAction && (
      <div className="mt-5">
        <PrimaryButton onClick={onAction}>{actionLabel}</PrimaryButton>
      </div>
    )}
  </div>
);

export const SyncStatusButton: React.FC<{
  pendingCount: number;
  onClick: () => void;
}> = ({ pendingCount, onClick }) => {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const Icon = !isOnline ? CloudOff : pendingCount > 0 ? RefreshCw : Cloud;
  const label = !isOnline
    ? `Offline · ${pendingCount} antrean`
    : pendingCount > 0
      ? `${pendingCount} menunggu sinkron`
      : 'Tersinkron';
  const tone = !isOnline
    ? 'text-[#B45309] dark:text-[#FBBF24] border-[#FDE68A] dark:border-[#78350F] bg-[#FFFBEB] dark:bg-[#2A1D08]'
    : pendingCount > 0
      ? 'text-[#1D4ED8] dark:text-[#60A5FA] border-[#BFDBFE] dark:border-[#1E3A8A] bg-[#EFF6FF] dark:bg-[#10203E]'
      : 'text-[#15803D] dark:text-[#4ADE80] border-[#BBF7D0] dark:border-[#14532D] bg-[#F0FDF4] dark:bg-[#0D2918]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85 transition-opacity ${tone}`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );
};

export const AttachmentRow: React.FC<{
  fileName: string;
  subtitle: string;
  imageUrl?: string;
  onClick?: () => void;
}> = ({ fileName, subtitle, imageUrl, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={!onClick}
    className={`w-full flex items-center gap-3 p-3 rounded-xl bg-[#ECEEF2] dark:bg-[#1F2227] text-left ${
      onClick ? 'hover:opacity-90 cursor-pointer' : 'cursor-default'
    }`}
  >
    {imageUrl ? (
      <img
        src={imageUrl}
        alt={fileName}
        className="w-12 h-12 rounded-lg object-cover shrink-0 border border-[#D1D5DB] dark:border-[#32363E]"
      />
    ) : (
      <div className="w-12 h-12 rounded-lg bg-white dark:bg-[#141619] flex items-center justify-center shrink-0">
        <FileImage className="w-5 h-5 text-[#4B5563] dark:text-[#9CA3AF]" />
      </div>
    )}
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold text-[#111315] dark:text-[#F3F4F6] truncate">{fileName}</p>
      <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] truncate">{subtitle}</p>
    </div>
  </button>
);

export const FieldNote: React.FC<{ tone?: 'warning' | 'danger' | 'success'; text: string }> = ({
  tone = 'warning',
  text,
}) => {
  const styles = {
    warning: 'text-[#B45309] dark:text-[#FBBF24]',
    danger: 'text-[#C80405] dark:text-[#FF6B6B]',
    success: 'text-[#15803D] dark:text-[#4ADE80]',
  }[tone];
  const Icon = tone === 'success' ? CheckCircle2 : AlertTriangle;
  return (
    <div className={`flex items-start gap-1.5 text-xs ${styles}`}>
      <Icon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
      <span>{text}</span>
    </div>
  );
};

export const ModalDialog: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#141619] border border-[#E5E7EB] dark:border-[#262A31] p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h3 className="text-lg font-semibold text-[#111315] dark:text-[#F3F4F6]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-[#ECEEF2] dark:hover:bg-[#1F2227] text-[#4B5563] dark:text-[#9CA3AF] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const TextField: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label: string; helper?: string }
> = ({ label, helper, className = '', ...props }) => (
  <label className="block space-y-1.5">
    <span className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">{label}</span>
    <input
      {...props}
      className={`w-full h-11 px-3.5 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#0B0C0E] text-sm text-[#111315] dark:text-[#F3F4F6] placeholder:text-[#9CA3AF] ${className}`}
    />
    {helper && <span className="block text-xs text-[#6B7280] dark:text-[#9CA3AF]">{helper}</span>}
  </label>
);

export const TextAreaField: React.FC<
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; helper?: string }
> = ({ label, helper, className = '', ...props }) => (
  <label className="block space-y-1.5">
    <span className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">{label}</span>
    <textarea
      {...props}
      className={`w-full p-3.5 rounded-xl border border-[#D1D5DB] dark:border-[#32363E] bg-white dark:bg-[#0B0C0E] text-sm text-[#111315] dark:text-[#F3F4F6] placeholder:text-[#9CA3AF] resize-y ${className}`}
    />
    {helper && <span className="block text-xs text-[#6B7280] dark:text-[#9CA3AF]">{helper}</span>}
  </label>
);
