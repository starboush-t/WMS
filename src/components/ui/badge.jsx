export function Badge({ className = "", variant = "default", ...props }) {
  const outline = variant === "outline" ? "border border-slate-300 bg-transparent text-slate-700" : "";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${outline} ${className}`}
      {...props}
    />
  );
}
