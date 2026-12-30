import { createContext, useContext, useState } from "react";

const TabsContext = createContext(null);

export function Tabs({ defaultValue, value, onValueChange, children, ...props }) {
  const [selected, setSelected] = useState(defaultValue);
  const currentValue = value ?? selected;
  const setValue = (nextValue) => {
    if (value === undefined) setSelected(nextValue);
    onValueChange?.(nextValue);
  };

  return (
    <TabsContext.Provider value={{ value: currentValue, setValue }}>
      <div {...props}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({ className = "", ...props }) {
  return <div role="tablist" className={className} {...props} />;
}

export function TabsTrigger({ value, className = "", ...props }) {
  const tabs = useContext(TabsContext);
  if (!tabs) throw new Error("TabsTrigger must be used inside Tabs");
  const active = tabs.value === value;

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={`${className} ${active ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:text-slate-900"}`}
      onClick={() => tabs.setValue(value)}
      {...props}
    />
  );
}

export function TabsContent({ value, className = "", ...props }) {
  const tabs = useContext(TabsContext);
  if (!tabs) throw new Error("TabsContent must be used inside Tabs");
  if (tabs.value !== value) return null;
  return <div role="tabpanel" className={className} {...props} />;
}
