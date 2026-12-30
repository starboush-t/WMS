// import React, { useMemo, useRef, useState } from "react";
// import { AnimatePresence, motion } from "framer-motion";
// import { AlertTriangle, Barcode, Boxes, CheckCircle2, ClipboardCheck, History, ScanLine, Search, ShieldCheck, Upload, XCircle } from "lucide-react";
// import * as XLSX from "xlsx";
// import { Button } from "@/components/ui/button";
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { Input } from "@/components/ui/input";
// import { Badge } from "@/components/ui/badge";
// import { Progress } from "@/components/ui/progress";
// import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// const text = v => String(v ?? "").trim();
// const num = v => Number(String(v ?? 0).replace(/,/g, "")) || 0;
// const clean = v => text(v).toLowerCase().replace(/[^a-z0-9]/g, "");
// const cell = (row, aliases) => {
//   const keys = aliases.map(clean);
//   const found = Object.entries(row).find(([key]) => keys.includes(clean(key)));
//   return found?.[1] ?? "";
// };

// const DEFAULT_LEVELS = [
//   { code: "PIECE", name: "Piece", aliases: ["6", "EA", "EACH", "PCS", "PIECE", "PC"] },
//   { code: "INNER_PACK", name: "Inner Pack", aliases: ["3", "PACK", "PK", "INNER"] },
//   { code: "CARTON", name: "Carton", aliases: ["2", "CARTON", "CASE", "CTN", "CS"] },
//   { code: "PALLET", name: "Pallet", aliases: ["1", "PALLET", "PLT"] },
// ];

// const findLevelIndex = (rawUom, levels) => {
//   const value = text(rawUom).toUpperCase();
//   return levels.findIndex(level =>
//     level.code === value || level.name.toUpperCase() === value ||
//     (level.aliases || []).map(v => text(v).toUpperCase()).includes(value)
//   );
// };

// const baseFactorForLevel = (levelIndex, levels) => {
//   let factor = 1;
//   for (let i = 0; i < levelIndex; i += 1) {
//     const conversion = num(levels[i].unitsPerNextLevel);
//     if (conversion <= 0) return 0;
//     factor *= conversion;
//   }
//   return factor;
// };

// const consolidateBaseQuantity = (baseQuantity, levels) => {
//   const working = levels.map(level => ({ ...level, quantity: 0 }));
//   const errors = [];
//   working[0].quantity = num(baseQuantity);

//   for (let i = 0; i < working.length - 1; i += 1) {
//     const factor = num(working[i].unitsPerNextLevel);
//     if (factor <= 0) {
//       errors.push(`Invalid conversion from ${working[i].name} to ${working[i + 1].name}`);
//       continue;
//     }
//     const promoted = Math.floor(working[i].quantity / factor);
//     working[i].quantity %= factor;
//     working[i + 1].quantity += promoted;
//   }

//   return {
//     levels: working.filter(level => level.quantity > 0).reverse(),
//     errors,
//   };
// };

// const buildDynamicHierarchy = (rows, item, existing = {}) => {
//   const levels = DEFAULT_LEVELS.map(level => ({ ...level }));

//   const pieceToPack = num(cell(rows[0] || {}, ["Pieces Per Pack", "Units Per Pack", "Pack Qty", "Inner Qty", "Pack Conversion"])) || num(existing.pieceToPack);
//   const packsPerCarton = num(cell(rows[0] || {}, ["Packs Per Carton", "Packs Per Case", "Carton Qty", "Case Pack", "Case Conversion"])) || num(existing.packsPerCarton);
//   const cartonsPerPallet = num(cell(rows[0] || {}, ["Cartons Per Pallet", "Cases Per Pallet", "Pallet Qty", "Pallet Conversion"])) || num(existing.cartonsPerPallet);

//   levels[0].unitsPerNextLevel = pieceToPack;
//   levels[1].unitsPerNextLevel = packsPerCarton;
//   levels[2].unitsPerNextLevel = cartonsPerPallet;
//   levels[3].unitsPerNextLevel = null;

//   const barcodeByLevel = { ...(existing.barcodeByLevel || {}) };
//   rows.forEach(row => {
//     const index = findLevelIndex(cell(row, ["UOM", "UOM Code", "Unit"]), levels);
//     const barcode = text(cell(row, ["Barcode", "GTIN", "EAN"]));
//     if (index >= 0 && barcode) barcodeByLevel[levels[index].code] = barcode;
//   });

//   levels.forEach(level => { level.barcode = barcodeByLevel[level.code] || ""; });
//   return levels;
// };

// const convertMixedRowsToScanningRows = ({ lpn, order, item, description, sourceRows, levels }) => {
//   const errors = [];
//   let totalBaseQuantity = 0;

//   sourceRows.forEach((row, index) => {
//     const levelIndex = findLevelIndex(row.uom, levels);
//     if (levelIndex < 0) {
//       errors.push(`Unknown UOM ${row.uom} in row ${index + 1}`);
//       return;
//     }
//     const factor = baseFactorForLevel(levelIndex, levels);
//     if (factor <= 0) {
//       errors.push(`Incomplete conversion path for ${levels[levelIndex].name}`);
//       return;
//     }
//     totalBaseQuantity += num(row.quantity) * factor;
//   });

//   const consolidated = consolidateBaseQuantity(totalBaseQuantity, levels);
//   errors.push(...consolidated.errors);

//   const scanningRows = consolidated.levels.map(level => {
//     const levelIndex = levels.findIndex(x => x.code === level.code);
//     const baseFactor = baseFactorForLevel(levelIndex, levels);
//     const rowErrors = [];
//     if (!level.barcode) rowErrors.push(`Missing ${level.name} barcode for ${item}`);
//     if (baseFactor <= 0) rowErrors.push(`Invalid ${level.name} factor for ${item}`);

//     return {
//       key: `${lpn}|${order}|${item}|${level.code}|${level.barcode || "MISSING"}`,
//       uomCode: level.code,
//       uomName: level.name,
//       barcode: level.barcode,
//       requiredQuantity: level.quantity,
//       baseFactor,
//       errors: rowErrors,
//     };
//   });

//   const rebuilt = scanningRows.reduce((sum, row) => sum + row.requiredQuantity * row.baseFactor, 0);
//   if (rebuilt !== totalBaseQuantity) errors.push(`Conversion balance error for ${item}: ${totalBaseQuantity} != ${rebuilt}`);

//   return {
//     groupKey: `${lpn}|${order}|${item}`,
//     order, item, description, levels,
//     totalBaseQuantity,
//     rows: scanningRows.map(row => ({ ...row, errors: [...new Set([...row.errors, ...errors])] })),
//     errors: [...new Set(errors)],
//   };
// };

// const validateRow = row => {
//   const lpn = text(cell(row, ["LPN"]));
//   const rawQty = text(cell(row, ["UOM Qty", "Quantity", "Qty"]));
//   if (!lpn && !rawQty) return []; // صف بيانات أصناف وليس سطر طلب

//   const uom = text(cell(row, ["UOM", "UOM Code", "Unit"]));
//   const qty = num(rawQty);
//   const problems = [];
//   if (!lpn) problems.push("LPN مفقود");
//   if (!text(cell(row, ["Item", "SKU", "Item Code"]))) problems.push("رقم الصنف مفقود");
//   if (findLevelIndex(uom, DEFAULT_LEVELS) < 0) problems.push(uom ? `وحدة غير معروفة: ${uom}` : "الوحدة مفقودة");
//   if (!Number.isInteger(qty) || qty <= 0) problems.push("الكمية يجب أن تكون عدداً صحيحاً أكبر من صفر");
//   return problems;
// };

// const demo = [{
//   lpn: "01294720", order: "1000636283", trip: "TRIP-105", customer: "Demo Customer", status: "Picked",
//   itemGroups: [{
//     groupKey: "01294720|1000636283|26805", order: "1000636283", item: "26805", description: "Dynamic hierarchy demo",
//     totalBaseQuantity: 1152, errors: [],
//     rows: [{ key: "01294720|1000636283|26805|PALLET|6281100356080-PL", uomCode: "PALLET", uomName: "Pallet", barcode: "6281100356080-PL", requiredQuantity: 1, baseFactor: 1152, errors: [] }],
//   }],
// }];

// export default function App() {
//   const [lpns, setLpns] = useState(demo);
//   const [activeId, setActiveId] = useState(demo[0].lpn);
//   const [counts, setCounts] = useState({});
//   const [scan, setScan] = useState("");
//   const [message, setMessage] = useState(null);
//   const [history, setHistory] = useState([]);
//   const [search, setSearch] = useState("");
//   const [fileName, setFileName] = useState("");
//   const [importErrors, setImportErrors] = useState([]);
//   const scanRef = useRef(null);

//   const active = lpns.find(x => x.lpn === activeId) || lpns[0];
//   const countKey = (lpn, rowKey) => `${lpn}|${rowKey}`;
//   const activeRows = active?.itemGroups.flatMap(group => group.rows) || [];
//   const requiredBase = activeRows.reduce((sum, row) => sum + row.requiredQuantity * row.baseFactor, 0);
//   const scannedBase = activeRows.reduce((sum, row) => sum + num(counts[countKey(active.lpn, row.key)]) * row.baseFactor, 0);
//   const progress = requiredBase ? Math.min(100, scannedBase / requiredBase * 100) : 0;
//   const filtered = lpns.filter(x => `${x.lpn} ${x.order} ${x.customer}`.toLowerCase().includes(search.toLowerCase()));
//   const metrics = useMemo(() => ({
//     total: lpns.length,
//     verified: lpns.filter(x => x.status === "Verified").length,
//     hold: lpns.filter(x => x.status === "Hold").length,
//   }), [lpns]);

//   const notify = (type, textValue) => {
//     setMessage({ type, text: textValue });
//     setTimeout(() => setMessage(null), 3500);
//   };

//   const addHistory = (action, result, value = "") => setHistory(current => [{
//     id: `${Date.now()}-${Math.random()}`,
//     time: new Date().toLocaleTimeString("en-GB"),
//     lpn: active?.lpn || "-", action, result, value,
//   }, ...current].slice(0, 100));

//   const importExcel = async event => {
//     const file = event.target.files?.[0];
//     if (!file) return;

//     try {
//       const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
//       const rows = workbook.SheetNames.flatMap(name =>
//         XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval: "", raw: false })
//       );

//       const invalid = workbook.SheetNames.flatMap(name =>
//   XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval: "", raw: false }).flatMap(row => {
//     const problems = validateRow(row);
//     return problems.length ? [`${name} - صف ${row.__rowNum__ + 1}: ${problems.join("، ")}`] : [];
//   })
// );
// setImportErrors(invalid);
// if (invalid.length) throw new Error(`تم رفض الملف: ${invalid.length} صف غير صالح (التفاصيل في Data Import)`);

//       const source = rows.filter(row =>
//         text(cell(row, ["LPN"])) &&
//         text(cell(row, ["Item", "SKU", "Item Code"])) &&
//         text(cell(row, ["UOM", "UOM Code", "Unit"])) &&
//         num(cell(row, ["UOM Qty", "Quantity", "Qty"])) > 0
//       );
//       if (!source.length) throw new Error("Required columns not found: LPN, Item, UOM and UOM Qty");

//       const groups = new Map();
//       source.forEach(row => {
//         const lpn = text(cell(row, ["LPN"]));
//         const order = text(cell(row, ["Order Number", "Order"]));
//         const item = text(cell(row, ["Item", "SKU", "Item Code"]));
//         const key = `${lpn}|${order}|${item}`;
//         const old = groups.get(key) || {
//           lpn, order, item,
//           trip: text(cell(row, ["Trip", "Trip Number"])) || "Unassigned",
//           customer: text(cell(row, ["Customer", "Customer Name"])) || "-",
//           description: text(cell(row, ["Description", "Item Description", "Localized Description", "LOCALIZED_DESCR"])) || "No description",
//           rawRows: [], allRows: rows,
//         };
//         groups.set(key, {
//           ...old,
//           rawRows: [...old.rawRows, {
//             uom: text(cell(row, ["UOM", "UOM Code", "Unit"])),
//             quantity: num(cell(row, ["UOM Qty", "Quantity", "Qty"])),
//           }],
//         });
//       });

//       const lpnMap = new Map();
//       groups.forEach(group => {
//         const itemRows = group.allRows.filter(row => text(cell(row, ["Item", "SKU", "Item Code"])) === group.item);
//         const levels = buildDynamicHierarchy(itemRows, group.item);
//         const converted = convertMixedRowsToScanningRows({
//           lpn: group.lpn, order: group.order, item: group.item,
//           description: group.description, sourceRows: group.rawRows, levels,
//         });

//         if (!lpnMap.has(group.lpn)) {
//           lpnMap.set(group.lpn, {
//             lpn: group.lpn, order: group.order, trip: group.trip,
//             customer: group.customer, status: "Picked", itemGroups: [],
//           });
//         }
//         lpnMap.get(group.lpn).itemGroups.push(converted);
//       });

//       const result = [...lpnMap.values()].map(lpn => ({
//         ...lpn,
//         status: lpn.itemGroups.some(group =>
//           group.errors.length || !group.rows.length ||
//           group.rows.some(row => row.errors.length || !row.barcode || row.baseFactor <= 0)
//         ) ? "Hold" : "Picked",
//       }));

//       setLpns(result);
//       setActiveId(result[0]?.lpn || "");
//       setCounts({});
//       setFileName(file.name);
//       notify("success", `Imported ${result.length} LPN with dynamic packaging hierarchy.`);
//       addHistory("Excel import", "Converted", file.name);
//     } catch (error) {
//       notify("error", error.message || "Import failed");
//       addHistory("Excel import", "Rejected", file.name);
//     } finally {
//       event.target.value = "";
//     }
//   };

//   const processScan = () => {
//     const value = text(scan);
//     if (!active || !value) return;
//     const matches = activeRows.filter(row => row.barcode === value);
//     const row = matches.find(candidate =>
//       !candidate.errors.length && candidate.baseFactor > 0 &&
//       num(counts[countKey(active.lpn, candidate.key)]) < candidate.requiredQuantity
//     );
//     setScan("");

//     if (!matches.length) {
//       notify("error", `Barcode ${value} is not assigned to a final packaging row in this LPN`);
//       addHistory("Scan", "Wrong barcode", value);
//     } else if (matches.some(candidate => candidate.errors.length || candidate.baseFactor <= 0)) {
//       notify("error", "Scanning blocked: conversion path or destination barcode is invalid.");
//       addHistory("Scan", "Invalid row", value);
//     } else if (!row) {
//       notify("error", "Required quantity for this packaging level is complete.");
//       addHistory("Scan", "Over quantity blocked", value);
//     } else {
//       const key = countKey(active.lpn, row.key);
//       const next = num(counts[key]) + 1;
//       setCounts(current => ({ ...current, [key]: next }));
//       setLpns(current => current.map(entry =>
//         entry.lpn === active.lpn && entry.status === "Picked"
//           ? { ...entry, status: "Under Verification" }
//           : entry
//       ));
//       notify("success", `${row.uomName} scanned: ${next}/${row.requiredQuantity}`);
//       addHistory("Scan", `${row.uomName} accepted`, value);
//     }
//     setTimeout(() => scanRef.current?.focus(), 0);
//   };

//   const verify = () => {
//     const invalid = active?.itemGroups.some(group =>
//       group.errors.length || !group.rows.length ||
//       group.rows.some(row => row.errors.length || !row.barcode || row.baseFactor <= 0)
//     );
//     if (invalid) return notify("error", "Cannot verify: hierarchy, conversion, or barcode errors exist.");

//     const differences = activeRows.filter(row =>
//       num(counts[countKey(active.lpn, row.key)]) !== row.requiredQuantity
//     );
//     const status = differences.length ? "Hold" : "Verified";
//     setLpns(current => current.map(entry =>
//       entry.lpn === active.lpn ? { ...entry, status } : entry
//     ));
//     notify(differences.length ? "error" : "success",
//       differences.length ? `${differences.length} packaging row(s) still have a variance` : "LPN verified successfully"
//     );
//     addHistory("Verification", status);
//   };

//   return (
//     <div dir="ltr" className="min-h-screen bg-[#f3f6fb] text-slate-900">
//       <header className="bg-gradient-to-r from-[#081f3c] via-[#0a4775] to-[#087ea4] text-white shadow-xl">
//         <div className="mx-auto flex max-w-[1500px] items-center px-5 py-5">
//           <div className="flex items-center gap-3"><div className="rounded-2xl bg-white/15 p-3"><ScanLine className="h-7 w-7" /></div><div><h1 className="text-2xl font-bold">WMS Dynamic Packaging Hierarchy</h1><p className="text-sm text-cyan-100">Piece → Inner Pack → Carton → Pallet, with repeat promotion to the highest complete level</p></div></div>
//         </div>
//       </header>

//       <main className="mx-auto max-w-[1500px] space-y-5 p-4 md:p-6">
//         <AnimatePresence>{message && <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`flex items-center gap-3 rounded-2xl border p-4 font-medium ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{message.type === "success" ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}{message.text}</motion.div>}</AnimatePresence>

//         <section className="grid grid-cols-2 gap-3 xl:grid-cols-3">
//           {[["Total LPNs", metrics.total, Boxes], ["Verified", metrics.verified, ShieldCheck], ["On Hold", metrics.hold, AlertTriangle]].map(([label, value, Icon]) => (
//             <Card key={label} className="border-0 shadow-sm"><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-slate-500">{label}</p><p className="text-3xl font-black">{value}</p></div><Icon className="h-7 w-7 text-blue-700" /></CardContent></Card>
//           ))}
//         </section>

//         <Tabs defaultValue="scan">
//           <TabsList className="grid h-auto w-full grid-cols-3 rounded-2xl bg-white p-1 shadow-sm"><TabsTrigger value="scan">Scanning</TabsTrigger><TabsTrigger value="import">Data Import</TabsTrigger><TabsTrigger value="history">Audit Trail</TabsTrigger></TabsList>
//           {importErrors.length > 0 && (
//             <ul dir="rtl" className="mt-4 rounded-xl bg-red-50 p-4 text-red-800">
//               {importErrors.map(error => <li key={error}>{error}</li>)}
//             </ul>
//           )}
//           <TabsContent value="scan" className="mt-5">
//             <div className="grid gap-5 xl:grid-cols-[310px_1fr]">
//               <Card className="border-0 shadow-sm"><CardHeader><CardTitle>LPN Queue</CardTitle><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4" /><Input value={search} onChange={e => setSearch(e.target.value)} className="pl-9" placeholder="Search LPN or order" /></div></CardHeader><CardContent className="space-y-2">{filtered.map(entry => <button key={entry.lpn} onClick={() => { setActiveId(entry.lpn); setScan(""); }} className={`w-full rounded-xl border p-3 text-left ${active?.lpn === entry.lpn ? "border-blue-300 bg-blue-50" : ""}`}><div className="flex justify-between"><strong>{entry.lpn}</strong><Badge>{entry.status}</Badge></div><p className="text-xs text-slate-500">{entry.order} • {entry.trip}</p></button>)}</CardContent></Card>

//               {active && <div className="space-y-5">
//                 <Card className="border-2 border-blue-200"><CardHeader><CardTitle className="flex gap-2"><Barcode className="text-blue-700" />Scan final packaging barcode</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-[1fr_auto]"><Input ref={scanRef} autoFocus value={scan} onChange={e => setScan(e.target.value)} onKeyDown={e => e.key === "Enter" && processScan()} className="h-14 text-lg" placeholder="Scan Pallet, Carton, Inner Pack, or Piece barcode" /><Button onClick={processScan} className="h-14 bg-blue-700">Add scan</Button></CardContent></Card>

//                 <Card><CardContent className="p-5"><div className="mb-2 flex justify-between"><strong>Base-quantity weighted progress</strong><span>{Math.round(progress)}%</span></div><Progress value={progress} /><p className="mt-2 text-xs text-slate-500">{scannedBase} / {requiredBase} pieces represented by scanned packaging units</p></CardContent></Card>

//                 {active.itemGroups.map(group => <Card key={group.groupKey} className="border-0 shadow-sm"><CardHeader><CardTitle>{group.item}</CardTitle><p className="text-sm text-slate-600">{group.description}</p><p className="text-xs text-slate-400">Order: {group.order} • Base total: {group.totalBaseQuantity}</p></CardHeader><CardContent className="space-y-3">{group.rows.map(row => {
//                   const scannedValue = num(counts[countKey(active.lpn, row.key)]);
//                   const remaining = Math.max(row.requiredQuantity - scannedValue, 0);
//                   const complete = scannedValue === row.requiredQuantity;
//                   return <div key={row.key} className={`grid gap-3 rounded-2xl border p-4 lg:grid-cols-[1fr_1.2fr_.7fr_.7fr_.7fr] lg:items-center ${complete ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white"}`}><div><Badge className="bg-blue-700">{row.uomName}</Badge><p className="mt-2 text-xs text-slate-500">Factor: {row.baseFactor} pieces</p></div><div><p className="text-xs text-slate-500">Destination barcode</p><p className="font-mono font-bold">{row.barcode || "Missing"}</p></div><div><p className="text-xs text-slate-500">Expected</p><p className="text-xl font-black text-blue-800">{row.requiredQuantity}</p></div><div><p className="text-xs text-slate-500">Scanned</p><p className="text-xl font-black text-emerald-800">{scannedValue}</p></div><div><p className="text-xs text-slate-500">Remaining</p><p className="text-xl font-black text-amber-800">{remaining}</p></div>{row.errors.length > 0 && <div className="lg:col-span-5 rounded-xl bg-red-50 p-3 text-red-800">{row.errors.join(" • ")}</div>}</div>;
//                 })}{group.errors.length > 0 && <div className="rounded-xl bg-red-50 p-3 text-red-800">{group.errors.join(" • ")}</div>}</CardContent></Card>)}

//                 <Button onClick={verify} className="w-full bg-emerald-700 py-6"><ClipboardCheck className="mr-2" />Complete verification</Button>
//               </div>}
//             </div>
//           </TabsContent>

//           <TabsContent value="import" className="mt-5"><Card><CardContent className="p-8"><label className="flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-blue-300 bg-blue-50"><Upload className="mb-3 h-10 w-10 text-blue-700" /><strong>{fileName || "Choose Excel file"}</strong><p className="mt-2 text-sm text-slate-500">Supports Pieces Per Pack, Packs Per Carton, Cartons Per Pallet, and a barcode for each UOM level.</p><input type="file" accept=".xls,.xlsx" className="hidden" onChange={importExcel} /></label></CardContent></Card></TabsContent>

//           <TabsContent value="history" className="mt-5"><Card><CardHeader><CardTitle className="flex gap-2"><History />Audit trail</CardTitle></CardHeader><CardContent className="space-y-2">{history.length ? history.map(entry => <div key={entry.id} className="grid gap-2 rounded-xl border p-3 md:grid-cols-5"><span>{entry.time}</span><strong>{entry.lpn}</strong><span>{entry.action}</span><Badge variant="outline">{entry.result}</Badge><span>{entry.value}</span></div>) : <p className="p-8 text-center text-slate-400">No transactions yet</p>}</CardContent></Card></TabsContent>
//         </Tabs>
//       </main>
//     </div>
//   );
// }

import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Barcode, Boxes, CheckCircle2, ClipboardCheck, History, ScanLine, Search, ShieldCheck, Upload, XCircle } from "lucide-react";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const text = v => String(v ?? "").trim();
const num = v => Number(String(v ?? 0).replace(/,/g, "")) || 0;
const clean = v => text(v).toLowerCase().replace(/[^a-z0-9]/g, "");
const cell = (row, aliases) => {
  const keys = aliases.map(clean);
  const found = Object.entries(row).find(([key]) => keys.includes(clean(key)));
  return found?.[1] ?? "";
};

const DEFAULT_LEVELS = [
  { code: "PIECE", name: "Piece", aliases: ["6", "EA", "EACH", "PCS", "PIECE", "PC"] },
  { code: "INNER_PACK", name: "Inner Pack", aliases: ["3", "PACK", "PK", "INNER"] },
  { code: "CARTON", name: "Carton", aliases: ["2", "CARTON", "CASE", "CTN", "CS"] },
  { code: "PALLET", name: "Pallet", aliases: ["1", "PALLET", "PLT"] },
];

const findLevelIndex = (rawUom, levels) => {
  const value = text(rawUom).toUpperCase();
  return levels.findIndex(level =>
    level.code === value || level.name.toUpperCase() === value ||
    (level.aliases || []).map(v => text(v).toUpperCase()).includes(value)
  );
};

const buildDynamicHierarchy = (rows, item, existing = {}) => {
  const levels = DEFAULT_LEVELS.map(level => ({ ...level }));

  const pieceToPack = num(cell(rows[0] || {}, ["Pieces Per Pack", "Units Per Pack", "Pack Qty", "Inner Qty", "Pack Conversion"])) || num(existing.pieceToPack);
  const packsPerCarton = num(cell(rows[0] || {}, ["Packs Per Carton", "Packs Per Case", "Carton Qty", "Case Pack", "Case Conversion"])) || num(existing.packsPerCarton);
  const cartonsPerPallet = num(cell(rows[0] || {}, ["Cartons Per Pallet", "Cases Per Pallet", "Pallet Qty", "Pallet Conversion"])) || num(existing.cartonsPerPallet);

  levels[0].unitsPerNextLevel = pieceToPack;
  levels[1].unitsPerNextLevel = packsPerCarton;
  levels[2].unitsPerNextLevel = cartonsPerPallet;
  levels[3].unitsPerNextLevel = null;

  const barcodeByLevel = { ...(existing.barcodeByLevel || {}) };
  rows.forEach(row => {
    const index = findLevelIndex(cell(row, ["UOM", "UOM Code", "Unit"]), levels);
    const barcode = text(cell(row, ["Barcode", "GTIN", "EAN"]));
    if (index >= 0 && barcode) barcodeByLevel[levels[index].code] = barcode;
  });

  levels.forEach(level => { level.barcode = barcodeByLevel[level.code] || ""; });
  return levels;
};

const buildScanningRows = ({ lpn, order, item, description, sourceRows, levels }) => {
  const totals = new Map();
  sourceRows.forEach(({ uom, quantity }) => {
    const index = findLevelIndex(uom, levels);
    totals.set(index, (totals.get(index) || 0) + quantity);
  });

  const rows = [...totals].map(([index, quantity]) => {
    const level = levels[index];
    return {
      key: `${lpn}|${order}|${item}|${level.code}`,
      uomCode: level.code,
      uomName: level.name,
      barcode: level.barcode,
      requiredQuantity: quantity,
      errors: level.barcode ? [] : [`Missing ${level.name} barcode for ${item}`],
    };
  });

  return { groupKey: `${lpn}|${order}|${item}`, order, item, description, rows, errors: [] };
};

const validateRow = row => {
  const lpn = text(cell(row, ["LPN"]));
  const rawQty = text(cell(row, ["UOM Qty", "Quantity", "Qty"]));
  if (!lpn && !rawQty) return []; // صف بيانات أصناف وليس سطر طلب

  const uom = text(cell(row, ["UOM", "UOM Code", "Unit"]));
  const qty = num(rawQty);
  const problems = [];
  if (!lpn) problems.push("LPN مفقود");
  if (!text(cell(row, ["Item", "SKU", "Item Code"]))) problems.push("رقم الصنف مفقود");
  if (findLevelIndex(uom, DEFAULT_LEVELS) < 0) problems.push(uom ? `وحدة غير معروفة: ${uom}` : "الوحدة مفقودة");
  if (!Number.isInteger(qty) || qty <= 0) problems.push("الكمية يجب أن تكون عدداً صحيحاً أكبر من صفر");
  return problems;
};

const demo = [{
  lpn: "01294720", order: "1000636283", trip: "TRIP-105", customer: "Demo Customer", status: "Picked",
  itemGroups: [{
    groupKey: "01294720|1000636283|26805", order: "1000636283", item: "26805", description: "Dynamic hierarchy demo",
    errors: [],
    rows: [{ key: "01294720|1000636283|26805|PALLET|6281100356080-PL", uomCode: "PALLET", uomName: "Pallet", barcode: "6281100356080-PL", requiredQuantity: 1, errors: [] }],
  }],
}];

export default function App() {
  const [lpns, setLpns] = useState(demo);
  const [activeId, setActiveId] = useState(demo[0].lpn);
  const [counts, setCounts] = useState({});
  const [scan, setScan] = useState("");
  const [message, setMessage] = useState(null);
  const [history, setHistory] = useState([]);
  const [search, setSearch] = useState("");
  const [fileName, setFileName] = useState("");
  const [importErrors, setImportErrors] = useState([]);
  const scanRef = useRef(null);

  const active = lpns.find(x => x.lpn === activeId) || lpns[0];
  const countKey = (lpn, rowKey) => `${lpn}|${rowKey}`;
  const activeRows = active?.itemGroups.flatMap(group => group.rows) || [];
  const requiredUnits = activeRows.reduce((sum, row) => sum + row.requiredQuantity, 0);
  const scannedUnits = activeRows.reduce((sum, row) => sum + num(counts[countKey(active.lpn, row.key)]), 0);
  const progress = requiredUnits ? Math.min(100, scannedUnits / requiredUnits * 100) : 0;
  const filtered = lpns.filter(x => `${x.lpn} ${x.order} ${x.customer}`.toLowerCase().includes(search.toLowerCase()));
  const metrics = useMemo(() => ({
    total: lpns.length,
    verified: lpns.filter(x => x.status === "Verified").length,
    hold: lpns.filter(x => x.status === "Hold").length,
  }), [lpns]);

  const notify = (type, textValue) => {
    setMessage({ type, text: textValue });
    setTimeout(() => setMessage(null), 3500);
  };

  const addHistory = (action, result, value = "") => setHistory(current => [{
    id: `${Date.now()}-${Math.random()}`,
    time: new Date().toLocaleTimeString("en-GB"),
    lpn: active?.lpn || "-", action, result, value,
  }, ...current].slice(0, 100));

  const importExcel = async event => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const rows = workbook.SheetNames.flatMap(name =>
        XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval: "", raw: false })
      );

      const invalid = workbook.SheetNames.flatMap(name =>
  XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval: "", raw: true }).flatMap(row => {
    const problems = validateRow(row);
    return problems.length ? [`${name} - صف ${row.__rowNum__ + 1}: ${problems.join("، ")}`] : [];
  })
);
setImportErrors(invalid);
if (invalid.length) throw new Error(`تم رفض الملف: ${invalid.length} صف غير صالح (التفاصيل في Data Import)`);

      const source = rows.filter(row =>
        text(cell(row, ["LPN"])) &&
        text(cell(row, ["Item", "SKU", "Item Code"])) &&
        text(cell(row, ["UOM", "UOM Code", "Unit"])) &&
        num(cell(row, ["UOM Qty", "Quantity", "Qty"])) > 0
      );
      if (!source.length) throw new Error("Required columns not found: LPN, Item, UOM and UOM Qty");

      const groups = new Map();
      source.forEach(row => {
        const lpn = text(cell(row, ["LPN"]));
        const order = text(cell(row, ["Order Number", "Order"]));
        const item = text(cell(row, ["Item", "SKU", "Item Code"]));
        const key = `${lpn}|${order}|${item}`;
        const old = groups.get(key) || {
          lpn, order, item,
          trip: text(cell(row, ["Trip", "Trip Number"])) || "Unassigned",
          customer: text(cell(row, ["Customer", "Customer Name"])) || "-",
          description: text(cell(row, ["Description", "Item Description", "Localized Description", "LOCALIZED_DESCR"])) || "No description",
          rawRows: [], allRows: rows,
        };
        groups.set(key, {
          ...old,
          rawRows: [...old.rawRows, {
            uom: text(cell(row, ["UOM", "UOM Code", "Unit"])),
            quantity: num(cell(row, ["UOM Qty", "Quantity", "Qty"])),
          }],
        });
      });

      const lpnMap = new Map();
      groups.forEach(group => {
        const itemRows = group.allRows.filter(row => text(cell(row, ["Item", "SKU", "Item Code"])) === group.item);
        const levels = buildDynamicHierarchy(itemRows, group.item);
        const converted = buildScanningRows({
          lpn: group.lpn, order: group.order, item: group.item,
          description: group.description, sourceRows: group.rawRows, levels,
        });

        if (!lpnMap.has(group.lpn)) {
          lpnMap.set(group.lpn, {
            lpn: group.lpn, order: group.order, trip: group.trip,
            customer: group.customer, status: "Picked", itemGroups: [],
          });
        }
        lpnMap.get(group.lpn).itemGroups.push(converted);
      });

      const result = [...lpnMap.values()].map(lpn => ({
        ...lpn,
        status: lpn.itemGroups.some(group =>
          group.errors.length || !group.rows.length ||
          group.rows.some(row => row.errors.length || !row.barcode)
        ) ? "Hold" : "Picked",
      }));

      setLpns(result);
      setActiveId(result[0]?.lpn || "");
      setCounts({});
      setFileName(file.name);
      notify("success", `Imported ${result.length} LPN successfully.`);
      addHistory("Excel import", "Accepted", file.name);
    } catch (error) {
      notify("error", error.message || "Import failed");
      addHistory("Excel import", "Rejected", file.name);
    } finally {
      event.target.value = "";
    }
  };

  const processScan = () => {
    const value = text(scan);
    if (!active || !value) return;
    const matches = activeRows.filter(row => row.barcode === value);
    const row = matches.find(candidate =>
      !candidate.errors.length &&
      num(counts[countKey(active.lpn, candidate.key)]) < candidate.requiredQuantity
    );
    setScan("");

    if (!matches.length) {
      notify("error", `Barcode ${value} is not assigned to a final packaging row in this LPN`);
      addHistory("Scan", "Wrong barcode", value);
    } else if (matches.some(candidate => candidate.errors.length)) {
      notify("error", "Scanning blocked: conversion path or destination barcode is invalid.");
      addHistory("Scan", "Invalid row", value);
    } else if (!row) {
      notify("error", "Required quantity for this packaging level is complete.");
      addHistory("Scan", "Over quantity blocked", value);
    } else {
      const key = countKey(active.lpn, row.key);
      const next = num(counts[key]) + 1;
      setCounts(current => ({ ...current, [key]: next }));
      setLpns(current => current.map(entry =>
        entry.lpn === active.lpn && entry.status === "Picked"
          ? { ...entry, status: "Under Verification" }
          : entry
      ));
      notify("success", `${row.uomName} scanned: ${next}/${row.requiredQuantity}`);
      addHistory("Scan", `${row.uomName} accepted`, value);
    }
    setTimeout(() => scanRef.current?.focus(), 0);
  };

  const verify = () => {
    const invalid = active?.itemGroups.some(group =>
      group.errors.length || !group.rows.length ||
      group.rows.some(row => row.errors.length || !row.barcode)
    );
    if (invalid) return notify("error", "Cannot verify: hierarchy, conversion, or barcode errors exist.");

    const differences = activeRows.filter(row =>
      num(counts[countKey(active.lpn, row.key)]) !== row.requiredQuantity
    );
    const status = differences.length ? "Hold" : "Verified";
    setLpns(current => current.map(entry =>
      entry.lpn === active.lpn ? { ...entry, status } : entry
    ));
    notify(differences.length ? "error" : "success",
      differences.length ? `${differences.length} packaging row(s) still have a variance` : "LPN verified successfully"
    );
    addHistory("Verification", status);
  };

  return (
    <div dir="ltr" className="min-h-screen bg-[#f3f6fb] text-slate-900">
      <header className="bg-gradient-to-r from-[#081f3c] via-[#0a4775] to-[#087ea4] text-white shadow-xl">
        <div className="mx-auto flex max-w-[1500px] items-center px-5 py-5">
          <div className="flex items-center gap-3"><div className="rounded-2xl bg-white/15 p-3"><ScanLine className="h-7 w-7" /></div><div><h1 className="text-2xl font-bold">WMS Dynamic Packaging Hierarchy</h1><p className="text-sm text-cyan-100">Scan each item in the unit listed in the order file</p></div></div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] space-y-5 p-4 md:p-6">
        <AnimatePresence>{message && <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`flex items-center gap-3 rounded-2xl border p-4 font-medium ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{message.type === "success" ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}{message.text}</motion.div>}</AnimatePresence>

        <section className="grid grid-cols-2 gap-3 xl:grid-cols-3">
          {[["Total LPNs", metrics.total, Boxes], ["Verified", metrics.verified, ShieldCheck], ["On Hold", metrics.hold, AlertTriangle]].map(([label, value, Icon]) => (
            <Card key={label} className="border-0 shadow-sm"><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-slate-500">{label}</p><p className="text-3xl font-black">{value}</p></div><Icon className="h-7 w-7 text-blue-700" /></CardContent></Card>
          ))}
        </section>

        <Tabs defaultValue="scan">
          <TabsList className="grid h-auto w-full grid-cols-3 rounded-2xl bg-white p-1 shadow-sm"><TabsTrigger value="scan">Scanning</TabsTrigger><TabsTrigger value="import">Data Import</TabsTrigger><TabsTrigger value="history">Audit Trail</TabsTrigger></TabsList>
          {importErrors.length > 0 && (
            <ul dir="rtl" className="mt-4 rounded-xl bg-red-50 p-4 text-red-800">
              {importErrors.map(error => <li key={error}>{error}</li>)}
            </ul>
          )}
          <TabsContent value="scan" className="mt-5">
            <div className="grid gap-5 xl:grid-cols-[310px_1fr]">
              <Card className="border-0 shadow-sm"><CardHeader><CardTitle>LPN Queue</CardTitle><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4" /><Input value={search} onChange={e => setSearch(e.target.value)} className="pl-9" placeholder="Search LPN or order" /></div></CardHeader><CardContent className="space-y-2">{filtered.map(entry => <button key={entry.lpn} onClick={() => { setActiveId(entry.lpn); setScan(""); }} className={`w-full rounded-xl border p-3 text-left ${active?.lpn === entry.lpn ? "border-blue-300 bg-blue-50" : ""}`}><div className="flex justify-between"><strong>{entry.lpn}</strong><Badge>{entry.status}</Badge></div><p className="text-xs text-slate-500">{entry.order} • {entry.trip}</p></button>)}</CardContent></Card>

              {active && <div className="space-y-5">
                <Card className="border-2 border-blue-200"><CardHeader><CardTitle className="flex gap-2"><Barcode className="text-blue-700" />Scan final packaging barcode</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-[1fr_auto]"><Input ref={scanRef} autoFocus value={scan} onChange={e => setScan(e.target.value)} onKeyDown={e => e.key === "Enter" && processScan()} className="h-14 text-lg" placeholder="Scan Pallet, Carton, Inner Pack, or Piece barcode" /><Button onClick={processScan} className="h-14 bg-blue-700">Add scan</Button></CardContent></Card>

                <Card><CardContent className="p-5"><div className="mb-2 flex justify-between"><strong>Scanning progress</strong><span>{Math.round(progress)}%</span></div><Progress value={progress} /><p className="mt-2 text-xs text-slate-500">{scannedUnits} / {requiredUnits} packaging units scanned</p></CardContent></Card>

                {active.itemGroups.map(group => <Card key={group.groupKey} className="border-0 shadow-sm"><CardHeader><CardTitle>{group.item}</CardTitle><p className="text-sm text-slate-600">{group.description}</p><p className="text-xs text-slate-400">Order: {group.order}</p></CardHeader><CardContent className="space-y-3">{group.rows.map(row => {
                  const scannedValue = num(counts[countKey(active.lpn, row.key)]);
                  const remaining = Math.max(row.requiredQuantity - scannedValue, 0);
                  const complete = scannedValue === row.requiredQuantity;
                  return <div key={row.key} className={`grid gap-3 rounded-2xl border p-4 lg:grid-cols-[1fr_1.2fr_.7fr_.7fr_.7fr] lg:items-center ${complete ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white"}`}><div><Badge className="bg-blue-700">{row.uomName}</Badge></div><div><p className="text-xs text-slate-500">Destination barcode</p><p className="font-mono font-bold">{row.barcode || "Missing"}</p></div><div><p className="text-xs text-slate-500">Expected</p><p className="text-xl font-black text-blue-800">{row.requiredQuantity}</p></div><div><p className="text-xs text-slate-500">Scanned</p><p className="text-xl font-black text-emerald-800">{scannedValue}</p></div><div><p className="text-xs text-slate-500">Remaining</p><p className="text-xl font-black text-amber-800">{remaining}</p></div>{row.errors.length > 0 && <div className="lg:col-span-5 rounded-xl bg-red-50 p-3 text-red-800">{row.errors.join(" • ")}</div>}</div>;
                })}{group.errors.length > 0 && <div className="rounded-xl bg-red-50 p-3 text-red-800">{group.errors.join(" • ")}</div>}</CardContent></Card>)}

                <Button onClick={verify} className="w-full bg-emerald-700 py-6"><ClipboardCheck className="mr-2" />Complete verification</Button>
              </div>}
            </div>
          </TabsContent>

          <TabsContent value="import" className="mt-5"><Card><CardContent className="p-8"><label className="flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-blue-300 bg-blue-50"><Upload className="mb-3 h-10 w-10 text-blue-700" /><strong>{fileName || "Choose Excel file"}</strong><p className="mt-2 text-sm text-slate-500">Requires LPN, Item, UOM, Qty and a barcode for each item UOM.</p><input type="file" accept=".xls,.xlsx" className="hidden" onChange={importExcel} /></label></CardContent></Card></TabsContent>

          <TabsContent value="history" className="mt-5"><Card><CardHeader><CardTitle className="flex gap-2"><History />Audit trail</CardTitle></CardHeader><CardContent className="space-y-2">{history.length ? history.map(entry => <div key={entry.id} className="grid gap-2 rounded-xl border p-3 md:grid-cols-5"><span>{entry.time}</span><strong>{entry.lpn}</strong><span>{entry.action}</span><Badge variant="outline">{entry.result}</Badge><span>{entry.value}</span></div>) : <p className="p-8 text-center text-slate-400">No transactions yet</p>}</CardContent></Card></TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
