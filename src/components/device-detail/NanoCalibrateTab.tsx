"use client";

// Calibration (NanoV3 firmware 3.0.7+): turn meter / clamp readings into the
// settings that make the unit read true, and send them.
//   Battery: shown = GPIO2 mV x 10 x P-3026 + P-5031 (P-5031 is new in 3.0.7).
//            Least-squares fit of meter V against shown V gives k, b; then
//            P-3026' = k * P-3026, P-5031' = k * P-5031 + b.
//   Current: shown A = (GPIO1 mV - P-4063) / P-4062. mV = P-4063 + shown * P-4062;
//            fit mV against clamp A: slope = P-4062', intercept = P-4063'.
//   Box:     DAC code = P-810 + (P-809 - P-810) * A / P-803, or the nominal
//            1.6 V + 0.1 V/A on 3.3 V when unset. Fit clamp = p * setpoint + q
//            over running points; P-810' = z - m q / p, slope m / p.
// Same maths as the standalone pages in NanoV3 docs/qc/*_calibration_calculator.html.

import React, { useState, useEffect, useCallback } from "react";
import { Device } from "@/types";
import { useIsMobile } from "@/hooks/useIsMobile";

const C = {
  bg: "#181818", card: "#1e1e1e", border: "#2a2a2a", field: "#111",
  text: "#e2e8f0", dim: "#6b7280", faint: "#525252",
  accent: "#7c3aed", green: "#00c853", red: "#f87171", amber: "#fbbf24", blue: "#60a5fa",
};
const PIDS = ["P-3026", "P-5031", "P-4063", "P-4062", "P-803", "P-809", "P-810", "P-104"];
const NOM_Z = (1600 / 3300) * 4095, NOM_M = (100 / 3300) * 4095;

type Row = [string, string];
type Result = { values: Array<[string, string]>; table: Array<[number, number, number | null]>; heads: string[]; notes: string[]; ok: boolean } | null;

const num = (v: any) => { const t = String(v ?? "").trim().replace(",", "."); return t === "" ? NaN : Number(t); };
const pts = (rows: Row[]) => rows.map(([a, b]) => [num(a), num(b)]).filter(([a, b]) => isFinite(a) && isFinite(b)) as number[][];
const spread = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
function lsq(p: number[][]) {
  const n = p.length, mx = p.reduce((t, q) => t + q[0], 0) / n, my = p.reduce((t, q) => t + q[1], 0) / n;
  let sxx = 0, sxy = 0;
  for (const [x, y] of p) { sxx += (x - mx) ** 2; sxy += (x - mx) * (y - my); }
  if (sxx === 0) return null;
  const k = sxy / sxx;
  return { k, c: my - k * mx };
}

function battery(C0: number, O0: number, rows: Row[]): Result | string {
  if (!(C0 > 0)) return "Enter the P-3026 the unit had while measuring.";
  if (!isFinite(O0)) return "Enter the P-5031 the unit had (0 if never set).";
  const p = pts(rows);
  if (p.length < 2) return "Enter at least two readings, 2 V or more apart (e.g. 24 and 27 V).";
  if (spread(p.map((q) => q[0])) < 1) return "Meter readings are too close together: spread them at least 2 V.";
  const f = lsq(p.map(([V, S]) => [S, V]));
  if (!f || !(f.k > 0)) return "The shown values don't rise with the meter. Check the columns.";
  const rc = Math.round(f.k * C0 * 1000) / 1000, ro = Math.round((f.k * O0 + f.c) * 100) / 100;
  const table = p.map(([V, S]) => [V, S, rc * ((S - O0) / C0) + ro] as [number, number, number]);
  const worst = Math.max(...table.map((t) => Math.abs((t[2] as number) - t[0])));
  const notes: string[] = [];
  if (ro < -60 || ro > 60) notes.push("P-5031 is outside -60..60, which the unit rejects. Retake the readings.");
  if (rc > 100) notes.push("P-3026 is above 100, which the unit rejects.");
  if (worst > 0.3) notes.push(`The points don't sit on one line (worst ${worst.toFixed(2)} V). Retake any unsettled reading.`);
  if (Math.abs(f.k - 1) < 0.08 && Math.abs(f.c) < 2) notes.push("This board reads in proportion: P-3026 alone would do, but these values also work.");
  const ok = worst <= 0.3 && ro >= -60 && ro <= 60 && rc <= 100;
  if (!notes.length) notes.push(`Fits every reading within ${worst.toFixed(2)} V.`);
  return { values: [["P-5031", ro.toFixed(2)], ["P-3026", rc.toFixed(3)]], table, heads: ["Meter V", "Shows now", "Will show"], notes, ok };
}

function reading(Z: number, G: number, rows: Row[]): Result | string {
  if (!(Z > 0) || !(G > 0)) return "Enter the P-4063 and P-4062 the unit has now.";
  const p = pts(rows);
  if (p.length < 2) return "Enter at least two readings: one at 0 A, one or more running.";
  if (spread(p.map((q) => q[0])) < 2) return "Spread the readings a few amps apart, e.g. 0, 3 and 10 A.";
  const used = p.map(([I, S]) => [I, Z + Math.max(S, 0) * G]);
  const f = lsq(used);
  if (!f || !(f.k > 0)) return "The shown values don't rise with the clamp. Check the columns.";
  const nz = Math.round(f.c), ng = Math.round(f.k * 10) / 10;
  const table = used.map(([I, mv], i) => [I, p[i][1], Math.max(0, (mv - nz) / ng)] as [number, number, number]);
  const worst = Math.max(...table.map((t) => Math.abs((t[2] as number) - t[0])));
  const notes: string[] = [];
  if (p.some(([I, S]) => S <= 0 && I > 0.3)) notes.push("A running reading shows 0: zero far too high or sensor not connected. Fix that first.");
  if (nz < 0 || nz > 3100) notes.push("P-4063 is outside 0..3100, which the unit rejects.");
  const z = table.find((t) => t[0] === 0);
  if (z && (z[2] as number) >= 0.2) notes.push(`At 0 A it will still show ${(z[2] as number).toFixed(2)} A, above the 0.2 A Plant Producing threshold.`);
  if (worst > 0.3) notes.push(`No single line fits every reading (worst ${worst.toFixed(2)} A): the ESP ADC. These values split the error.`);
  const ok = worst <= 0.3 && nz >= 0 && nz <= 3100;
  if (!notes.length) notes.push(`Fits every reading within ${worst.toFixed(2)} A.`);
  return { values: [["P-4063", String(nz)], ["P-4062", ng.toFixed(1)]], table, heads: ["Clamp A", "Shows now", "Will show"], notes, ok };
}

function box(mx: number, o810: number, o809: number, rows: Row[]): Result | string {
  if (!(mx > 0)) return "Enter P-803 (20 if never changed).";
  const custom = o810 > 0 && o809 > o810;
  const z = custom ? o810 : NOM_Z, m = custom ? (o809 - o810) / mx : NOM_M;
  const p = pts(rows), run = p.filter((q) => q[0] >= 1);
  if (run.length < 2) return "Enter at least two running readings (setpoint 1 A or more).";
  if (spread(run.map((q) => q[0])) < 2) return "Spread the setpoints further apart, e.g. 3 and 10 A.";
  const f = lsq(run);
  if (!f || !(f.k > 0)) return "The clamp doesn't rise with the setpoint: check the box follows at all (manual-mode part, alternator wire).";
  const nz = z - (m * f.c) / f.k, nm = m / f.k;
  let max = mx, fs = nz + nm * max;
  const notes: string[] = [];
  if (fs > 4095) { max = Math.floor((4095 - nz) / nm); fs = nz + nm * max; notes.push(`P-809 would pass 4095 at ${mx} A, so P-803 is lowered to ${max} A.`); }
  if (nz < 0) notes.push("P-810 comes out below 0. Check the readings.");
  const table = p.map(([a, I]) => [a, I, a < 1 ? null : a + (I - (f.k * a + f.c))] as [number, number, number | null]);
  const worst = Math.max(...table.filter((t) => t[2] !== null).map((t) => Math.abs((t[2] as number) - t[0])));
  if (worst > 0.3) notes.push(`The box doesn't follow a straight line (worst ${worst.toFixed(2)} A).`);
  notes.push("Afterwards check 0 A: the box must still go to about 0.");
  return { values: [["P-803", String(max)], ["P-810", String(Math.round(nz))], ["P-809", String(Math.round(fs))]], table, heads: ["Setpoint A", "Clamp now", "Clamp after"], notes, ok: worst <= 0.3 && nz >= 0 };
}

export function NanoCalibrateTab({ device }: { device: Device }) {
  const isMobile = useIsMobile();
  const [cur, setCur] = useState<Record<string, string>>({});
  const [live, setLive] = useState<Record<string, any>>({});
  const [liveAt, setLiveAt] = useState<string | null>(null);
  const [fw, setFw] = useState<string | null>(null);

  const [bC, setBC] = useState(""); const [bO, setBO] = useState("");
  const [bRows, setBRows] = useState<Row[]>([["24", ""], ["25", ""], ["26", ""], ["27", ""]]);
  const [cZ, setCZ] = useState(""); const [cG, setCG] = useState("");
  const [cRows, setCRows] = useState<Row[]>([["0", ""], ["3", ""], ["10", ""]]);
  const [xM, setXM] = useState(""); const [x810, setX810] = useState(""); const [x809, setX809] = useState("");
  const [xRows, setXRows] = useState<Row[]>([["3", ""], ["10", ""], ["16", ""]]);

  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState<Record<string, string>>({});

  // Seed with what the device last confirmed (else registry default).
  const loadParams = useCallback(async () => {
    try {
      const d = await (await fetch(`/api/nano/paramvalues?device_id=${device.id}&pids=${PIDS.join(",")}`)).json();
      if (!d.success) return;
      const v: Record<string, string> = {};
      for (const p of PIDS) { const x = d.data[p]?.current ?? d.data[p]?.default; v[p] = x == null ? "" : String(x); }
      setCur(v);
      return v;
    } catch { return undefined; }
  }, [device.id]);

  useEffect(() => {
    loadParams().then((v) => {
      if (!v) return;
      setBC(v["P-3026"] || "1"); setBO(v["P-5031"] || "0");
      setCZ(v["P-4063"] || "2450"); setCG(v["P-4062"] || "45");
      setXM(v["P-803"] || "20"); setX810(v["P-810"] || ""); setX809(v["P-809"] || "");
    });
  }, [loadParams]);

  const fetchLive = useCallback(async () => {
    try {
      const d = await (await fetch(`/api/nano/live?device_id=${device.id}`)).json();
      if (!d.success) return;
      const by: Record<string, any> = {};
      (d.data.measured || []).forEach((m: any) => (by[m.pid] = m.value));
      setLive(by);
      setLiveAt(d.data.state?.last_ts_utc || d.data.state?.updated_at || null);
      const f = by["P-104"] ?? d.data.state?.raw_d?.fw ?? null;
      if (f) setFw(String(f));
    } catch { /* next poll */ }
  }, [device.id]);
  useEffect(() => { fetchLive(); const i = setInterval(fetchLive, 10000); return () => clearInterval(i); }, [fetchLive]);

  const firmware = fw || cur["P-104"] || null;
  const fwOld = !!firmware && /^\d+\.\d+\.\d+/.test(firmware) && (() => {
    const [a, b, c] = firmware.split(".").map((x) => parseInt(x, 10));
    return a < 3 || (a === 3 && (b < 0 || (b === 0 && c < 7)));
  })();

  const cmd = async (verb: string, pid?: string, value?: string) => {
    const res = await fetch("/api/nano/command", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: device.id, verb, pid, value, confirm: verb === "reboot" ? true : undefined }),
    });
    const d = await res.json();
    if (!d.success) throw new Error(`${pid || verb}: ${d.error || "command failed"}`);
  };

  const send = async (key: string, values: Array<[string, string]>) => {
    const list = values.map(([p, v]) => `${p} = ${v}`).join(", ");
    if (!window.confirm(`Send ${list} to ${(device as any).imei || device.id}, in that order, then restart the unit?`)) return;
    setBusy(key); setSent((s) => ({ ...s, [key]: "" }));
    try {
      for (const [p, v] of values) await cmd("set", p, v);
      await cmd("reboot");
      setSent((s) => ({ ...s, [key]: `Sent ${list} and a restart. Check the readings again once the unit is back online.` }));
      setTimeout(loadParams, 15000);
    } catch (e: any) {
      setSent((s) => ({ ...s, [key]: `Failed: ${e.message || "network error"}` }));
    } finally { setBusy(null); }
  };

  const field = { background: C.field, border: `1px solid ${C.border}`, borderRadius: 6, padding: "8px 10px", color: C.text, fontSize: 13, fontFamily: "inherit", outline: "none", width: "100%" } as const;
  const btn = { fontSize: 12, fontWeight: 700, padding: "8px 14px", borderRadius: 6, border: `1px solid ${C.border}`, background: "#262626", color: C.text, cursor: "pointer" } as const;
  const liveVal = (pid: string) => (live[pid] == null || live[pid] === "" ? null : Number(live[pid]));

  const inp = (label: string, value: string, set: (v: string) => void, hint?: string) => (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, color: C.dim, flex: 1, minWidth: 120 }}>
      {label}{hint ? <span style={{ color: C.faint }}>{hint}</span> : null}
      <input inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} style={field} />
    </label>
  );

  const rowsUi = (rows: Row[], set: (r: Row[]) => void, heads: [string, string], livePid?: string) => (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 6, fontSize: 11, color: C.dim, marginBottom: 4 }}>
        <span>{heads[0]}</span><span>{heads[1]}</span><span />
      </div>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 6, marginBottom: 6 }}>
          <input inputMode="decimal" value={r[0]} onChange={(e) => set(rows.map((x, j) => (j === i ? [e.target.value, x[1]] : x)))} style={field} aria-label={heads[0]} />
          <div style={{ display: "flex", gap: 4 }}>
            <input inputMode="decimal" value={r[1]} onChange={(e) => set(rows.map((x, j) => (j === i ? [x[0], e.target.value] : x)))} style={field} aria-label={heads[1]} />
            {livePid ? (
              <button type="button" style={{ ...btn, padding: "6px 8px", fontSize: 11 }} disabled={liveVal(livePid) === null}
                title={`Fill with the latest ${livePid}`}
                onClick={() => { const v = liveVal(livePid); if (v !== null) set(rows.map((x, j) => (j === i ? [x[0], String(v)] : x))); }}>live</button>
            ) : null}
          </div>
          <button type="button" style={{ ...btn, padding: "6px 10px" }} aria-label="Remove reading" onClick={() => set(rows.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" style={btn} onClick={() => set([...rows, ["", ""]])}>Add a reading</button>
    </div>
  );

  const out = (k: string, r: Result | string) => {
    if (typeof r === "string") return <div style={{ fontSize: 12, color: C.amber, marginTop: 8 }}>{r}</div>;
    if (!r) return null;
    return (
      <div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
          {r.values.map(([p, v], i) => (
            <div key={p} style={{ background: "#0d2a1a", border: `1px solid ${C.green}55`, borderRadius: 8, padding: "8px 14px" }}>
              <div style={{ fontSize: 11, color: C.dim }}>{i === 0 ? "Set first" : "Then"} · {p}</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: C.green, fontVariantNumeric: "tabular-nums" }}>{v}</div>
              <div style={{ fontSize: 10, color: C.faint }}>now {cur[p] || "–"}</div>
            </div>
          ))}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", fontSize: 12, fontVariantNumeric: "tabular-nums" }}>
            <thead><tr>{[...r.heads, "Error"].map((h) => <th key={h} style={{ textAlign: "left", color: C.dim, fontWeight: 500, padding: "3px 12px 3px 0" }}>{h}</th>)}</tr></thead>
            <tbody>{r.table.map((t, i) => (
              <tr key={i}>
                <td style={{ padding: "3px 12px 3px 0" }}>{t[0].toFixed(2)}</td>
                <td style={{ padding: "3px 12px 3px 0" }}>{t[1].toFixed(2)}</td>
                <td style={{ padding: "3px 12px 3px 0" }}>{t[2] === null ? "check" : t[2].toFixed(2)}</td>
                <td style={{ padding: "3px 12px 3px 0", color: t[2] !== null && Math.abs(t[2] - t[0]) > 0.3 ? C.amber : C.dim }}>{t[2] === null ? "" : `${t[2] - t[0] >= 0 ? "+" : ""}${(t[2] - t[0]).toFixed(2)}`}</td>
              </tr>))}</tbody>
          </table>
        </div>
        <div style={{ fontSize: 12, color: r.ok ? C.green : C.amber, margin: "8px 0" }}>{r.notes.join(" ")}</div>
        <button type="button" onClick={() => send(k, r.values)} disabled={!!busy || (k === "batt" && fwOld)}
          style={{ ...btn, background: C.accent, borderColor: C.accent, opacity: busy || (k === "batt" && fwOld) ? 0.5 : 1 }}>
          {busy === k ? "Sending…" : "Send to unit and restart"}
        </button>
        {sent[k] ? <div style={{ fontSize: 12, color: /^Failed/.test(sent[k]) ? C.red : C.dim, marginTop: 6 }}>{sent[k]}</div> : null}
      </div>
    );
  };

  const card = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, marginBottom: 18 } as const;
  const cols = { display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0,1fr) minmax(0,1fr)", gap: 18 } as const;
  const liveTxt = (pid: string, unit: string) => (liveVal(pid) === null ? "not reporting" : `${liveVal(pid)} ${unit}`);

  return (
    <div style={{ background: C.bg, color: C.text, minHeight: 520, padding: isMobile ? 14 : 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6, flexWrap: "wrap" }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>Calibration</span>
        <span style={{ fontSize: 12, padding: "3px 10px", borderRadius: 20, background: `${fwOld ? C.amber : C.dim}22`, color: fwOld ? C.amber : C.dim, fontFamily: "monospace" }}>
          firmware {firmware || "unknown"}
        </span>
        <span style={{ fontSize: 12, color: C.dim }}>
          live: {liveTxt("P-4093", "V")} · {liveTxt("P-4075", "A")} · set {liveTxt("P-802", "A")}{liveAt ? ` · ${new Date(liveAt).toLocaleTimeString()}` : ""}
        </span>
      </div>
      <div style={{ fontSize: 11, color: C.dim, marginBottom: 16, maxWidth: 820 }}>
        Enter meter or clamp readings; each section works out the settings and can send them. Wait one full report interval at each reading
        (P-4075 is an average) or press <b>live</b> after a fresh frame. Every send sets the values in order, then restarts the unit.
      </div>

      <div style={card}>
        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Battery voltage · P-3026 / P-5031</div>
        <div style={{ fontSize: 11, color: C.dim, marginBottom: 10 }}>Meter at the input terminals at 3-4 supply voltages (24-27 V). Needs firmware 3.0.7 or later for P-5031.</div>
        {fwOld ? <div style={{ fontSize: 12, color: C.amber, marginBottom: 10 }}>This unit reports firmware {firmware}: update it to 3.0.7 first (Firmware tab), or P-5031 will be refused.</div> : null}
        <div style={cols}>
          <div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
              {inp("P-3026 while measuring", bC, setBC)}
              {inp("P-5031 while measuring", bO, setBO)}
            </div>
            {rowsUi(bRows, setBRows, ["Meter (V)", "Shown P-4093 (V)"], "P-4093")}
          </div>
          {out("batt", battery(num(bC), num(bO), bRows))}
        </div>
      </div>

      <div style={card}>
        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Current reading · P-4063 / P-4062</div>
        <div style={{ fontSize: 11, color: C.dim, marginBottom: 10 }}>Clamp on the cell cable: one reading with the plant stopped (0 A) and two or more running (e.g. 3, 10, 16 A).</div>
        <div style={cols}>
          <div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
              {inp("P-4063 now (mV)", cZ, setCZ)}
              {inp("P-4062 now (mV/A)", cG, setCG)}
            </div>
            {rowsUi(cRows, setCRows, ["Clamp (A)", "Shown P-4075 (A)"], "P-4075")}
          </div>
          {out("cur", reading(num(cZ), num(cG), cRows))}
        </div>
      </div>

      <div style={card}>
        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Box follows the setpoint · P-803 / P-810 / P-809</div>
        <div style={{ fontSize: 11, color: C.dim, marginBottom: 10 }}>Do this after the current reading is right. Clamp at setpoints of 3 A and above; 0 A rows are shown but not used.</div>
        <div style={cols}>
          <div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
              {inp("P-803 (max A)", xM, setXM)}
              {inp("P-810 now", x810, setX810, "empty = default")}
              {inp("P-809 now", x809, setX809, "empty = default")}
            </div>
            {rowsUi(xRows, setXRows, ["Setpoint P-802 (A)", "Clamp (A)"])}
          </div>
          {out("box", box(num(xM), num(x810), num(x809), xRows))}
        </div>
      </div>
    </div>
  );
}
