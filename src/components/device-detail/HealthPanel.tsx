// // "use client";

// // import { useState, useRef } from "react";
// // import { useIsMobile } from "@/hooks/useIsMobile";

// // // ─── Constants ────────────────────────────────────────────────────────────────

// // const HOUR_MS        = 60 * 60 * 1000;
// // const DAY_MS         = 24 * HOUR_MS;
// // const STALE_WARN_MS  = 3  * DAY_MS;   // show "data may be outdated" warning
// // const STALE_BLOCK_MS = 7  * DAY_MS;   // suppress all alarms, show "no data" banner

// // // ─── Types ────────────────────────────────────────────────────────────────────

// // interface TelemetryParam {
// //   name: string;
// //   value: string;
// //   raw_value?: string;
// //   unit?: string;
// //   category?: string;
// //   io_id?: number;
// //   timestamp?: string;
// // }

// // interface GreenXHealthPanelProps {
// //   deviceId: string;
// //   deviceType: string;   // "FMC650" | "FMB150"
// //   deviceModel: string;  // "380KVA" | "625KVA" | "1500KVA" | "EOW" | "MINI"
// //   telemetry: TelemetryParam[];
// // }

// // interface Alarm {
// //   id: string;
// //   severity: "critical" | "warning";
// //   message: string;
// //   action: string;
// // }

// // interface FMC650Timers {
// //   cellShortSince:    number | null;
// //   bubblerShortSince: number | null;
// //   tankShortSince:    number | null;
// // }

// // // ─── Colors ───────────────────────────────────────────────────────────────────

// // const C = {
// //   white: "#ffffff", pageBg: "#f8fafc", surfaceBg: "#f1f5f9",
// //   border: "#e2e8f0", borderLight: "#f1f5f9",
// //   textPrimary: "#0f172a", textSecond: "#64748b", textTertiary: "#94a3b8",
// //   greenDot: "#16a34a", greenText: "#15803d", greenBg: "#f0fdf4", greenBorder: "#bbf7d0",
// //   redDot: "#dc2626", redText: "#b91c1c", redBg: "#fef2f2", redBorder: "#fecaca",
// //   redTitle: "#7f1d1d", redAction: "#991b1b",
// //   amberDot: "#d97706", amberText: "#b45309", amberBg: "#fffbeb", amberBorder: "#fde68a",
// //   amberTitle: "#78350f", amberAction: "#92400e",
// //   grayDot: "#94a3b8", grayText: "#64748b",
// //   blueBg: "#eff6ff", blueBorder: "#bfdbfe", blueText: "#1d4ed8",
// // };

// // // ─── Signal helpers ───────────────────────────────────────────────────────────

// // function getIO(telemetry: TelemetryParam[], ioId: number): number | null {
// //   const p = telemetry.find((t) => t.io_id === ioId);
// //   if (!p) return null;
// //   const v = parseFloat(p.value);
// //   return isNaN(v) ? null : v;
// // }

// // function getRawIO(telemetry: TelemetryParam[], ioId: number): number | null {
// //   const p = telemetry.find((t) => t.io_id === ioId);
// //   if (!p) return null;
// //   const raw = p.raw_value ?? p.value;
// //   const v = parseFloat(raw);
// //   return isNaN(v) ? null : v;
// // }

// // function calcCurrentFMC650(telemetry: TelemetryParam[]): number | null {
// //   const raw = getRawIO(telemetry, 9);
// //   if (raw === null) return null;
// //   return parseFloat(((raw * 0.001 / 47) * 1000).toFixed(1));
// // }

// // function calcCurrentFMB150(telemetry: TelemetryParam[]): number | null {
// //   const raw = getRawIO(telemetry, 6);
// //   if (raw === null) return null;
// //   return parseFloat((raw * 0.001 / 83).toFixed(2));
// // }

// // // Returns the most recent timestamp across all telemetry params
// // function getLatestTimestamp(telemetry: TelemetryParam[]): Date | null {
// //   const timestamps = telemetry
// //     .map((t) => t.timestamp)
// //     .filter(Boolean)
// //     .map((ts) => new Date(ts!).getTime())
// //     .filter((t) => !isNaN(t));
// //   if (timestamps.length === 0) return null;
// //   return new Date(Math.max(...timestamps));
// // }

// // function formatTimeAgo(date: Date): string {
// //   const diffMs   = Date.now() - date.getTime();
// //   const diffDays = Math.floor(diffMs / DAY_MS);
// //   const diffHrs  = Math.floor(diffMs / HOUR_MS);
// //   const diffMins = Math.floor(diffMs / 60000);
// //   if (diffDays  > 0) return `${diffDays}d ago`;
// //   if (diffHrs   > 0) return `${diffHrs}h ago`;
// //   if (diffMins  > 0) return `${diffMins}m ago`;
// //   return "just now";
// // }

// // // ─── Sustained timer helper ───────────────────────────────────────────────────

// // function sustained(sinceMs: number | null): boolean {
// //   if (sinceMs === null) return false;
// //   return Date.now() - sinceMs >= HOUR_MS;
// // }

// // // ─── FMC650 alarm logic ───────────────────────────────────────────────────────

// // function computeAlarmsFMC650(
// //   telemetry: TelemetryParam[],
// //   model: string,
// //   setCurrent: number | null,
// //   timers: FMC650Timers
// // ): Alarm[] {
// //   const alarms: Alarm[] = [];

// //   const din1  = getIO(telemetry, 1);
// //   const din2  = getIO(telemetry, 2);   // 0=short, 1=full
// //   const din4  = getIO(telemetry, 4);   // 0=short, 1=full
// //   const ain1A = calcCurrentFMC650(telemetry);
// //   const ain3  = getIO(telemetry, 11);
// //   const dout1 = getIO(telemetry, 179);

// //   const isRunning   = din1 === 1 && ain1A !== null && ain1A > 2;
// //   const isEOW       = model === "EOW";
// //   const label       = isEOW ? "engine" : "DG set";
// //   const hasMainTank = model === "380KVA" || model === "625KVA" || model === "EOW";

// //   // Always
// //   if (din1 === 0 && ain1A !== null && ain1A > 2)
// //     alarms.push({ id: "abnormal_current_off", severity: "critical",
// //       message: `Abnormal: current detected but ${label} is OFF`,
// //       action: "Contact Saarthi Support immediately" });

// //   if (din1 === 1) {
// //     if (dout1 === 1)
// //       alarms.push({ id: "remote_shutdown", severity: "warning",
// //         message: "System remotely shutdown — maintenance mode active",
// //         action: "Check with maintenance team before restarting" });

// //     // ain1 < 2 & ain3 < 20 → abnormal no current
// //     if (ain1A !== null && ain1A < 2 && ain3 !== null && ain3 < 20 && dout1 === 0)
// //       alarms.push({ id: "abnormal_no_current", severity: "critical",
// //         message: `Abnormal: ${label} is ON but no output current`,
// //         action: "Contact Saarthi Support immediately" });

// //     // ain1 < 2 & ain3 > 20 → stopped due to empty tank
// //     if (hasMainTank && ain1A !== null && ain1A < 2 && ain3 !== null && ain3 > 20 && dout1 === 0)
// //       alarms.push({ id: "system_off_water_tank", severity: "critical",
// //         message: "System stopped — main water tank is empty",
// //         action: "Fill the main water tank immediately" });

// //     // Catch-all low current
// //     if (ain1A !== null && ain1A < 2 && dout1 === 0
// //         && !(ain1A < 2 && ain3 !== null && ain3 < 20)
// //         && !(hasMainTank && ain1A < 2 && ain3 !== null && ain3 > 20))
// //       alarms.push({ id: "abnormal_low_current", severity: "critical",
// //         message: `Abnormal: ${label} is ON but output current very low (${ain1A} A)`,
// //         action: "Contact Saarthi Support immediately" });

// //     // Water alarms — 1hr sustained
// //     if (isRunning && din2 === 0 && sustained(timers.cellShortSince))
// //       alarms.push({ id: "electrolyser_water_short", severity: "critical",
// //         message: "Internal electrolyser water shortage (sustained 1+ hour)",
// //         action: "Contact Saarthi Support immediately" });

// //     if (isRunning && hasMainTank && din4 === 0 && sustained(timers.bubblerShortSince))
// //       alarms.push({ id: "bubbler_water_short", severity: "critical",
// //         message: "Internal bubbler water shortage (sustained 1+ hour)",
// //         action: "Contact Saarthi Support immediately" });

// //     if (isRunning && hasMainTank && ain3 !== null && ain3 > 20 && sustained(timers.tankShortSince))
// //       alarms.push({ id: "main_tank_short", severity: "warning",
// //         message: "Main water tank level is low (sustained 1+ hour)",
// //         action: "Fill the main water tank" });

// //     // Over/under current
// //     if (isRunning && setCurrent !== null && ain1A !== null) {
// //       const tol = setCurrent * 0.1;
// //       if (ain1A < setCurrent - tol)
// //         alarms.push({ id: "under_current", severity: "warning",
// //           message: `Running under current — ${ain1A} A (set: ${setCurrent} A)`,
// //           action: "Contact Saarthi Support (±10% tolerance)" });
// //       else if (ain1A > setCurrent + tol)
// //         alarms.push({ id: "over_current", severity: "warning",
// //           message: `Running over current — ${ain1A} A (set: ${setCurrent} A)`,
// //           action: "Contact Saarthi Support (±10% tolerance)" });
// //     }
// //   }

// //   return alarms;
// // }

// // // ─── FMB150 alarm logic ───────────────────────────────────────────────────────

// // function computeAlarmsFMB150(telemetry: TelemetryParam[]): Alarm[] {
// //   const alarms: Alarm[] = [];

// //   const din1    = getIO(telemetry, 1);
// //   const ain1A   = calcCurrentFMB150(telemetry);
// //   const ain2raw = getRawIO(telemetry, 6);
// //   const ain2V   = ain2raw !== null ? ain2raw * 0.001 : null;
// //   const dout1   = getIO(telemetry, 179);

// //   const isRunning  = din1 === 1 && ain1A !== null && ain1A > 2;
// //   const waterShort = ain2V !== null ? ain2V > 20 : null;

// //   if (din1 === 0 && ain1A !== null && ain1A > 2)
// //     alarms.push({ id: "abnormal_current_off", severity: "critical",
// //       message: "Abnormal: current detected but DG set is OFF",
// //       action: "Contact Saarthi Support immediately" });

// //   if (din1 === 1) {
// //     if (dout1 === 1)
// //       alarms.push({ id: "remote_shutdown", severity: "warning",
// //         message: "System remotely shutdown — maintenance mode active",
// //         action: "Check with maintenance team before restarting" });

// //     if (ain1A !== null && ain1A < 2 && dout1 === 0)
// //       alarms.push({ id: "abnormal_no_current", severity: "critical",
// //         message: "Abnormal: DG set is ON but no output current",
// //         action: "Contact Saarthi Support immediately" });

// //     if (isRunning && waterShort === true)
// //       alarms.push({ id: "internal_water_short", severity: "warning",
// //         message: "Internal water level shortage",
// //         action: "Fill the external aux tank" });

// //     if (isRunning && ain1A !== null) {
// //       if (ain1A < 9)
// //         alarms.push({ id: "under_current", severity: "warning",
// //           message: `Running under current — ${ain1A} A (healthy: 9–11 A)`,
// //           action: "Contact Saarthi Support" });
// //       else if (ain1A > 11)
// //         alarms.push({ id: "over_current", severity: "warning",
// //           message: `Running over current — ${ain1A} A (healthy: 9–11 A)`,
// //           action: "Contact Saarthi Support" });
// //     }
// //   }

// //   return alarms;
// // }

// // // ─── Sub-components ───────────────────────────────────────────────────────────

// // function SignalRow({ label, detail, status, ok, stale = false, isMobile = false }: {
// //   label: string; detail: string; status: string;
// //   ok: boolean | null; stale?: boolean; isMobile?: boolean;
// // }) {
// //   const dotColor   = stale ? C.grayDot : ok === null ? C.grayDot : ok ? C.greenDot : C.redDot;
// //   const valueColor = stale ? C.textTertiary : ok === null ? C.grayText : ok ? C.greenText : C.redText;
// //   return (
// //     <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 8 : 12, padding: isMobile ? "9px 0" : "11px 0", borderBottom: `1px solid ${C.border}` }}>
// //       <div style={{ width: 8, height: 8, borderRadius: "50%", background: dotColor, flexShrink: 0 }} />
// //       <div style={{ flex: 1, minWidth: 0 }}>
// //         <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 600, color: C.textPrimary, lineHeight: 1.3 }}>{label}</div>
// //         <div style={{ fontSize: isMobile ? 10 : 11, color: C.textTertiary, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const }}>{detail}</div>
// //       </div>
// //       <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
// //         {stale && !isMobile && (
// //           <span style={{ fontSize: 10, fontWeight: 600, padding: "1px 6px", borderRadius: 4, background: C.surfaceBg, border: `1px solid ${C.border}`, color: C.textTertiary }}>
// //             last known
// //           </span>
// //         )}
// //         <span style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700, color: valueColor, textAlign: "right" as const, whiteSpace: "nowrap" as const }}>{status}</span>
// //       </div>
// //     </div>
// //   );
// // }

// // function AlarmCard({ alarm, isMobile = false }: { alarm: Alarm; isMobile?: boolean }) {
// //   const crit = alarm.severity === "critical";
// //   return (
// //     <div style={{ background: crit ? C.redBg : C.amberBg, border: `1px solid ${crit ? C.redBorder : C.amberBorder}`, borderRadius: 10, padding: isMobile ? "10px 12px" : "12px 16px", marginBottom: 8 }}>
// //       <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
// //         <div style={{ width: 7, height: 7, borderRadius: "50%", background: crit ? C.redDot : C.amberDot, flexShrink: 0, marginTop: 4 }} />
// //         <div>
// //           <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700, color: crit ? C.redTitle : C.amberTitle, marginBottom: 3 }}>{alarm.message}</div>
// //           <div style={{ fontSize: isMobile ? 11 : 12, color: crit ? C.redAction : C.amberAction }}>{alarm.action}</div>
// //         </div>
// //       </div>
// //     </div>
// //   );
// // }

// // function SectionLabel({ text }: { text: string }) {
// //   return (
// //     <div style={{ fontSize: 11, fontWeight: 700, color: C.textTertiary, textTransform: "uppercase" as const, letterSpacing: "0.8px", marginBottom: 10 }}>
// //       {text}
// //     </div>
// //   );
// // }

// // // ─── No-data banner ───────────────────────────────────────────────────────────

// // function NoDataBanner({ lastSeen, isBlocked, isMobile }: {
// //   lastSeen: Date | null; isBlocked: boolean; isMobile: boolean;
// // }) {
// //   const bg     = isBlocked ? C.redBg     : C.amberBg;
// //   const border = isBlocked ? C.redBorder : C.amberBorder;
// //   const dot    = isBlocked ? C.redDot    : C.amberDot;
// //   const title  = isBlocked ? C.redTitle  : C.amberTitle;
// //   const action = isBlocked ? C.redAction : C.amberAction;

// //   const msg = isBlocked
// //     ? `No data received for 7+ days${lastSeen ? ` (last seen ${formatTimeAgo(lastSeen)})` : ""}`
// //     : `No data for 3+ days${lastSeen ? ` (last seen ${formatTimeAgo(lastSeen)})` : ""}`;

// //   const act = isBlocked
// //     ? "Check device connectivity and SIM card — device may be offline"
// //     : "Data may be outdated — alarms shown below are based on last known values";

// //   return (
// //     <div style={{ background: bg, border: `1px solid ${border}`, borderRadius: 10, padding: isMobile ? "10px 12px" : "12px 16px", marginBottom: 8 }}>
// //       <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
// //         <div style={{ width: 7, height: 7, borderRadius: "50%", background: dot, flexShrink: 0, marginTop: 4 }} />
// //         <div>
// //           <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700, color: title, marginBottom: 3 }}>{msg}</div>
// //           <div style={{ fontSize: isMobile ? 11 : 12, color: action }}>{act}</div>
// //         </div>
// //       </div>
// //     </div>
// //   );
// // }

// // // ─── Main component ───────────────────────────────────────────────────────────

// // export function GreenXHealthPanel({ deviceType, deviceModel, telemetry }: GreenXHealthPanelProps) {
// //   const isMobile = useIsMobile();
// //   const [setCurrent, setSetCurrent] = useState<number | null>(null);
// //   const [editing, setEditing]       = useState(false);
// //   const [inputVal, setInputVal]     = useState("");
// //   const [expanded, setExpanded]     = useState(true);

// //   const cellShortSinceRef    = useRef<number | null>(null);
// //   const bubblerShortSinceRef = useRef<number | null>(null);
// //   const tankShortSinceRef    = useRef<number | null>(null);

// //   const isFMC650 = deviceType === "FMC650";
// //   const isFMB150 = deviceType === "FMB150";
// //   const isMini   = deviceModel === "MINI";
// //   const isEOW    = deviceModel === "EOW";

// //   const validFMC650Models = ["380KVA", "625KVA", "1500KVA", "EOW"];
// //   const validFMB150Models = ["MINI", "EOW"];
// //   if (isFMC650 && !validFMC650Models.includes(deviceModel)) return null;
// //   if (isFMB150 && !validFMB150Models.includes(deviceModel)) return null;
// //   if (!isFMC650 && !isFMB150) return null;

// //   // ── Data freshness ────────────────────────────────────────────────────────
// //   const lastSeen      = getLatestTimestamp(telemetry);
// //   const dataAgeMs     = lastSeen ? Date.now() - lastSeen.getTime() : Infinity;
// //   const isDataBlocked = dataAgeMs >= STALE_BLOCK_MS;   // 7d — suppress alarms
// //   const isDataWarn    = dataAgeMs >= STALE_WARN_MS;     // 3d — show warning banner

// //   // ── Derived signals ───────────────────────────────────────────────────────
// //   const din1  = getIO(telemetry, 1);
// //   const din2  = getIO(telemetry, 2);
// //   const din4  = getIO(telemetry, 4);
// //   const ain3  = getIO(telemetry, 11);
// //   const dout1 = getIO(telemetry, 179);

// //   const ain1A     = isFMC650 ? calcCurrentFMC650(telemetry) : calcCurrentFMB150(telemetry);
// //   const isRunning = din1 === 1 && ain1A !== null && ain1A > 2;

// //   const hasMainTankDevice = deviceModel === "380KVA" || deviceModel === "625KVA" || isEOW;

// //   // ── Update sustained timers (only when data is fresh enough) ──────────────
// //   if (isFMC650 && !isDataBlocked) {
// //     const now = Date.now();

// //     const cellIsShort    = isRunning && din2 === 0;
// //     const bubblerIsShort = isRunning && hasMainTankDevice && din4 === 0;
// //     const tankIsShort    = isRunning && hasMainTankDevice && ain3 !== null && ain3 > 20;

// //     if (cellIsShort && cellShortSinceRef.current === null)
// //       cellShortSinceRef.current = now;
// //     else if (!cellIsShort)
// //       cellShortSinceRef.current = null;

// //     if (bubblerIsShort && bubblerShortSinceRef.current === null)
// //       bubblerShortSinceRef.current = now;
// //     else if (!bubblerIsShort)
// //       bubblerShortSinceRef.current = null;

// //     if (tankIsShort && tankShortSinceRef.current === null)
// //       tankShortSinceRef.current = now;
// //     else if (!tankIsShort)
// //       tankShortSinceRef.current = null;
// //   }

// //   // ── Alarms — suppressed entirely if data is 7+ days old ──────────────────
// //   const alarms = isDataBlocked ? [] : (
// //     isFMC650
// //       ? computeAlarmsFMC650(telemetry, deviceModel, setCurrent, {
// //           cellShortSince:    cellShortSinceRef.current,
// //           bubblerShortSince: bubblerShortSinceRef.current,
// //           tankShortSince:    tankShortSinceRef.current,
// //         })
// //       : computeAlarmsFMB150(telemetry)
// //   );

// //   const hasAlarms   = alarms.length > 0 || isDataBlocked;
// //   const hasCritical = alarms.some((a) => a.severity === "critical") || isDataBlocked;

// //   // ── Header badge ──────────────────────────────────────────────────────────
// //   const dotColor = isDataBlocked ? C.grayDot
// //     : hasCritical ? C.redDot
// //     : hasAlarms   ? C.amberDot
// //     : isDataWarn  ? C.amberDot
// //     : telemetry.length === 0 ? C.grayDot
// //     : C.greenDot;

// //   const badgeBg = isDataBlocked ? C.surfaceBg
// //     : hasCritical ? C.redBg
// //     : hasAlarms || isDataWarn ? C.amberBg
// //     : C.greenBg;

// //   const badgeBorder = isDataBlocked ? C.border
// //     : hasCritical ? C.redBorder
// //     : hasAlarms || isDataWarn ? C.amberBorder
// //     : C.greenBorder;

// //   const badgeTextColor = isDataBlocked ? C.grayText
// //     : hasCritical ? C.redText
// //     : hasAlarms || isDataWarn ? C.amberText
// //     : C.greenText;

// //   const badgeLabel = isDataBlocked
// //     ? "No data (7d+)"
// //     : isDataWarn
// //     ? `Data stale (3d+)${alarms.length > 0 ? ` · ${alarms.length} alert${alarms.length !== 1 ? "s" : ""}` : ""}`
// //     : hasCritical
// //     ? `${alarms.length} alert${alarms.length !== 1 ? "s" : ""}`
// //     : alarms.length > 0
// //     ? `${alarms.length} warning${alarms.length !== 1 ? "s" : ""}`
// //     : "Healthy";

// //   const productName = isEOW ? "GreenDrive Neo" : isMini ? "GreenDrive Mini" : "GreenX";
// //   const unitLabel   = isEOW ? "Engine" : "DG set";
// //   const modelBadge  = isEOW ? "Engine on Wheels" : isMini ? "Mini (FMB150)" : deviceModel;

// //   const subline = isDataBlocked
// //     ? `Last seen: ${lastSeen ? formatTimeAgo(lastSeen) : "never"}`
// //     : isRunning
// //     ? `Running · ${ain1A !== null ? ain1A + " A output" : "—"}`
// //     : din1 === 1 ? `${unitLabel} ON · no output`
// //     : `${unitLabel} OFF`;

// //   // ── FMC650 signal display ─────────────────────────────────────────────────
// //   const cellWaterOk   = din2 !== null ? din2 === 1 : null;
// //   const cellLabel     = din2 === null ? "Unknown" : din2 === 1 ? "OK — full" : "Short";
// //   const bubblerOk     = din4 !== null ? din4 === 1 : null;
// //   const bubblerLabel  = din4 === null ? "Unknown" : din4 === 1 ? "OK — full" : "Short";
// //   const mainTankOk    = ain3 !== null ? ain3 < 20 : null;
// //   const mainTankLabel = ain3 === null ? "Unknown" : ain3 < 20 ? "OK — full" : "Low — shortage";
// //   const remoteOk      = dout1 !== null ? dout1 === 0 : null;
// //   const remoteLabel   = dout1 === null ? "Unknown" : dout1 === 0 ? "Working" : "Remotely shutdown";

// //   // ── FMB150 water display ──────────────────────────────────────────────────
// //   const ain2raw        = isFMB150 ? getRawIO(telemetry, 6) : null;
// //   const ain2V          = ain2raw !== null ? ain2raw * 0.001 : null;
// //   const miniWaterOk    = ain2V !== null ? ain2V <= 20 : null;
// //   const miniWaterLabel = ain2V === null ? "Unknown" : ain2V <= 20 ? "OK — full" : "Low — shortage";

// //   // ── Setpoint ──────────────────────────────────────────────────────────────
// //   const deviation       = setCurrent !== null && ain1A !== null ? Math.abs(ain1A - setCurrent) : null;
// //   const withinTolerance = deviation !== null && setCurrent !== null ? deviation <= setCurrent * 0.1 : null;
// //   const miniHealthy     = isMini && ain1A !== null && ain1A > 2 ? ain1A >= 9 && ain1A <= 11 : null;

// //   const stale = din1 !== 1;

// //   return (
// //     <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>

// //       {/* ── Header ── */}
// //       <div
// //         onClick={() => setExpanded((p) => !p)}
// //         style={{ padding: isMobile ? "12px 14px" : "14px 20px", borderBottom: expanded ? `1px solid ${C.border}` : "none", cursor: "pointer", userSelect: "none", background: C.white }}
// //       >
// //         <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" as const }}>
// //           <div style={{ width: 10, height: 10, borderRadius: "50%", background: dotColor, flexShrink: 0 }} />
// //           <span style={{ fontSize: isMobile ? 13 : 14, fontWeight: 700, color: C.textPrimary }}>
// //             {productName} system health
// //           </span>
// //           <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 20, background: badgeBg, border: `1px solid ${badgeBorder}`, color: badgeTextColor }}>
// //             {badgeLabel}
// //           </span>
// //           {!isMobile && (
// //             <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 20, background: C.surfaceBg, border: `1px solid ${C.border}`, color: C.textSecond }}>
// //               {modelBadge}
// //             </span>
// //           )}
// //           {isMini && !isMobile && (
// //             <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 20, background: "#fef3c7", color: "#92400e", border: "1px solid #fde68a", textTransform: "uppercase" as const, letterSpacing: 0.5 }}>
// //               Beta
// //             </span>
// //           )}
// //           <span style={{ marginLeft: "auto", fontSize: 13, color: C.textTertiary, flexShrink: 0 }}>{expanded ? "▾" : "▸"}</span>
// //         </div>
// //         <div style={{ marginTop: 4, marginLeft: 18, fontSize: isMobile ? 11 : 12, color: isDataBlocked ? C.grayText : C.textSecond, fontWeight: 500 }}>
// //           {subline}
// //         </div>
// //       </div>

// //       {expanded && (
// //         <>
// //           {/* ── No-data / stale-data banners ── */}
// //           {(isDataBlocked || isDataWarn) && (
// //             <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", borderBottom: `1px solid ${C.border}`, background: C.white }}>
// //               <NoDataBanner lastSeen={lastSeen} isBlocked={isDataBlocked} isMobile={isMobile} />
// //             </div>
// //           )}

// //           {/* ── Active alerts (only when data fresh enough) ── */}
// //           {!isDataBlocked && alarms.length > 0 && (
// //             <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", borderBottom: `1px solid ${C.border}`, background: C.white }}>
// //               <SectionLabel text="Active alerts" />
// //               {alarms.map((a) => <AlarmCard key={a.id} alarm={a} isMobile={isMobile} />)}
// //             </div>
// //           )}

// //           {/* ── System signals ── */}
// //           <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", borderBottom: `1px solid ${C.border}`, background: C.white }}>
// //             <SectionLabel text={isDataBlocked ? "Last known signals" : "System signals"} />

// //             <SignalRow label={isEOW ? "Engine status" : "DG set (genset)"} detail="Din.1 — run status"
// //               status={din1 === null ? "Unknown" : din1 === 1 ? "ON" : "OFF"}
// //               ok={din1 === null ? null : din1 === 1} isMobile={isMobile} stale={isDataBlocked} />
// //             <SignalRow label="System running" detail="Din.1 = ON & Ain.1 > 2 A"
// //               status={isRunning ? "Running" : din1 === 1 ? `${unitLabel} ON — no output` : "Stopped"}
// //               ok={isRunning ? true : din1 === null ? null : false}
// //               stale={stale || isDataBlocked} isMobile={isMobile} />
// //             <SignalRow label="Output current" detail={isFMC650 ? "Ain.1 → (V / 47) × 1000" : "Ain.1 → V / 83"}
// //               status={ain1A !== null ? `${ain1A} A` : "—"}
// //               ok={isMini ? (ain1A !== null && ain1A > 2 ? miniHealthy : null) : ain1A !== null ? ain1A > 2 : null}
// //               stale={stale || isDataBlocked} isMobile={isMobile} />
// //             {isMini && ain1A !== null && ain1A > 2 && (
// //               <SignalRow label="Current health range" detail="Healthy: 9–11 A"
// //                 status={miniHealthy ? "Within 9–11 A" : `Out of range (${ain1A} A)`}
// //                 ok={miniHealthy} stale={stale || isDataBlocked} isMobile={isMobile} />
// //             )}
// //             <SignalRow label="Remote shutdown" detail="Dout.1 — remote control status"
// //               status={remoteLabel} ok={remoteOk}
// //               stale={stale || isDataBlocked} isMobile={isMobile} />
// //             {isFMC650 && (
// //               <SignalRow label="Cell body water" detail="Din.2 — electrolyser cell (1=OK, 0=short)"
// //                 status={cellLabel} ok={cellWaterOk}
// //                 stale={stale || isDataBlocked} isMobile={isMobile} />
// //             )}
// //             {isMini && (
// //               <SignalRow label="Internal water level" detail="Ain.2 — cell body water (<20 V = full)"
// //                 status={miniWaterLabel} ok={miniWaterOk}
// //                 stale={stale || isDataBlocked} isMobile={isMobile} />
// //             )}
// //             {isFMC650 && hasMainTankDevice && (
// //               <>
// //                 <SignalRow label="Main water tank" detail="Ain.3 — main tank level (<20 = full)"
// //                   status={mainTankLabel} ok={mainTankOk}
// //                   stale={stale || isDataBlocked} isMobile={isMobile} />
// //                 <SignalRow label="Bubbler water" detail="Din.4 — bubbler level (1=OK, 0=short)"
// //                   status={bubblerLabel} ok={bubblerOk}
// //                   stale={stale || isDataBlocked} isMobile={isMobile} />
// //               </>
// //             )}
// //           </div>

// //           {/* ── Setpoint / healthy range ── */}
// //           <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", background: C.pageBg }}>
// //             {isFMC650 ? (
// //               <>
// //                 <SectionLabel text="Current setpoint" />
// //                 {editing ? (
// //                   <div style={{ display: "flex", flexDirection: isMobile ? "column" as const : "row" as const, alignItems: isMobile ? "stretch" : "center", gap: 8 }}>
// //                     <input type="number" value={inputVal} onChange={(e) => setInputVal(e.target.value)}
// //                       placeholder="Enter set current (A)" autoFocus
// //                       style={{ flex: 1, padding: "8px 12px", border: `1px solid ${C.border}`, borderRadius: 8, fontSize: isMobile ? 14 : 13, color: C.textPrimary, background: C.white, outline: "none", fontFamily: "inherit", boxSizing: "border-box" as const }} />
// //                     <div style={{ display: "flex", gap: 8 }}>
// //                       <button onClick={() => { const v = parseFloat(inputVal); if (!isNaN(v) && v > 0) setSetCurrent(v); setEditing(false); setInputVal(""); }}
// //                         style={{ flex: isMobile ? 1 : undefined, padding: "8px 16px", background: "#16a34a", border: "none", borderRadius: 8, color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
// //                         Save</button>
// //                       <button onClick={() => { setEditing(false); setInputVal(""); }}
// //                         style={{ flex: isMobile ? 1 : undefined, padding: "8px 14px", background: C.white, border: `1px solid ${C.border}`, borderRadius: 8, color: C.textSecond, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
// //                         Cancel</button>
// //                     </div>
// //                   </div>
// //                 ) : (
// //                   <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" as const }}>
// //                     <span style={{ fontSize: isMobile ? 18 : 22, fontWeight: 700, color: C.textPrimary }}>
// //                       {setCurrent !== null ? `${setCurrent} A` : "Not configured"}
// //                     </span>
// //                     {withinTolerance !== null && deviation !== null && (
// //                       <span style={{ fontSize: 12, fontWeight: 600, padding: "3px 10px", borderRadius: 20, background: withinTolerance ? C.greenBg : C.amberBg, border: `1px solid ${withinTolerance ? C.greenBorder : C.amberBorder}`, color: withinTolerance ? C.greenText : C.amberText }}>
// //                         {withinTolerance ? "Within ±10%" : `${deviation.toFixed(0)} A ${ain1A! < setCurrent! ? "under" : "over"}`}
// //                       </span>
// //                     )}
// //                     <button onClick={() => setEditing(true)}
// //                       style={{ marginLeft: isMobile ? 0 : "auto", padding: "7px 14px", background: C.white, border: `1px solid ${C.border}`, borderRadius: 8, color: C.textSecond, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
// //                       {setCurrent !== null ? "Edit" : "Configure"}
// //                     </button>
// //                   </div>
// //                 )}
// //               </>
// //             ) : (
// //               <>
// //                 <SectionLabel text="Healthy current range" />
// //                 <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" as const }}>
// //                   <span style={{ fontSize: isMobile ? 18 : 22, fontWeight: 700, color: C.textPrimary }}>9 – 11 A</span>
// //                   {ain1A !== null && ain1A > 2 && (
// //                     <span style={{ fontSize: 12, fontWeight: 600, padding: "3px 10px", borderRadius: 20, background: miniHealthy ? C.greenBg : C.amberBg, border: `1px solid ${miniHealthy ? C.greenBorder : C.amberBorder}`, color: miniHealthy ? C.greenText : C.amberText }}>
// //                       {miniHealthy ? `✓ ${ain1A} A — within range` : `${ain1A} A — out of range`}
// //                     </span>
// //                   )}
// //                   <span style={{ marginLeft: isMobile ? 0 : "auto", fontSize: 11, color: C.textTertiary }}>Fixed per device spec</span>
// //                 </div>
// //               </>
// //             )}
// //           </div>
// //         </>
// //       )}
// //     </div>
// //   );
// // }
// "use client";

// import { useState, useRef } from "react";
// import { useIsMobile } from "@/hooks/useIsMobile";

// // ─── Constants ────────────────────────────────────────────────────────────────

// const HOUR_MS        = 60 * 60 * 1000;
// const DAY_MS         = 24 * HOUR_MS;
// const STALE_WARN_MS  = 3  * DAY_MS;   // show "data may be outdated" warning
// const STALE_BLOCK_MS = 7  * DAY_MS;   // suppress all alarms, show "no data" banner

// // ─── Types ────────────────────────────────────────────────────────────────────

// interface TelemetryParam {
//   name: string;
//   value: string;
//   raw_value?: string;
//   unit?: string;
//   category?: string;
//   io_id?: number;
//   timestamp?: string;
// }

// interface GreenXHealthPanelProps {
//   deviceId: string;
//   deviceType: string;   // "FMC650" | "FMB150"
//   deviceModel: string;  // "380KVA" | "625KVA" | "1500KVA" | "EOW" | "MINI"
//   telemetry: TelemetryParam[];
// }

// interface Alarm {
//   id: string;
//   severity: "critical" | "warning";
//   message: string;
//   action: string;
// }

// interface FMC650Timers {
//   cellShortSince:    number | null;
//   bubblerShortSince: number | null;
//   tankShortSince:    number | null;
// }

// // ─── Colors ───────────────────────────────────────────────────────────────────

// const C = {
//   white: "#ffffff", pageBg: "#f8fafc", surfaceBg: "#f1f5f9",
//   border: "#e2e8f0", borderLight: "#f1f5f9",
//   textPrimary: "#0f172a", textSecond: "#64748b", textTertiary: "#94a3b8",
//   greenDot: "#16a34a", greenText: "#15803d", greenBg: "#f0fdf4", greenBorder: "#bbf7d0",
//   redDot: "#dc2626", redText: "#b91c1c", redBg: "#fef2f2", redBorder: "#fecaca",
//   redTitle: "#7f1d1d", redAction: "#991b1b",
//   amberDot: "#d97706", amberText: "#b45309", amberBg: "#fffbeb", amberBorder: "#fde68a",
//   amberTitle: "#78350f", amberAction: "#92400e",
//   grayDot: "#94a3b8", grayText: "#64748b",
//   blueBg: "#eff6ff", blueBorder: "#bfdbfe", blueText: "#1d4ed8",
// };

// // ─── Signal helpers ───────────────────────────────────────────────────────────

// function getIO(telemetry: TelemetryParam[], ioId: number): number | null {
//   const p = telemetry.find((t) => t.io_id === ioId);
//   if (!p) return null;
//   const v = parseFloat(p.value);
//   return isNaN(v) ? null : v;
// }

// function getRawIO(telemetry: TelemetryParam[], ioId: number): number | null {
//   const p = telemetry.find((t) => t.io_id === ioId);
//   if (!p) return null;
//   const raw = p.raw_value ?? p.value;
//   const v = parseFloat(raw);
//   return isNaN(v) ? null : v;
// }

// function calcCurrentFMC650(telemetry: TelemetryParam[]): number | null {
//   const raw = getRawIO(telemetry, 9);
//   if (raw === null) return null;
//   return parseFloat(((raw * 0.001 / 47) * 1000).toFixed(1));
// }

// function calcCurrentFMB150(telemetry: TelemetryParam[]): number | null {
//   const raw = getRawIO(telemetry, 9);          // Ain.1, was incorrectly 6
//   if (raw === null) return null;
//   return parseFloat(((raw * 0.001 / 83) * 1000).toFixed(2));
// }

// // Returns the most recent timestamp across all telemetry params
// function getLatestTimestamp(telemetry: TelemetryParam[]): Date | null {
//   const timestamps = telemetry
//     .map((t) => t.timestamp)
//     .filter(Boolean)
//     .map((ts) => new Date(ts!).getTime())
//     .filter((t) => !isNaN(t));
//   if (timestamps.length === 0) return null;
//   return new Date(Math.max(...timestamps));
// }

// function formatTimeAgo(date: Date): string {
//   const diffMs   = Date.now() - date.getTime();
//   const diffDays = Math.floor(diffMs / DAY_MS);
//   const diffHrs  = Math.floor(diffMs / HOUR_MS);
//   const diffMins = Math.floor(diffMs / 60000);
//   if (diffDays  > 0) return `${diffDays}d ago`;
//   if (diffHrs   > 0) return `${diffHrs}h ago`;
//   if (diffMins  > 0) return `${diffMins}m ago`;
//   return "just now";
// }

// // ─── Sustained timer helper ───────────────────────────────────────────────────

// function sustained(sinceMs: number | null): boolean {
//   if (sinceMs === null) return false;
//   return Date.now() - sinceMs >= HOUR_MS;
// }

// // ─── FMC650 alarm logic ───────────────────────────────────────────────────────

// function computeAlarmsFMC650(
//   telemetry: TelemetryParam[],
//   model: string,
//   setCurrent: number | null,
//   timers: FMC650Timers
// ): Alarm[] {
//   const alarms: Alarm[] = [];

//   const din1  = getIO(telemetry, 1);
//   const din2  = getIO(telemetry, 2);   // 0=short, 1=full
//   const din4  = getIO(telemetry, 4);   // 0=short, 1=full
//   const ain1A = calcCurrentFMC650(telemetry);
//   const ain3  = getIO(telemetry, 11);
//   const dout1 = getIO(telemetry, 179);

//   const isRunning   = din1 === 1 && ain1A !== null && ain1A > 2;
//   const isEOW       = model === "EOW";
//   const label       = isEOW ? "engine" : "DG set";
//   const hasMainTank = model === "380KVA" || model === "625KVA" || model === "EOW";

//   // Always
//   if (din1 === 0 && ain1A !== null && ain1A > 2)
//     alarms.push({ id: "abnormal_current_off", severity: "critical",
//       message: `Abnormal: current detected but ${label} is OFF`,
//       action: "Contact Saarthi Support immediately" });

//   if (din1 === 1) {
//     if (dout1 === 1)
//       alarms.push({ id: "remote_shutdown", severity: "warning",
//         message: "System remotely shutdown — maintenance mode active",
//         action: "Check with maintenance team before restarting" });

//     // ain1 < 2 & ain3 < 20 → abnormal no current
//     if (ain1A !== null && ain1A < 2 && ain3 !== null && ain3 < 20 && dout1 === 0)
//       alarms.push({ id: "abnormal_no_current", severity: "critical",
//         message: `Abnormal: ${label} is ON but no output current`,
//         action: "Contact Saarthi Support immediately" });

//     // ain1 < 2 & ain3 > 20 → stopped due to empty tank
//     if (hasMainTank && ain1A !== null && ain1A < 2 && ain3 !== null && ain3 > 20 && dout1 === 0)
//       alarms.push({ id: "system_off_water_tank", severity: "critical",
//         message: "System stopped — main water tank is empty",
//         action: "Fill the main water tank immediately" });

//     // Catch-all low current
//     if (ain1A !== null && ain1A < 2 && dout1 === 0
//         && !(ain1A < 2 && ain3 !== null && ain3 < 20)
//         && !(hasMainTank && ain1A < 2 && ain3 !== null && ain3 > 20))
//       alarms.push({ id: "abnormal_low_current", severity: "critical",
//         message: `Abnormal: ${label} is ON but output current very low (${ain1A} A)`,
//         action: "Contact Saarthi Support immediately" });

//     // Water alarms — 1hr sustained
//     if (isRunning && din2 === 0 && sustained(timers.cellShortSince))
//       alarms.push({ id: "electrolyser_water_short", severity: "critical",
//         message: "Internal electrolyser water shortage (sustained 1+ hour)",
//         action: "Contact Saarthi Support immediately" });

//     if (isRunning && hasMainTank && din4 === 0 && sustained(timers.bubblerShortSince))
//       alarms.push({ id: "bubbler_water_short", severity: "critical",
//         message: "Internal bubbler water shortage (sustained 1+ hour)",
//         action: "Contact Saarthi Support immediately" });

//     if (isRunning && hasMainTank && ain3 !== null && ain3 > 20 && sustained(timers.tankShortSince))
//       alarms.push({ id: "main_tank_short", severity: "warning",
//         message: "Main water tank level is low (sustained 1+ hour)",
//         action: "Fill the main water tank" });

//     // Over/under current
//     if (isRunning && setCurrent !== null && ain1A !== null) {
//       const tol = setCurrent * 0.1;
//       if (ain1A < setCurrent - tol)
//         alarms.push({ id: "under_current", severity: "warning",
//           message: `Running under current — ${ain1A} A (set: ${setCurrent} A)`,
//           action: "Contact Saarthi Support (±10% tolerance)" });
//       else if (ain1A > setCurrent + tol)
//         alarms.push({ id: "over_current", severity: "warning",
//           message: `Running over current — ${ain1A} A (set: ${setCurrent} A)`,
//           action: "Contact Saarthi Support (±10% tolerance)" });
//     }
//   }

//   return alarms;
// }

// // ─── FMB150 alarm logic ───────────────────────────────────────────────────────

// function computeAlarmsFMB150(telemetry: TelemetryParam[]): Alarm[] {
//   const alarms: Alarm[] = [];

//   const din1    = getIO(telemetry, 1);
//   const ain1A   = calcCurrentFMB150(telemetry);
//   const ain2raw = getRawIO(telemetry, 6);
//   const ain2V   = ain2raw !== null ? ain2raw * 0.001 : null;
//   const dout1   = getIO(telemetry, 179);

//   const isRunning  = din1 === 1 && ain1A !== null && ain1A > 2;
//   const waterShort = ain2V !== null ? ain2V > 20 : null;

//   if (din1 === 0 && ain1A !== null && ain1A > 2)
//     alarms.push({ id: "abnormal_current_off", severity: "critical",
//       message: "Abnormal: current detected but DG set is OFF",
//       action: "Contact Saarthi Support immediately" });

//   if (din1 === 1) {
//     if (dout1 === 1)
//       alarms.push({ id: "remote_shutdown", severity: "warning",
//         message: "System remotely shutdown — maintenance mode active",
//         action: "Check with maintenance team before restarting" });

//     if (ain1A !== null && ain1A < 2 && dout1 === 0)
//       alarms.push({ id: "abnormal_no_current", severity: "critical",
//         message: "Abnormal: DG set is ON but no output current",
//         action: "Contact Saarthi Support immediately" });

//     if (isRunning && waterShort === true)
//       alarms.push({ id: "internal_water_short", severity: "warning",
//         message: "Internal water level shortage",
//         action: "Fill the external aux tank" });

//     // if (isRunning && ain1A !== null) {
//     //   if (ain1A < 9)
//     //     alarms.push({ id: "under_current", severity: "warning",
//     //       message: `Running under current — ${ain1A} A (healthy: 9–11 A)`,
//     //       action: "Contact Saarthi Support" });
//     //   else if (ain1A > 11)
//     //     alarms.push({ id: "over_current", severity: "warning",
//     //       message: `Running over current — ${ain1A} A (healthy: 9–11 A)`,
//     //       action: "Contact Saarthi Support" });
//     // }
//   }

//   return alarms;
// }

// // ─── Sub-components ───────────────────────────────────────────────────────────

// function SignalRow({ label, detail, status, ok, stale = false, isMobile = false }: {
//   label: string; detail: string; status: string;
//   ok: boolean | null; stale?: boolean; isMobile?: boolean;
// }) {
//   const dotColor   = stale ? C.grayDot : ok === null ? C.grayDot : ok ? C.greenDot : C.redDot;
//   const valueColor = stale ? C.textTertiary : ok === null ? C.grayText : ok ? C.greenText : C.redText;
//   return (
//     <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 8 : 12, padding: isMobile ? "9px 0" : "11px 0", borderBottom: `1px solid ${C.border}` }}>
//       <div style={{ width: 8, height: 8, borderRadius: "50%", background: dotColor, flexShrink: 0 }} />
//       <div style={{ flex: 1, minWidth: 0 }}>
//         <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 600, color: C.textPrimary, lineHeight: 1.3 }}>{label}</div>
//         <div style={{ fontSize: isMobile ? 10 : 11, color: C.textTertiary, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const }}>{detail}</div>
//       </div>
//       <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
//         {stale && !isMobile && (
//           <span style={{ fontSize: 10, fontWeight: 600, padding: "1px 6px", borderRadius: 4, background: C.surfaceBg, border: `1px solid ${C.border}`, color: C.textTertiary }}>
//             last known
//           </span>
//         )}
//         <span style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700, color: valueColor, textAlign: "right" as const, whiteSpace: "nowrap" as const }}>{status}</span>
//       </div>
//     </div>
//   );
// }

// function AlarmCard({ alarm, isMobile = false }: { alarm: Alarm; isMobile?: boolean }) {
//   const crit = alarm.severity === "critical";
//   return (
//     <div style={{ background: crit ? C.redBg : C.amberBg, border: `1px solid ${crit ? C.redBorder : C.amberBorder}`, borderRadius: 10, padding: isMobile ? "10px 12px" : "12px 16px", marginBottom: 8 }}>
//       <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
//         <div style={{ width: 7, height: 7, borderRadius: "50%", background: crit ? C.redDot : C.amberDot, flexShrink: 0, marginTop: 4 }} />
//         <div>
//           <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700, color: crit ? C.redTitle : C.amberTitle, marginBottom: 3 }}>{alarm.message}</div>
//           <div style={{ fontSize: isMobile ? 11 : 12, color: crit ? C.redAction : C.amberAction }}>{alarm.action}</div>
//         </div>
//       </div>
//     </div>
//   );
// }

// function SectionLabel({ text }: { text: string }) {
//   return (
//     <div style={{ fontSize: 11, fontWeight: 700, color: C.textTertiary, textTransform: "uppercase" as const, letterSpacing: "0.8px", marginBottom: 10 }}>
//       {text}
//     </div>
//   );
// }

// // ─── No-data banner ───────────────────────────────────────────────────────────

// function NoDataBanner({ lastSeen, isBlocked, isMobile }: {
//   lastSeen: Date | null; isBlocked: boolean; isMobile: boolean;
// }) {
//   const bg     = isBlocked ? C.redBg     : C.amberBg;
//   const border = isBlocked ? C.redBorder : C.amberBorder;
//   const dot    = isBlocked ? C.redDot    : C.amberDot;
//   const title  = isBlocked ? C.redTitle  : C.amberTitle;
//   const action = isBlocked ? C.redAction : C.amberAction;

//   const msg = isBlocked
//     ? `No data received for 7+ days${lastSeen ? ` (last seen ${formatTimeAgo(lastSeen)})` : ""}`
//     : `No data for 3+ days${lastSeen ? ` (last seen ${formatTimeAgo(lastSeen)})` : ""}`;

//   const act = isBlocked
//     ? "Check device connectivity and SIM card — device may be offline"
//     : "Data may be outdated — alarms shown below are based on last known values";

//   return (
//     <div style={{ background: bg, border: `1px solid ${border}`, borderRadius: 10, padding: isMobile ? "10px 12px" : "12px 16px", marginBottom: 8 }}>
//       <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
//         <div style={{ width: 7, height: 7, borderRadius: "50%", background: dot, flexShrink: 0, marginTop: 4 }} />
//         <div>
//           <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700, color: title, marginBottom: 3 }}>{msg}</div>
//           <div style={{ fontSize: isMobile ? 11 : 12, color: action }}>{act}</div>
//         </div>
//       </div>
//     </div>
//   );
// }

// // ─── Main component ───────────────────────────────────────────────────────────

// export function GreenXHealthPanel({ deviceType, deviceModel, telemetry }: GreenXHealthPanelProps) {
//   const isMobile = useIsMobile();
//   const [setCurrent, setSetCurrent] = useState<number | null>(null);
//   const [editing, setEditing]       = useState(false);
//   const [inputVal, setInputVal]     = useState("");
//   const [expanded, setExpanded]     = useState(true);

//   const cellShortSinceRef    = useRef<number | null>(null);
//   const bubblerShortSinceRef = useRef<number | null>(null);
//   const tankShortSinceRef    = useRef<number | null>(null);

//   const isFMC650 = deviceType === "FMC650";
//   const isFMB150 = deviceType === "FMB150";
//   const isMini   = deviceModel === "MINI";   // BRANDING ONLY (product name / model badge / beta tag)
//   const isEOW    = deviceModel === "EOW";

//   // LOGIC-ONLY flag. FMB150 hardware (other than EOW) always uses the MINI signal
//   // set — V/83 current and a single Ain.2 internal water level — regardless of how
//   // the device is named. This covers KVA-named gensets wired to an FMB150 (e.g.
//   // "GreenX 625KVA" on FMB150 IMEI 353201355105328): they get MINI health logic
//   // while keeping their real 625KVA branding in the header. Kept SEPARATE from
//   // `isMini` so the display never flips to "GreenDrive Mini".
//   const useMiniLogic = isFMB150 && deviceModel !== "EOW";

//   // Allow FMB150 to carry a KVA model name (it just maps to MINI logic above).
//   const validFMC650Models = ["380KVA", "625KVA", "1500KVA", "EOW"];
//   const validFMB150Models = ["MINI", "EOW", "380KVA", "625KVA", "1500KVA"];
//   if (isFMC650 && !validFMC650Models.includes(deviceModel)) return null;
//   if (isFMB150 && !validFMB150Models.includes(deviceModel)) return null;
//   if (!isFMC650 && !isFMB150) return null;

//   // ── Data freshness ────────────────────────────────────────────────────────
//   const lastSeen      = getLatestTimestamp(telemetry);
//   const dataAgeMs     = lastSeen ? Date.now() - lastSeen.getTime() : Infinity;
//   const isDataBlocked = dataAgeMs >= STALE_BLOCK_MS;   // 7d — suppress alarms
//   const isDataWarn    = dataAgeMs >= STALE_WARN_MS;     // 3d — show warning banner

//   // ── Derived signals ───────────────────────────────────────────────────────
//   const din1  = getIO(telemetry, 1);
//   const din2  = getIO(telemetry, 2);
//   const din4  = getIO(telemetry, 4);
//   const ain3  = getIO(telemetry, 11);
//   const dout1 = getIO(telemetry, 179);

//   const ain1A     = isFMC650 ? calcCurrentFMC650(telemetry) : calcCurrentFMB150(telemetry);
//   const isRunning = din1 === 1 && ain1A !== null && ain1A > 2;

//   const hasMainTankDevice = deviceModel === "380KVA" || deviceModel === "625KVA" || isEOW;

//   // ── Update sustained timers (only when data is fresh enough) ──────────────
//   if (isFMC650 && !isDataBlocked) {
//     const now = Date.now();

//     const cellIsShort    = isRunning && din2 === 0;
//     const bubblerIsShort = isRunning && hasMainTankDevice && din4 === 0;
//     const tankIsShort    = isRunning && hasMainTankDevice && ain3 !== null && ain3 > 20;

//     if (cellIsShort && cellShortSinceRef.current === null)
//       cellShortSinceRef.current = now;
//     else if (!cellIsShort)
//       cellShortSinceRef.current = null;

//     if (bubblerIsShort && bubblerShortSinceRef.current === null)
//       bubblerShortSinceRef.current = now;
//     else if (!bubblerIsShort)
//       bubblerShortSinceRef.current = null;

//     if (tankIsShort && tankShortSinceRef.current === null)
//       tankShortSinceRef.current = now;
//     else if (!tankIsShort)
//       tankShortSinceRef.current = null;
//   }

//   // ── Alarms — suppressed entirely if data is 7+ days old ──────────────────
//   const alarms = isDataBlocked ? [] : (
//     isFMC650
//       ? computeAlarmsFMC650(telemetry, deviceModel, setCurrent, {
//           cellShortSince:    cellShortSinceRef.current,
//           bubblerShortSince: bubblerShortSinceRef.current,
//           tankShortSince:    tankShortSinceRef.current,
//         })
//       : computeAlarmsFMB150(telemetry)
//   );

//   const hasAlarms   = alarms.length > 0 || isDataBlocked;
//   const hasCritical = alarms.some((a) => a.severity === "critical") || isDataBlocked;

//   // ── Header badge ──────────────────────────────────────────────────────────
//   const dotColor = isDataBlocked ? C.grayDot
//     : hasCritical ? C.redDot
//     : hasAlarms   ? C.amberDot
//     : isDataWarn  ? C.amberDot
//     : telemetry.length === 0 ? C.grayDot
//     : C.greenDot;

//   const badgeBg = isDataBlocked ? C.surfaceBg
//     : hasCritical ? C.redBg
//     : hasAlarms || isDataWarn ? C.amberBg
//     : C.greenBg;

//   const badgeBorder = isDataBlocked ? C.border
//     : hasCritical ? C.redBorder
//     : hasAlarms || isDataWarn ? C.amberBorder
//     : C.greenBorder;

//   const badgeTextColor = isDataBlocked ? C.grayText
//     : hasCritical ? C.redText
//     : hasAlarms || isDataWarn ? C.amberText
//     : C.greenText;

//   const badgeLabel = isDataBlocked
//     ? "No data (7d+)"
//     : isDataWarn
//     ? `Data stale (3d+)${alarms.length > 0 ? ` · ${alarms.length} alert${alarms.length !== 1 ? "s" : ""}` : ""}`
//     : hasCritical
//     ? `${alarms.length} alert${alarms.length !== 1 ? "s" : ""}`
//     : alarms.length > 0
//     ? `${alarms.length} warning${alarms.length !== 1 ? "s" : ""}`
//     : "Healthy";

//   // BRANDING — driven by the real model (isMini / isEOW), NOT useMiniLogic.
//   const productName = isEOW ? "GreenDrive Neo" : isMini ? "GreenDrive Mini" : "GreenX";
//   const unitLabel   = isEOW ? "Engine" : "DG set";
//   const modelBadge  = isEOW ? "Engine on Wheels" : isMini ? "Mini (FMB150)" : deviceModel;

//   const subline = isDataBlocked
//     ? `Last seen: ${lastSeen ? formatTimeAgo(lastSeen) : "never"}`
//     : isRunning
//     ? `Running · ${ain1A !== null ? ain1A + " A output" : "—"}`
//     : din1 === 1 ? `${unitLabel} ON · no output`
//     : `${unitLabel} OFF`;

//   // ── FMC650 signal display ─────────────────────────────────────────────────
//   const cellWaterOk   = din2 !== null ? din2 === 1 : null;
//   const cellLabel     = din2 === null ? "Unknown" : din2 === 1 ? "OK — full" : "Short";
//   const bubblerOk     = din4 !== null ? din4 === 1 : null;
//   const bubblerLabel  = din4 === null ? "Unknown" : din4 === 1 ? "OK — full" : "Short";
//   const mainTankOk    = ain3 !== null ? ain3 < 20 : null;
//   const mainTankLabel = ain3 === null ? "Unknown" : ain3 < 20 ? "OK — full" : "Low — shortage";
//   const remoteOk      = dout1 !== null ? dout1 === 0 : null;
//   const remoteLabel   = dout1 === null ? "Unknown" : dout1 === 0 ? "Working" : "Remotely shutdown";

//   // ── FMB150 water display ──────────────────────────────────────────────────
//   const ain2raw        = isFMB150 ? getRawIO(telemetry, 6) : null;
//   const ain2V          = ain2raw !== null ? ain2raw * 0.001 : null;
//   const miniWaterOk    = ain2V !== null ? ain2V <= 20 : null;
//   const miniWaterLabel = ain2V === null ? "Unknown" : ain2V <= 20 ? "OK — full" : "Low — shortage";

//   // ── Setpoint ──────────────────────────────────────────────────────────────
//   const deviation       = setCurrent !== null && ain1A !== null ? Math.abs(ain1A - setCurrent) : null;
//   const withinTolerance = deviation !== null && setCurrent !== null ? deviation <= setCurrent * 0.1 : null;
//   const miniHealthy     = useMiniLogic && ain1A !== null && ain1A > 2 ? ain1A >= 9 && ain1A <= 11 : null;

//   const stale = din1 !== 1;

//   return (
//     <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>

//       {/* ── Header ── */}
//       <div
//         onClick={() => setExpanded((p) => !p)}
//         style={{ padding: isMobile ? "12px 14px" : "14px 20px", borderBottom: expanded ? `1px solid ${C.border}` : "none", cursor: "pointer", userSelect: "none", background: C.white }}
//       >
//         <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" as const }}>
//           <div style={{ width: 10, height: 10, borderRadius: "50%", background: dotColor, flexShrink: 0 }} />
//           <span style={{ fontSize: isMobile ? 13 : 14, fontWeight: 700, color: C.textPrimary }}>
//             {productName} system health
//           </span>
//           <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 20, background: badgeBg, border: `1px solid ${badgeBorder}`, color: badgeTextColor }}>
//             {badgeLabel}
//           </span>
//           {!isMobile && (
//             <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 20, background: C.surfaceBg, border: `1px solid ${C.border}`, color: C.textSecond }}>
//               {modelBadge}
//             </span>
//           )}
//           {isMini && !isMobile && (
//             <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 20, background: "#fef3c7", color: "#92400e", border: "1px solid #fde68a", textTransform: "uppercase" as const, letterSpacing: 0.5 }}>
//               Beta
//             </span>
//           )}
//           <span style={{ marginLeft: "auto", fontSize: 13, color: C.textTertiary, flexShrink: 0 }}>{expanded ? "▾" : "▸"}</span>
//         </div>
//         <div style={{ marginTop: 4, marginLeft: 18, fontSize: isMobile ? 11 : 12, color: isDataBlocked ? C.grayText : C.textSecond, fontWeight: 500 }}>
//           {subline}
//         </div>
//       </div>

//       {expanded && (
//         <>
//           {/* ── No-data / stale-data banners ── */}
//           {(isDataBlocked || isDataWarn) && (
//             <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", borderBottom: `1px solid ${C.border}`, background: C.white }}>
//               <NoDataBanner lastSeen={lastSeen} isBlocked={isDataBlocked} isMobile={isMobile} />
//             </div>
//           )}

//           {/* ── Active alerts (only when data fresh enough) ── */}
//           {!isDataBlocked && alarms.length > 0 && (
//             <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", borderBottom: `1px solid ${C.border}`, background: C.white }}>
//               <SectionLabel text="Active alerts" />
//               {alarms.map((a) => <AlarmCard key={a.id} alarm={a} isMobile={isMobile} />)}
//             </div>
//           )}

//           {/* ── System signals ── */}
//           <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", borderBottom: `1px solid ${C.border}`, background: C.white }}>
//             <SectionLabel text={isDataBlocked ? "Last known signals" : "System signals"} />

//             <SignalRow label={isEOW ? "Engine status" : "DG set (genset)"} detail="Din.1 — run status"
//               status={din1 === null ? "Unknown" : din1 === 1 ? "ON" : "OFF"}
//               ok={din1 === null ? null : din1 === 1} isMobile={isMobile} stale={isDataBlocked} />
//             <SignalRow label="System running" detail="Din.1 = ON & Ain.1 > 2 A"
//               status={isRunning ? "Running" : din1 === 1 ? `${unitLabel} ON — no output` : "Stopped"}
//               ok={isRunning ? true : din1 === null ? null : false}
//               stale={stale || isDataBlocked} isMobile={isMobile} />
//             <SignalRow label="Output current" detail={isFMC650 ? "Ain.1 → (V / 47) × 1000" : "Ain.1 → V / 83"}
//               status={ain1A !== null ? `${ain1A} A` : "—"}
//               ok={useMiniLogic ? (ain1A !== null && ain1A > 2 ? miniHealthy : null) : ain1A !== null ? ain1A > 2 : null}
//               stale={stale || isDataBlocked} isMobile={isMobile} />
//             {/* {useMiniLogic && ain1A !== null && ain1A > 2 && (
//               <SignalRow label="Current health range" detail="Healthy: 9–11 A"
//                 status={miniHealthy ? "Within 9–11 A" : `Out of range (${ain1A} A)`}
//                 ok={miniHealthy} stale={stale || isDataBlocked} isMobile={isMobile} />
//             )} */}
//             <SignalRow label="Remote shutdown" detail="Dout.1 — remote control status"
//               status={remoteLabel} ok={remoteOk}
//               stale={stale || isDataBlocked} isMobile={isMobile} />
//             {isFMC650 && (
//               <SignalRow label="Cell body water" detail="Din.2 — electrolyser cell (1=OK, 0=short)"
//                 status={cellLabel} ok={cellWaterOk}
//                 stale={stale || isDataBlocked} isMobile={isMobile} />
//             )}
//             {useMiniLogic && (
//               <SignalRow label="Internal water level" detail="Ain.2 — cell body water (<20 V = full)"
//                 status={miniWaterLabel} ok={miniWaterOk}
//                 stale={stale || isDataBlocked} isMobile={isMobile} />
//             )}
//             {isFMC650 && hasMainTankDevice && (
//               <>
//                 <SignalRow label="Main water tank" detail="Ain.3 — main tank level (<20 = full)"
//                   status={mainTankLabel} ok={mainTankOk}
//                   stale={stale || isDataBlocked} isMobile={isMobile} />
//                 <SignalRow label="Bubbler water" detail="Din.4 — bubbler level (1=OK, 0=short)"
//                   status={bubblerLabel} ok={bubblerOk}
//                   stale={stale || isDataBlocked} isMobile={isMobile} />
//               </>
//             )}
//           </div>

//           {/* ── Setpoint / healthy range ── */}
//           {/* <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", background: C.pageBg }}>
//             {isFMC650 ? (
//               <>
//                 <SectionLabel text="Current setpoint" />
//                 {editing ? (
//                   <div style={{ display: "flex", flexDirection: isMobile ? "column" as const : "row" as const, alignItems: isMobile ? "stretch" : "center", gap: 8 }}>
//                     <input type="number" value={inputVal} onChange={(e) => setInputVal(e.target.value)}
//                       placeholder="Enter set current (A)" autoFocus
//                       style={{ flex: 1, padding: "8px 12px", border: `1px solid ${C.border}`, borderRadius: 8, fontSize: isMobile ? 14 : 13, color: C.textPrimary, background: C.white, outline: "none", fontFamily: "inherit", boxSizing: "border-box" as const }} />
//                     <div style={{ display: "flex", gap: 8 }}>
//                       <button onClick={() => { const v = parseFloat(inputVal); if (!isNaN(v) && v > 0) setSetCurrent(v); setEditing(false); setInputVal(""); }}
//                         style={{ flex: isMobile ? 1 : undefined, padding: "8px 16px", background: "#16a34a", border: "none", borderRadius: 8, color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
//                         Save</button>
//                       <button onClick={() => { setEditing(false); setInputVal(""); }}
//                         style={{ flex: isMobile ? 1 : undefined, padding: "8px 14px", background: C.white, border: `1px solid ${C.border}`, borderRadius: 8, color: C.textSecond, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
//                         Cancel</button>
//                     </div>
//                   </div>
//                 ) 
//                 : (
//                   <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" as const }}>
//                     <span style={{ fontSize: isMobile ? 18 : 22, fontWeight: 700, color: C.textPrimary }}>
//                       {setCurrent !== null ? `${setCurrent} A` : "Not configured"}
//                     </span>
//                     {withinTolerance !== null && deviation !== null && (
//                       <span style={{ fontSize: 12, fontWeight: 600, padding: "3px 10px", borderRadius: 20, background: withinTolerance ? C.greenBg : C.amberBg, border: `1px solid ${withinTolerance ? C.greenBorder : C.amberBorder}`, color: withinTolerance ? C.greenText : C.amberText }}>
//                         {withinTolerance ? "Within ±10%" : `${deviation.toFixed(0)} A ${ain1A! < setCurrent! ? "under" : "over"}`}
//                       </span>
//                     )}
//                     <button onClick={() => setEditing(true)}
//                       style={{ marginLeft: isMobile ? 0 : "auto", padding: "7px 14px", background: C.white, border: `1px solid ${C.border}`, borderRadius: 8, color: C.textSecond, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
//                       {setCurrent !== null ? "Edit" : "Configure"}
//                     </button>
//                   </div>
//                 )}
//               </>
//             ) 
//             : 
//             (
//               <>
//                 <SectionLabel text="Healthy current range" />
//                 <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" as const }}>
//                   <span style={{ fontSize: isMobile ? 18 : 22, fontWeight: 700, color: C.textPrimary }}>9 – 11 A</span>
//                   {ain1A !== null && ain1A > 2 && (
//                     <span style={{ fontSize: 12, fontWeight: 600, padding: "3px 10px", borderRadius: 20, background: miniHealthy ? C.greenBg : C.amberBg, border: `1px solid ${miniHealthy ? C.greenBorder : C.amberBorder}`, color: miniHealthy ? C.greenText : C.amberText }}>
//                       {miniHealthy ? `✓ ${ain1A} A — within range` : `${ain1A} A — out of range`}
//                     </span>
//                   )}
//                   <span style={{ marginLeft: isMobile ? 0 : "auto", fontSize: 11, color: C.textTertiary }}>Fixed per device spec</span>
//                 </div>
//               </>
//             )}
//           </div> */}
//         </>
//       )}
//     </div>
//   );
// }
"use client";

import { useState, useRef, useEffect } from "react";
import { useIsMobile } from "@/hooks/useIsMobile";

// NOTE: The large commented-out legacy version that was at the top of your
// file has been dropped here for readability. This is the live version with
// FMB120 support added. Re-paste your legacy block on top if you want it kept.

// ─── Constants ────────────────────────────────────────────────────────────────

const HOUR_MS        = 60 * 60 * 1000;
const DAY_MS         = 24 * HOUR_MS;
const STALE_WARN_MS  = 3  * DAY_MS;   // show "data may be outdated" warning
const STALE_BLOCK_MS = 7  * DAY_MS;   // suppress all alarms, show "no data" banner

// ─── Types ────────────────────────────────────────────────────────────────────

interface TelemetryParam {
  name: string;
  value: string;
  raw_value?: string;
  unit?: string;
  category?: string;
  io_id?: number;
  timestamp?: string;
}

interface GreenXHealthPanelProps {
  deviceId: string;
  deviceType: string;   // "FMC650" | "FMB150" | "FMB120"
  deviceModel: string;  // "380KVA" | "625KVA" | "1500KVA" | "EOW" | "MINI"
  telemetry: TelemetryParam[];
  /**
   * devices.set_ain1_raw — the commissioned setpoint as a RAW Ain.1 value,
   * loaded by the parent from the device row. Before migration 007 this lived
   * only in component state, so it reset to "Not configured" on every page load
   * and the deviation alarms could never fire.
   */
  initialSetAin1Raw?: number | null;
  /** Called after a successful save so the parent can refresh its device copy. */
  onSetAin1RawSaved?: (value: number | null) => void;
  /**
   * devices.ain1_zero_raw (migration 039) — the raw Ain.1 this unit reads with
   * the engine off. It is treated as 0 A: every amps figure and the 2 A
   * running / "current while OFF" tests use (Ain.1 - this). null = no offset.
   */
  ain1ZeroRaw?: number | null;
}

interface Alarm {
  id: string;
  severity: "critical" | "warning";
  message: string;
  action: string;
}

interface FMC650Timers {
  cellShortSince:    number | null;
  bubblerShortSince: number | null;
  tankShortSince:    number | null;
}

// ─── Colors ───────────────────────────────────────────────────────────────────

const C = {
  white: "#ffffff", pageBg: "#f8fafc", surfaceBg: "#f1f5f9",
  border: "#e2e8f0", borderLight: "#f1f5f9",
  textPrimary: "#0f172a", textSecond: "#64748b", textTertiary: "#94a3b8",
  greenDot: "#16a34a", greenText: "#15803d", greenBg: "#f0fdf4", greenBorder: "#bbf7d0",
  redDot: "#dc2626", redText: "#b91c1c", redBg: "#fef2f2", redBorder: "#fecaca",
  redTitle: "#7f1d1d", redAction: "#991b1b",
  amberDot: "#d97706", amberText: "#b45309", amberBg: "#fffbeb", amberBorder: "#fde68a",
  amberTitle: "#78350f", amberAction: "#92400e",
  grayDot: "#94a3b8", grayText: "#64748b",
  blueBg: "#eff6ff", blueBorder: "#bfdbfe", blueText: "#1d4ed8",
};

// ─── Signal helpers ───────────────────────────────────────────────────────────

function getIO(telemetry: TelemetryParam[], ioId: number): number | null {
  const p = telemetry.find((t) => t.io_id === ioId);
  if (!p) return null;
  const v = parseFloat(p.value);
  return isNaN(v) ? null : v;
}

function getRawIO(telemetry: TelemetryParam[], ioId: number): number | null {
  const p = telemetry.find((t) => t.io_id === ioId);
  if (!p) return null;
  const raw = p.raw_value ?? p.value;
  const v = parseFloat(raw);
  return isNaN(v) ? null : v;
}

// Every calcCurrent* takes the device's engine-off baseline (raw mV, 0 if
// none): that reading is 0 A, and the result never goes below 0.
function zeroed(raw: number, zeroRaw: number): number {
  return Math.max(0, raw - zeroRaw);
}

function calcCurrentFMC650(telemetry: TelemetryParam[], zeroRaw = 0): number | null {
  const raw = getRawIO(telemetry, 9);
  if (raw === null) return null;
  return parseFloat(((zeroed(raw, zeroRaw) * 0.001 / 47) * 1000).toFixed(1));
}

function calcCurrentFMB150(telemetry: TelemetryParam[], zeroRaw = 0): number | null {
  const raw = getRawIO(telemetry, 9);          // Ain.1, was incorrectly 6
  if (raw === null) return null;
  return parseFloat(((zeroed(raw, zeroRaw) * 0.001 / 83) * 1000).toFixed(2));
}

// ─── FMB120 analog config ─────────────────────────────────────────────────────
// FMB120 is wired like the FMB150 MINI, but its analog front-end is what you
// flagged as "varying". These three values are the ONLY things that differ
// between FMB150 and FMB120 in this panel — everything else is shared logic.
//
//   • Current/CT input → IO 9 (Ain.1). CONFIRMED: FMB120 emits Analog Input 1
//     on AVL ID 9 (Teltonika data-sending params). Same slot as FMB150.
//   • Current divisor  → 214 (set 2026-11-26; FMB150 stays on 83).
//   • Water input      → defaulted to IO 6 (same as FMB150). CONFIRM — if your
//     FMB120 units wire the level sensor to the standard Analog Input 2, that
//     is IO 10, not IO 6. Flip this one constant if so.
const FMB120_CURRENT_IO  = 9;
const FMB120_CURRENT_DIV = 214;
const FMB120_WATER_IO    = 6;

// ─── Setpoint helpers ─────────────────────────────────────────────────────────
// The commissioned setpoint is stored as the RAW Ain.1 value (millivolts), not
// as amps — see migration 007. Amps are a presentation concern derived through a
// per-hardware divisor (FMC650 47, FMB150 83, FMB120 214). If
// the setpoint were stored in amps, correcting that divisor would silently
// re-threshold every commissioned device. Comparing raw against raw means a
// divisor change only alters what is displayed, never what alarms.

/** Ain.1 lives on AVL IO 9 across FMC650, FMB150 and FMB120 alike. */
const CURRENT_IO = 9;

/** Deviation band applied either side of the setpoint. */
const SETPOINT_TOLERANCE = 0.1;

function currentDivisorFor(deviceType: string): number {
  if (deviceType === "FMC650") return 47;
  if (deviceType === "FMB120") return FMB120_CURRENT_DIV;
  return 83;
}

/**
 * Convert a raw Ain.1 reading to amps for DISPLAY only. Never for comparison.
 * `zeroRaw` is the device's engine-off baseline; pass it for absolute readings
 * (current, setpoint, band edges) and leave it 0 for differences between two
 * readings, where the baseline cancels out.
 */
function rawToAmps(raw: number | null, divisor: number, decimals = 2, zeroRaw = 0): number | null {
  if (raw === null) return null;
  return parseFloat((Math.max(0, raw - zeroRaw) / divisor).toFixed(decimals));
}

// Raw Ain.1 is MILLIVOLTS — that is how io_records stores it and how the value
// is compared. Users type VOLTS, because that is the headline figure on the
// telemetry tile ("0.087 V", with "raw: 87" underneath). These two convert
// between the two views; the stored value stays millivolts throughout.

/** Volts as typed by a user → raw millivolts as stored. */
function voltsToRaw(volts: number): number {
  return parseFloat((volts * 1000).toFixed(2));
}

/** Raw millivolts as stored → volts for the input box. */
function rawToVolts(raw: number | null): number | null {
  if (raw === null) return null;
  return parseFloat((raw / 1000).toFixed(3));
}

function calcCurrentFMB120(telemetry: TelemetryParam[], zeroRaw = 0): number | null {
  const raw = getRawIO(telemetry, FMB120_CURRENT_IO);
  if (raw === null) return null;
  return parseFloat(((zeroed(raw, zeroRaw) * 0.001 / FMB120_CURRENT_DIV) * 1000).toFixed(2));
}

// Returns the most recent timestamp across all telemetry params
function getLatestTimestamp(telemetry: TelemetryParam[]): Date | null {
  const timestamps = telemetry
    .map((t) => t.timestamp)
    .filter(Boolean)
    .map((ts) => new Date(ts!).getTime())
    .filter((t) => !isNaN(t));
  if (timestamps.length === 0) return null;
  return new Date(Math.max(...timestamps));
}

function formatTimeAgo(date: Date): string {
  const diffMs   = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / DAY_MS);
  const diffHrs  = Math.floor(diffMs / HOUR_MS);
  const diffMins = Math.floor(diffMs / 60000);
  if (diffDays  > 0) return `${diffDays}d ago`;
  if (diffHrs   > 0) return `${diffHrs}h ago`;
  if (diffMins  > 0) return `${diffMins}m ago`;
  return "just now";
}

// ─── Sustained timer helper ───────────────────────────────────────────────────

function sustained(sinceMs: number | null): boolean {
  if (sinceMs === null) return false;
  return Date.now() - sinceMs >= HOUR_MS;
}

// ─── FMC650 alarm logic ───────────────────────────────────────────────────────

function computeAlarmsFMC650(
  telemetry: TelemetryParam[],
  model: string,
  setAin1Raw: number | null,
  divisor: number,
  timers: FMC650Timers,
  zeroRaw = 0
): Alarm[] {
  const alarms: Alarm[] = [];

  const din1    = getIO(telemetry, 1);
  const din2    = getIO(telemetry, 2);   // 0=short, 1=full
  const din4    = getIO(telemetry, 4);   // 0=short, 1=full
  const ain1Raw = getRawIO(telemetry, CURRENT_IO);
  const ain1A = calcCurrentFMC650(telemetry, zeroRaw);
  const ain3  = getIO(telemetry, 11);
  const dout1 = getIO(telemetry, 179);

  const isRunning   = din1 === 1 && ain1A !== null && ain1A > 2;
  const isEOW       = model === "EOW";
  const label       = isEOW ? "engine" : "DG set";
  const hasMainTank = model === "380KVA" || model === "625KVA" || model === "EOW";

  // Always
  if (din1 === 0 && ain1A !== null && ain1A > 2)
    alarms.push({ id: "abnormal_current_off", severity: "critical",
      message: `Abnormal: current detected but ${label} is OFF`,
      action: "Contact Saarthi Support immediately" });

  if (din1 === 1) {
    if (dout1 === 1)
      alarms.push({ id: "remote_shutdown", severity: "warning",
        message: "System remotely shutdown — maintenance mode active",
        action: "Check with maintenance team before restarting" });

    // ain1 < 2 & ain3 < 20 → abnormal no current
    if (ain1A !== null && ain1A < 2 && ain3 !== null && ain3 < 20 && dout1 === 0)
      alarms.push({ id: "abnormal_no_current", severity: "critical",
        message: `Abnormal: ${label} is ON but no output current`,
        action: "Contact Saarthi Support immediately" });

    // ain1 < 2 & ain3 > 20 → stopped due to empty tank
    if (hasMainTank && ain1A !== null && ain1A < 2 && ain3 !== null && ain3 > 20 && dout1 === 0)
      alarms.push({ id: "system_off_water_tank", severity: "critical",
        message: "System stopped — main water tank is empty",
        action: "Fill the main water tank immediately" });

    // Catch-all low current
    if (ain1A !== null && ain1A < 2 && dout1 === 0
        && !(ain1A < 2 && ain3 !== null && ain3 < 20)
        && !(hasMainTank && ain1A < 2 && ain3 !== null && ain3 > 20))
      alarms.push({ id: "abnormal_low_current", severity: "critical",
        message: `Abnormal: ${label} is ON but output current very low (${ain1A} A)`,
        action: "Contact Saarthi Support immediately" });

    // Water alarms — 1hr sustained
    if (isRunning && din2 === 0 && sustained(timers.cellShortSince))
      alarms.push({ id: "electrolyser_water_short", severity: "critical",
        message: "Internal electrolyser water shortage (sustained 1+ hour)",
        action: "Contact Saarthi Support immediately" });

    if (isRunning && hasMainTank && din4 === 0 && sustained(timers.bubblerShortSince))
      alarms.push({ id: "bubbler_water_short", severity: "critical",
        message: "Internal bubbler water shortage (sustained 1+ hour)",
        action: "Contact Saarthi Support immediately" });

    if (isRunning && hasMainTank && ain3 !== null && ain3 > 20 && sustained(timers.tankShortSince))
      alarms.push({ id: "main_tank_short", severity: "warning",
        message: "Main water tank level is low (sustained 1+ hour)",
        action: "Fill the main water tank" });

    // Over/under current.
    // The COMPARISON is on raw Ain.1; only the MESSAGE is converted to amps.
    if (isRunning && setAin1Raw !== null && ain1Raw !== null) {
      const tol     = setAin1Raw * SETPOINT_TOLERANCE;
      const setAmps = rawToAmps(setAin1Raw, divisor, 1, zeroRaw);
      if (ain1Raw < setAin1Raw - tol)
        alarms.push({ id: "under_current", severity: "warning",
          message: `Running under current — ${ain1A} A (set: ${setAmps} A)`,
          action: "Contact Saarthi Support (±10% tolerance)" });
      else if (ain1Raw > setAin1Raw + tol)
        alarms.push({ id: "over_current", severity: "warning",
          message: `Running over current — ${ain1A} A (set: ${setAmps} A)`,
          action: "Contact Saarthi Support (±10% tolerance)" });
    }
  }

  return alarms;
}

// ─── FMB-family alarm logic (FMB150 + FMB120) ─────────────────────────────────
// Was computeAlarmsFMB150(telemetry). Generalised so FMB120 reuses the exact
// same logic — only the current-calc function and the water IO differ, and both
// are passed in. FMB150 behaviour is unchanged (calcCurrentFMB150, water IO 6).

function computeAlarmsFMB(
  telemetry: TelemetryParam[],
  calcCurrent: (t: TelemetryParam[], zeroRaw?: number) => number | null,
  waterIoId: number,
  setAin1Raw: number | null,
  divisor: number,
  isEOW: boolean,
  zeroRaw = 0
): Alarm[] {
  const alarms: Alarm[] = [];

  const din1    = getIO(telemetry, 1);
  const ain1A   = calcCurrent(telemetry, zeroRaw);
  const ain1Raw = getRawIO(telemetry, CURRENT_IO);
  const ain2raw = getRawIO(telemetry, waterIoId);
  const ain2V   = ain2raw !== null ? ain2raw * 0.001 : null;
  const dout1   = getIO(telemetry, 179);

  const isRunning  = din1 === 1 && ain1A !== null && ain1A > 2;
  const waterShort = ain2V !== null ? ain2V > 20 : null;
  const label      = isEOW ? "engine" : "DG set";

  if (din1 === 0 && ain1A !== null && ain1A > 2)
    alarms.push({ id: "abnormal_current_off", severity: "critical",
      message: `Abnormal: current detected but ${label} is OFF`,
      action: "Contact Saarthi Support immediately" });

  if (din1 === 1) {
    if (dout1 === 1)
      alarms.push({ id: "remote_shutdown", severity: "warning",
        message: "System remotely shutdown — maintenance mode active",
        action: "Check with maintenance team before restarting" });

    if (ain1A !== null && ain1A < 2 && dout1 === 0)
      alarms.push({ id: "abnormal_no_current", severity: "critical",
        message: `Abnormal: ${label} is ON but no output current`,
        action: "Contact Saarthi Support immediately" });

    if (isRunning && waterShort === true)
      alarms.push({ id: "internal_water_short", severity: "warning",
        message: "Internal water level shortage",
        action: "Fill the external aux tank" });

    // Over/under current — identical rule to the FMC650 path.
    // This replaces the old hardcoded 9–11 A band (kept below for reference):
    // that band only ever suited the MINI, and it assumed the 83 divisor was
    // right. The COMPARISON is on raw Ain.1; only the MESSAGE is in amps.
    if (isRunning && setAin1Raw !== null && ain1Raw !== null) {
      const tol     = setAin1Raw * SETPOINT_TOLERANCE;
      const setAmps = rawToAmps(setAin1Raw, divisor, 1, zeroRaw);
      if (ain1Raw < setAin1Raw - tol)
        alarms.push({ id: "under_current", severity: "warning",
          message: `Running under current — ${ain1A} A (set: ${setAmps} A)`,
          action: "Contact Saarthi Support (±10% tolerance)" });
      else if (ain1Raw > setAin1Raw + tol)
        alarms.push({ id: "over_current", severity: "warning",
          message: `Running over current — ${ain1A} A (set: ${setAmps} A)`,
          action: "Contact Saarthi Support (±10% tolerance)" });
    }

    // Legacy hardcoded band, superseded by the configurable setpoint above:
    // if (isRunning && ain1A !== null) {
    //   if (ain1A < 9)  ... else if (ain1A > 11) ...
    // }
  }

  return alarms;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SignalRow({ label, detail, status, ok, stale = false, isMobile = false }: {
  label: string; detail: string; status: string;
  ok: boolean | null; stale?: boolean; isMobile?: boolean;
}) {
  const dotColor   = stale ? C.grayDot : ok === null ? C.grayDot : ok ? C.greenDot : C.redDot;
  const valueColor = stale ? C.textTertiary : ok === null ? C.grayText : ok ? C.greenText : C.redText;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 8 : 12, padding: isMobile ? "9px 0" : "11px 0", borderBottom: `1px solid ${C.border}` }}>
      <div style={{ width: 8, height: 8, borderRadius: "50%", background: dotColor, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 600, color: C.textPrimary, lineHeight: 1.3 }}>{label}</div>
        <div style={{ fontSize: isMobile ? 10 : 11, color: C.textTertiary, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const }}>{detail}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
        {stale && !isMobile && (
          <span style={{ fontSize: 10, fontWeight: 600, padding: "1px 6px", borderRadius: 4, background: C.surfaceBg, border: `1px solid ${C.border}`, color: C.textTertiary }}>
            last known
          </span>
        )}
        <span style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700, color: valueColor, textAlign: "right" as const, whiteSpace: "nowrap" as const }}>{status}</span>
      </div>
    </div>
  );
}

function AlarmCard({ alarm, isMobile = false }: { alarm: Alarm; isMobile?: boolean }) {
  const crit = alarm.severity === "critical";
  return (
    <div style={{ background: crit ? C.redBg : C.amberBg, border: `1px solid ${crit ? C.redBorder : C.amberBorder}`, borderRadius: 10, padding: isMobile ? "10px 12px" : "12px 16px", marginBottom: 8 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <div style={{ width: 7, height: 7, borderRadius: "50%", background: crit ? C.redDot : C.amberDot, flexShrink: 0, marginTop: 4 }} />
        <div>
          <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700, color: crit ? C.redTitle : C.amberTitle, marginBottom: 3 }}>{alarm.message}</div>
          <div style={{ fontSize: isMobile ? 11 : 12, color: crit ? C.redAction : C.amberAction }}>{alarm.action}</div>
        </div>
      </div>
    </div>
  );
}

function SectionLabel({ text }: { text: string }) {
  return (
    <div style={{ fontSize: 11, fontWeight: 700, color: C.textTertiary, textTransform: "uppercase" as const, letterSpacing: "0.8px", marginBottom: 10 }}>
      {text}
    </div>
  );
}

// ─── No-data banner ───────────────────────────────────────────────────────────

function NoDataBanner({ lastSeen, isBlocked, isMobile }: {
  lastSeen: Date | null; isBlocked: boolean; isMobile: boolean;
}) {
  const bg     = isBlocked ? C.redBg     : C.amberBg;
  const border = isBlocked ? C.redBorder : C.amberBorder;
  const dot    = isBlocked ? C.redDot    : C.amberDot;
  const title  = isBlocked ? C.redTitle  : C.amberTitle;
  const action = isBlocked ? C.redAction : C.amberAction;

  const msg = isBlocked
    ? `No data received for 7+ days${lastSeen ? ` (last seen ${formatTimeAgo(lastSeen)})` : ""}`
    : `No data for 3+ days${lastSeen ? ` (last seen ${formatTimeAgo(lastSeen)})` : ""}`;

  const act = isBlocked
    ? "Check device connectivity and SIM card — device may be offline"
    : "Data may be outdated — alarms shown below are based on last known values";

  return (
    <div style={{ background: bg, border: `1px solid ${border}`, borderRadius: 10, padding: isMobile ? "10px 12px" : "12px 16px", marginBottom: 8 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <div style={{ width: 7, height: 7, borderRadius: "50%", background: dot, flexShrink: 0, marginTop: 4 }} />
        <div>
          <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 700, color: title, marginBottom: 3 }}>{msg}</div>
          <div style={{ fontSize: isMobile ? 11 : 12, color: action }}>{act}</div>
        </div>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function GreenXHealthPanel({
  deviceId,
  deviceType,
  deviceModel,
  telemetry,
  initialSetAin1Raw = null,
  onSetAin1RawSaved,
  ain1ZeroRaw = null,
}: GreenXHealthPanelProps) {
  const isMobile = useIsMobile();
  // Engine-off baseline: read as 0 A everywhere below. 0 when not configured.
  const zeroRaw = ain1ZeroRaw != null && Number(ain1ZeroRaw) > 0 ? Number(ain1ZeroRaw) : 0;
  const [setAin1Raw, setSetAin1Raw] = useState<number | null>(initialSetAin1Raw);
  const [editing, setEditing]       = useState(false);
  const [inputVal, setInputVal]     = useState("");
  const [expanded, setExpanded]     = useState(true);
  const [saving, setSaving]         = useState(false);
  const [saveError, setSaveError]   = useState<string | null>(null);

  // Re-sync when the parent reloads the device (e.g. after an Edit tab save).
  // Skipped while the user is mid-edit so a background refresh cannot wipe
  // what they are typing.
  useEffect(() => {
    if (!editing) setSetAin1Raw(initialSetAin1Raw);
  }, [initialSetAin1Raw, editing]);

  /**
   * Persist the setpoint to devices.set_ain1_raw. `value` is a RAW Ain.1
   * reading, not amps. Local state is only updated after the server confirms,
   * so a failed save leaves the panel showing the value that is actually
   * stored rather than the one that was attempted.
   */
  async function saveSetAin1Raw(value: number | null) {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch(`/api/devices/${deviceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ set_ain1_raw: value }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not save");
      }
      setSetAin1Raw(value);
      setEditing(false);
      setInputVal("");
      onSetAin1RawSaved?.(value);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  const cellShortSinceRef    = useRef<number | null>(null);
  const bubblerShortSinceRef = useRef<number | null>(null);
  const tankShortSinceRef    = useRef<number | null>(null);

  const isFMC650 = deviceType === "FMC650";
  const isFMB150 = deviceType === "FMB150";
  const isFMB120 = deviceType === "FMB120";                 // NEW
  // "MINI" means the DG carries no KVA rating in its name and reports through
  // FMB-class hardware. It only affects the model badge — never the brand.
  const isMini   = deviceModel === "MINI";
  const isEOW    = deviceModel === "EOW";

  // LOGIC-ONLY flag. FMB150 *and* FMB120 hardware (other than EOW) use the MINI
  // signal set — single-divisor current and a single Ain.2 internal water level —
  // regardless of how the device is named. This covers KVA-named gensets wired to
  // an FMB150/FMB120 (e.g. "GreenX 625KVA"): they get MINI health logic while
  // keeping their real KVA branding in the header. Kept SEPARATE from `isMini` so
  // the display never flips to "GreenDrive Mini".
  const useMiniLogic = (isFMB150 || isFMB120) && deviceModel !== "EOW";

  // Hardware label used only in the model badge ("Mini (FMB120)" vs "Mini (FMB150)").
  const hwLabel = isFMC650 ? "FMC650" : isFMB120 ? "FMB120" : "FMB150";

  // Allow FMB150/FMB120 to carry a KVA model name (it just maps to MINI logic above).
  const validFMC650Models = ["380KVA", "625KVA", "1500KVA", "EOW"];
  const validFMBModels    = ["MINI", "EOW", "380KVA", "625KVA", "1500KVA"];
  if (isFMC650 && !validFMC650Models.includes(deviceModel)) return null;
  if (isFMB150 && !validFMBModels.includes(deviceModel)) return null;
  if (isFMB120 && !validFMBModels.includes(deviceModel)) return null;
  if (!isFMC650 && !isFMB150 && !isFMB120) return null;

  // ── Data freshness ────────────────────────────────────────────────────────
  const lastSeen      = getLatestTimestamp(telemetry);
  const dataAgeMs     = lastSeen ? Date.now() - lastSeen.getTime() : Infinity;
  const isDataBlocked = dataAgeMs >= STALE_BLOCK_MS;   // 7d — suppress alarms
  const isDataWarn    = dataAgeMs >= STALE_WARN_MS;     // 3d — show warning banner

  // ── Derived signals ───────────────────────────────────────────────────────
  const din1  = getIO(telemetry, 1);
  const din2  = getIO(telemetry, 2);
  const din4  = getIO(telemetry, 4);
  const ain3  = getIO(telemetry, 11);
  const dout1 = getIO(telemetry, 179);

  const ain1A     = isFMC650 ? calcCurrentFMC650(telemetry, zeroRaw)
                  : isFMB120 ? calcCurrentFMB120(telemetry, zeroRaw)
                  : calcCurrentFMB150(telemetry, zeroRaw);
  const isRunning = din1 === 1 && ain1A !== null && ain1A > 2;

  // Raw Ain.1 — the basis for every setpoint comparison. Amps are display only.
  const ain1Raw        = getRawIO(telemetry, CURRENT_IO);
  const currentDivisor = currentDivisorFor(deviceType);

  const hasMainTankDevice = deviceModel === "380KVA" || deviceModel === "625KVA" || isEOW;

  // ── Update sustained timers (only when data is fresh enough) ──────────────
  if (isFMC650 && !isDataBlocked) {
    const now = Date.now();

    const cellIsShort    = isRunning && din2 === 0;
    const bubblerIsShort = isRunning && hasMainTankDevice && din4 === 0;
    const tankIsShort    = isRunning && hasMainTankDevice && ain3 !== null && ain3 > 20;

    if (cellIsShort && cellShortSinceRef.current === null)
      cellShortSinceRef.current = now;
    else if (!cellIsShort)
      cellShortSinceRef.current = null;

    if (bubblerIsShort && bubblerShortSinceRef.current === null)
      bubblerShortSinceRef.current = now;
    else if (!bubblerIsShort)
      bubblerShortSinceRef.current = null;

    if (tankIsShort && tankShortSinceRef.current === null)
      tankShortSinceRef.current = now;
    else if (!tankIsShort)
      tankShortSinceRef.current = null;
  }

  // ── Alarms — suppressed entirely if data is 7+ days old ──────────────────
  const alarms = isDataBlocked ? [] : (
    isFMC650
      ? computeAlarmsFMC650(telemetry, deviceModel, setAin1Raw, currentDivisor, {
          cellShortSince:    cellShortSinceRef.current,
          bubblerShortSince: bubblerShortSinceRef.current,
          tankShortSince:    tankShortSinceRef.current,
        }, zeroRaw)
      : isFMB120
        ? computeAlarmsFMB(telemetry, calcCurrentFMB120, FMB120_WATER_IO, setAin1Raw, currentDivisor, isEOW, zeroRaw)
        : computeAlarmsFMB(telemetry, calcCurrentFMB150, 6, setAin1Raw, currentDivisor, isEOW, zeroRaw)
  );

  const hasAlarms   = alarms.length > 0 || isDataBlocked;
  const hasCritical = alarms.some((a) => a.severity === "critical") || isDataBlocked;

  // ── Header badge ──────────────────────────────────────────────────────────
  const dotColor = isDataBlocked ? C.grayDot
    : hasCritical ? C.redDot
    : hasAlarms   ? C.amberDot
    : isDataWarn  ? C.amberDot
    : telemetry.length === 0 ? C.grayDot
    : C.greenDot;

  const badgeBg = isDataBlocked ? C.surfaceBg
    : hasCritical ? C.redBg
    : hasAlarms || isDataWarn ? C.amberBg
    : C.greenBg;

  const badgeBorder = isDataBlocked ? C.border
    : hasCritical ? C.redBorder
    : hasAlarms || isDataWarn ? C.amberBorder
    : C.greenBorder;

  const badgeTextColor = isDataBlocked ? C.grayText
    : hasCritical ? C.redText
    : hasAlarms || isDataWarn ? C.amberText
    : C.greenText;

  const badgeLabel = isDataBlocked
    ? "No data (7d+)"
    : isDataWarn
    ? `Data stale (3d+)${alarms.length > 0 ? ` · ${alarms.length} alert${alarms.length !== 1 ? "s" : ""}` : ""}`
    : hasCritical
    ? `${alarms.length} alert${alarms.length !== 1 ? "s" : ""}`
    : alarms.length > 0
    ? `${alarms.length} warning${alarms.length !== 1 ? "s" : ""}`
    : "Healthy";

  // BRANDING — follows the ASSET, never the tracker. A DG is a GreenX whether
  // it reports through an FMC650, FMB150 or FMB120; only Engine on Wheels is a
  // GreenDrive. This used to show "GreenDrive Mini" for any DG on FMB hardware,
  // which labelled stationary gensets as vehicle units.
  const productName = isEOW ? "GreenDrive Neo" : "GreenX";
  const unitLabel   = isEOW ? "Engine" : "DG set";
  // A MINI has no KVA rating to show, so the badge names the tracker instead.
  const modelBadge  = isEOW ? "Engine on Wheels" : isMini ? hwLabel : deviceModel;

  const subline = isDataBlocked
    ? `Last seen: ${lastSeen ? formatTimeAgo(lastSeen) : "never"}`
    : isRunning
    ? `Running · ${ain1A !== null ? ain1A + " A output" : "—"}`
    : din1 === 1 ? `${unitLabel} ON · no output`
    : `${unitLabel} OFF`;

  // ── FMC650 signal display ─────────────────────────────────────────────────
  const cellWaterOk   = din2 !== null ? din2 === 1 : null;
  const cellLabel     = din2 === null ? "Unknown" : din2 === 1 ? "OK — full" : "Short";
  const bubblerOk     = din4 !== null ? din4 === 1 : null;
  const bubblerLabel  = din4 === null ? "Unknown" : din4 === 1 ? "OK — full" : "Short";
  const mainTankOk    = ain3 !== null ? ain3 < 20 : null;
  const mainTankLabel = ain3 === null ? "Unknown" : ain3 < 20 ? "OK — full" : "Low — shortage";
  const remoteOk      = dout1 !== null ? dout1 === 0 : null;
  const remoteLabel   = dout1 === null ? "Unknown" : dout1 === 0 ? "Working" : "Remotely shutdown";

  // ── FMB150 / FMB120 water display ─────────────────────────────────────────
  const fmbWaterIo     = isFMB120 ? FMB120_WATER_IO : 6;
  const ain2raw        = (isFMB150 || isFMB120) ? getRawIO(telemetry, fmbWaterIo) : null;
  const ain2V          = ain2raw !== null ? ain2raw * 0.001 : null;
  const miniWaterOk    = ain2V !== null ? ain2V <= 20 : null;
  const miniWaterLabel = ain2V === null ? "Unknown" : ain2V <= 20 ? "OK — full" : "Low — shortage";

  // ── Setpoint ──────────────────────────────────────────────────────────────
  // Deviation is measured on RAW Ain.1 so it is independent of the divisor.
  // setAmps / bandLoA / bandHiA exist purely to render the band in amps.
  const rawDeviation    = setAin1Raw !== null && ain1Raw !== null ? Math.abs(ain1Raw - setAin1Raw) : null;
  const withinTolerance = rawDeviation !== null && setAin1Raw !== null
    ? rawDeviation <= setAin1Raw * SETPOINT_TOLERANCE
    : null;
  const setAmps         = rawToAmps(setAin1Raw, currentDivisor, 1, zeroRaw);
  const bandLoA         = rawToAmps(setAin1Raw !== null ? setAin1Raw * (1 - SETPOINT_TOLERANCE) : null, currentDivisor, 1, zeroRaw);
  const bandHiA         = rawToAmps(setAin1Raw !== null ? setAin1Raw * (1 + SETPOINT_TOLERANCE) : null, currentDivisor, 1, zeroRaw);
  // Deviation expressed in amps, for the human-facing status line only.
  const deviationA      = rawDeviation !== null ? rawToAmps(rawDeviation, currentDivisor, 1) : null;
  const miniHealthy     = useMiniLogic && ain1A !== null && ain1A > 2 ? ain1A >= 9 && ain1A <= 11 : null;

  const stale = din1 !== 1;

  // Output-current detail string (per-hardware divisor shown to the user).
  // With an engine-off baseline set, say so — the figure is no longer raw / divisor.
  const zeroNote = zeroRaw > 0 ? ` − ${rawToVolts(zeroRaw)} V idle` : "";
  const currentDetail = isFMC650 ? `Ain.1${zeroNote} → (V / 47) × 1000`
    : isFMB120 ? `Ain.1${zeroNote} → V / ${FMB120_CURRENT_DIV}`
    : `Ain.1${zeroNote} → V / 83`;

  return (
    <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>

      {/* ── Header ── */}
      <div
        onClick={() => setExpanded((p) => !p)}
        style={{ padding: isMobile ? "12px 14px" : "14px 20px", borderBottom: expanded ? `1px solid ${C.border}` : "none", cursor: "pointer", userSelect: "none", background: C.white }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" as const }}>
          <div style={{ width: 10, height: 10, borderRadius: "50%", background: dotColor, flexShrink: 0 }} />
          <span style={{ fontSize: isMobile ? 13 : 14, fontWeight: 700, color: C.textPrimary }}>
            {productName} system health
          </span>
          <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 20, background: badgeBg, border: `1px solid ${badgeBorder}`, color: badgeTextColor }}>
            {badgeLabel}
          </span>
          {!isMobile && (
            <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 20, background: C.surfaceBg, border: `1px solid ${C.border}`, color: C.textSecond }}>
              {modelBadge}
            </span>
          )}
          {/* The single-analog FMB signal set is still unconfirmed (divisor,
              water input) — flag it as beta on that LOGIC, not on the brand. */}
          {useMiniLogic && !isMobile && (
            <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 20, background: "#fef3c7", color: "#92400e", border: "1px solid #fde68a", textTransform: "uppercase" as const, letterSpacing: 0.5 }}>
              Beta
            </span>
          )}
          <span style={{ marginLeft: "auto", fontSize: 13, color: C.textTertiary, flexShrink: 0 }}>{expanded ? "▾" : "▸"}</span>
        </div>
        <div style={{ marginTop: 4, marginLeft: 18, fontSize: isMobile ? 11 : 12, color: isDataBlocked ? C.grayText : C.textSecond, fontWeight: 500 }}>
          {subline}
        </div>
      </div>

      {expanded && (
        <>
          {/* ── No-data / stale-data banners ── */}
          {(isDataBlocked || isDataWarn) && (
            <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", borderBottom: `1px solid ${C.border}`, background: C.white }}>
              <NoDataBanner lastSeen={lastSeen} isBlocked={isDataBlocked} isMobile={isMobile} />
            </div>
          )}

          {/* ── Active alerts (only when data fresh enough) ── */}
          {!isDataBlocked && alarms.length > 0 && (
            <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", borderBottom: `1px solid ${C.border}`, background: C.white }}>
              <SectionLabel text="Active alerts" />
              {alarms.map((a) => <AlarmCard key={a.id} alarm={a} isMobile={isMobile} />)}
            </div>
          )}

          {/* ── System signals ── */}
          <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", borderBottom: `1px solid ${C.border}`, background: C.white }}>
            <SectionLabel text={isDataBlocked ? "Last known signals" : "System signals"} />

            <SignalRow label={isEOW ? "Engine status" : "DG set (genset)"} detail="Din.1 — run status"
              status={din1 === null ? "Unknown" : din1 === 1 ? "ON" : "OFF"}
              ok={din1 === null ? null : din1 === 1} isMobile={isMobile} stale={isDataBlocked} />
            <SignalRow label="System running" detail="Din.1 = ON & Ain.1 > 2 A"
              status={isRunning ? "Running" : din1 === 1 ? `${unitLabel} ON — no output` : "Stopped"}
              ok={isRunning ? true : din1 === null ? null : false}
              stale={stale || isDataBlocked} isMobile={isMobile} />
            <SignalRow label="Output current" detail={currentDetail}
              status={ain1A !== null ? `${ain1A} A` : "—"}
              ok={useMiniLogic ? (ain1A !== null && ain1A > 2 ? miniHealthy : null) : ain1A !== null ? ain1A > 2 : null}
              stale={stale || isDataBlocked} isMobile={isMobile} />
            {/* {useMiniLogic && ain1A !== null && ain1A > 2 && (
              <SignalRow label="Current health range" detail="Healthy: 9–11 A"
                status={miniHealthy ? "Within 9–11 A" : `Out of range (${ain1A} A)`}
                ok={miniHealthy} stale={stale || isDataBlocked} isMobile={isMobile} />
            )} */}
            <SignalRow label="Remote shutdown" detail="Dout.1 — remote control status"
              status={remoteLabel} ok={remoteOk}
              stale={stale || isDataBlocked} isMobile={isMobile} />
            {isFMC650 && (
              <SignalRow label="Cell body water" detail="Din.2 — electrolyser cell (1=OK, 0=short)"
                status={cellLabel} ok={cellWaterOk}
                stale={stale || isDataBlocked} isMobile={isMobile} />
            )}
            {useMiniLogic && (
              <SignalRow label="Internal water level" detail={`Ain.2 (IO ${fmbWaterIo}) — cell body water (<20 V = full)`}
                status={miniWaterLabel} ok={miniWaterOk}
                stale={stale || isDataBlocked} isMobile={isMobile} />
            )}
            {isFMC650 && hasMainTankDevice && (
              <>
                <SignalRow label="Main water tank" detail="Ain.3 — main tank level (<20 = full)"
                  status={mainTankLabel} ok={mainTankOk}
                  stale={stale || isDataBlocked} isMobile={isMobile} />
                <SignalRow label="Bubbler water" detail="Din.4 — bubbler level (1=OK, 0=short)"
                  status={bubblerLabel} ok={bubblerOk}
                  stale={stale || isDataBlocked} isMobile={isMobile} />
              </>
            )}
          </div>

          {/* ── Setpoint ──────────────────────────────────────────────────────
              Read-only display of the commissioned Set Current, with an inline
              editor. The value is stored on devices.set_ain1_raw (migration
              007) as a RAW Ain.1 reading and is also editable from the Edit tab
              — both write the same field through PATCH /api/devices/[deviceId].
              Display is in amps; the input and the alarm comparison are raw. */}
          <div style={{ padding: isMobile ? "12px 14px" : "16px 20px", background: C.pageBg }}>
            <SectionLabel text="Commissioned setpoint" />

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" as const }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 600, color: C.textPrimary }}>
                  Set current
                </div>
                <div style={{ fontSize: 11, color: C.textSecond, marginTop: 2 }}>
                  Rated output current — alarms outside &plusmn;10%
                </div>
              </div>

              {/* Read-only display speaks AMPS. */}
              {!editing && (
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: isMobile ? 13 : 14, fontWeight: 700, color: setAmps !== null ? C.textPrimary : C.textTertiary }}>
                    {setAmps !== null ? `${setAmps} A` : "Not configured"}
                  </span>
                  <button
                    onClick={() => { setInputVal(setAin1Raw !== null ? String(rawToVolts(setAin1Raw)) : ""); setSaveError(null); setEditing(true); }}
                    style={{ fontSize: 11, fontWeight: 600, padding: "4px 10px", borderRadius: 6, border: `1px solid ${C.blueBorder}`, background: C.blueBg, color: C.blueText, cursor: "pointer" }}
                  >
                    {setAin1Raw !== null ? "Edit" : "Configure"}
                  </button>
                </div>
              )}

              {/* The EDITOR speaks VOLTS — the headline figure on the telemetry
                  tile. It is converted to raw millivolts on save, because that is
                  what is stored and what the alarm compares. */}
              {editing && (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input
                    type="number" min="0" max="60" step="0.001" autoFocus
                    value={inputVal}
                    disabled={saving}
                    onChange={(e) => setInputVal(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { const v = parseFloat(inputVal); if (!isNaN(v) && v > 0) saveSetAin1Raw(voltsToRaw(v)); } if (e.key === "Escape") { setEditing(false); setSaveError(null); } }}
                    placeholder="Volts"
                    style={{ width: 110, fontSize: 13, padding: "5px 8px", borderRadius: 6, border: `1px solid ${C.border}`, color: C.textPrimary }}
                  />
                  <span style={{ fontSize: 12, fontWeight: 600, color: C.textSecond }}>V</span>
                  <button
                    disabled={saving}
                    onClick={() => { const v = parseFloat(inputVal); if (!isNaN(v) && v > 0) saveSetAin1Raw(voltsToRaw(v)); }}
                    style={{ fontSize: 11, fontWeight: 600, padding: "5px 10px", borderRadius: 6, border: `1px solid ${C.greenBorder}`, background: C.greenBg, color: C.greenText, cursor: saving ? "wait" : "pointer" }}
                  >
                    {saving ? "Saving…" : "Save"}
                  </button>
                  {setAin1Raw !== null && (
                    <button
                      disabled={saving}
                      onClick={() => saveSetAin1Raw(null)}
                      title="Clear the setpoint and disable deviation alarms"
                      style={{ fontSize: 11, fontWeight: 600, padding: "5px 10px", borderRadius: 6, border: `1px solid ${C.border}`, background: C.white, color: C.textSecond, cursor: saving ? "wait" : "pointer" }}
                    >
                      Clear
                    </button>
                  )}
                  <button
                    disabled={saving}
                    onClick={() => { setEditing(false); setInputVal(""); setSaveError(null); }}
                    style={{ fontSize: 11, fontWeight: 600, padding: "5px 10px", borderRadius: 6, border: `1px solid ${C.border}`, background: C.white, color: C.textSecond, cursor: saving ? "wait" : "pointer" }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* Editing help — spells out that the input is a raw Ain.1 value, and
                converts it to amps live so the engineer can sanity-check it. */}
            {editing && (
              <div style={{ marginTop: 10, fontSize: 11, lineHeight: 1.6, color: C.blueText, background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 6, padding: "8px 10px" }}>
                Enter the <strong>Ain.1 voltage in volts</strong>, not amps — the same
                figure the Telemetry tab shows for <code>ain.1</code> (IO {CURRENT_IO}),
                e.g. <code>0.830</code>, not <code>830</code>.
                {(() => {
                  const volts = parseFloat(inputVal);
                  if (isNaN(volts) || volts <= 0) {
                    return <><br />Current will be calculated automatically once you enter a value.</>;
                  }
                  const raw = voltsToRaw(volts);
                  const a  = rawToAmps(raw, currentDivisor, 1, zeroRaw)!;
                  const lo = rawToAmps(raw * (1 - SETPOINT_TOLERANCE), currentDivisor, 1, zeroRaw)!;
                  const hi = rawToAmps(raw * (1 + SETPOINT_TOLERANCE), currentDivisor, 1, zeroRaw)!;
                  return (
                    <>
                      <br />
                      = <strong>{raw}</strong> raw (mV) = <strong>{a} A</strong>{" "}
                      ({zeroRaw > 0 ? `(raw − ${zeroRaw} idle)` : "raw"} ÷ {currentDivisor}) · alarm band <strong>{lo}–{hi} A</strong>
                    </>
                  );
                })()}
                {ain1Raw !== null && (
                  <>
                    <br />
                    Reading right now: <strong>{rawToVolts(ain1Raw)} V</strong>{" "}
                    ({ain1Raw} raw, {ain1A} A)
                    <button
                      onClick={() => setInputVal(String(rawToVolts(ain1Raw)))}
                      style={{ marginLeft: 8, fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 5, border: `1px solid ${C.blueBorder}`, background: C.white, color: C.blueText, cursor: "pointer" }}
                    >
                      Use current reading
                    </button>
                  </>
                )}
              </div>
            )}

            {saveError && (
              <div style={{ marginTop: 8, fontSize: 11, fontWeight: 600, color: C.redText, background: C.redBg, border: `1px solid ${C.redBorder}`, borderRadius: 6, padding: "6px 10px" }}>
                {saveError}
              </div>
            )}

            {/* Live comparison — only meaningful while the unit is actually running.
                Judged on raw, reported in amps. */}
            {setAin1Raw !== null && isRunning && ain1A !== null && ain1Raw !== null && !isDataBlocked && (
              <div style={{ marginTop: 10 }}>
                <SignalRow
                  label="Current vs setpoint"
                  detail={`Target ${setAmps} A ±10% (${bandLoA}–${bandHiA} A)`}
                  status={
                    withinTolerance
                      ? `${ain1A} A — within ±10%`
                      : `${ain1A} A — ${deviationA} A ${ain1Raw < setAin1Raw ? "under" : "over"}`
                  }
                  ok={withinTolerance}
                  isMobile={isMobile}
                />
              </div>
            )}

            {setAin1Raw === null && !editing && (
              <div style={{ marginTop: 8, fontSize: 11, color: C.textTertiary, lineHeight: 1.5 }}>
                Under/over-current alerts are off until this is set. It is the unit&apos;s
                commissioned Ain.1 voltage — it cannot be derived from telemetry.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}