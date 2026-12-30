export function Card({ className = "", ...props }) {
  return <div className={`rounded-xl border border-slate-200 bg-white text-slate-900 ${className}`} {...props} />;
}

export function CardContent({ className = "", ...props }) {
  return <div className={className} {...props} />;
}

export function CardHeader({ className = "", ...props }) {
  return <div className={`space-y-2 p-5 ${className}`} {...props} />;
}

export function CardTitle({ className = "", ...props }) {
  return <h2 className={`font-semibold leading-none tracking-tight ${className}`} {...props} />;
}
