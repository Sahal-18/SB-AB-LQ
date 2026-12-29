interface Props {
  value: number;
  label?: string;
  tone?: 'light' | 'dark';
  className?: string;
}

export default function ProgressBar({ value, label, tone = 'light', className = '' }: Props) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const track = tone === 'dark' ? 'bg-gray-700' : 'bg-gray-200';
  const fill = tone === 'dark' ? 'bg-teal-400' : 'bg-teal-600';
  const text = tone === 'dark' ? 'text-gray-300' : 'text-gray-600';

  return (
    <div className={className}>
      {label && (
        <div className={`mb-1 flex items-center justify-between gap-2 text-xs font-medium ${text}`}>
          <span>{label}</span>
          <span>{pct}%</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label || 'Progress'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className={`h-2 w-full overflow-hidden rounded-full ${track}`}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ease-out ${fill}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
