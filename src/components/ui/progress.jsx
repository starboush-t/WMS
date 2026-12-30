export function Progress({ className = "", value = 0, ...props }) {
  const progress = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
      className={`h-2 w-full overflow-hidden rounded-full bg-slate-100 ${className}`}
      {...props}
    >
      <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
    </div>
  );
}
