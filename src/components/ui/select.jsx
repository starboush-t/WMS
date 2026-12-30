import { createContext, useContext, useState } from "react";

const SelectContext = createContext(null);

export function Select({ value, onValueChange, children }) {
  const [open, setOpen] = useState(false);
  const [internalValue, setInternalValue] = useState(value);
  const currentValue = value ?? internalValue;
  const setValue = (nextValue) => {
    if (value === undefined) setInternalValue(nextValue);
    onValueChange?.(nextValue);
    setOpen(false);
  };

  return (
    <SelectContext.Provider value={{ value: currentValue, open, setOpen, setValue }}>
      <div className="relative">{children}</div>
    </SelectContext.Provider>
  );
}

export function SelectTrigger({ className = "", children, ...props }) {
  const select = useContext(SelectContext);
  if (!select) throw new Error("SelectTrigger must be used inside Select");
  return (
    <button
      type="button"
      aria-haspopup="listbox"
      aria-expanded={select.open}
      className={`inline-flex items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm ${className}`}
      onClick={() => select.setOpen(!select.open)}
      {...props}
    >
      {children}
    </button>
  );
}

export function SelectValue({ placeholder = "Select an option" }) {
  const select = useContext(SelectContext);
  if (!select) throw new Error("SelectValue must be used inside Select");
  return <span>{select.value || placeholder}</span>;
}

export function SelectContent({ className = "", children, ...props }) {
  const select = useContext(SelectContext);
  if (!select) throw new Error("SelectContent must be used inside Select");
  if (!select.open) return null;
  return (
    <div
      role="listbox"
      className={`absolute right-0 z-50 mt-1 min-w-full rounded-md border border-slate-200 bg-white p-1 text-slate-900 shadow-lg ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function SelectItem({ value, className = "", children, ...props }) {
  const select = useContext(SelectContext);
  if (!select) throw new Error("SelectItem must be used inside Select");
  return (
    <button
      type="button"
      role="option"
      aria-selected={select.value === value}
      className={`block w-full rounded px-3 py-2 text-left text-sm hover:bg-slate-100 ${className}`}
      onClick={() => select.setValue(value)}
      {...props}
    >
      {children}
    </button>
  );
}
