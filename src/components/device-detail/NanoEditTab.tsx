"use client";

import React, { useState } from "react";
import { Device, Customer } from "@/types";
import { THEME } from "@/lib/theme";
import { ASSET_SERIES, getAssetSeries } from "@/lib/asset-series";

const STATUSES = ["active", "inactive", "suspended", "maintenance", "stolen"];

export function NanoEditTab({
  device,
  customers = [],
  onSaved,
}: {
  device: Device;
  customers?: Customer[];
  onSaved?: (updated: Partial<Device>) => void;
}) {
  const [form, setForm] = useState({
    device_name: device.device_name || "",
    customer_id: device.customer_id || "",
    asset_name: device.asset_name || "",
    asset_type: device.asset_type || "",
    sim_number: device.sim_number || "",
    status: device.status || "active",
    tags: (device.tags || []).join(", "),
    tested: !!device.tested,
    name_lock: !!device.name_locked,
  });
  // Lock state as stored, so the name field follows a save without a reload.
  const [nameLocked, setNameLocked] = useState(!!device.name_locked);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const set = (k: string, v: string | boolean) => { setForm((p) => ({ ...p, [k]: v })); setMsg(null); };

  // Same naming rule as every other device (lib/device-naming): customer +
  // asset type + Tested assigns SGT-<code>-MMYY-#### and locks it.
  const series = getAssetSeries(form.asset_name);
  const testedGateMet = !!form.customer_id && !!form.asset_name;
  // A Nano unit saved before this change may hold free text in asset_name;
  // keep it selectable so opening the tab does not silently clear it.
  const legacyAsset = form.asset_name && !series ? form.asset_name : null;

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      const res = await fetch("/api/nano/device", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: device.id, ...form }),
      });
      const data = await res.json();
      if (data.success) {
        const row = data.data || {};
        const assigned = row.device_name && row.device_name !== form.device_name;
        setForm((p) => ({
          ...p,
          device_name: row.device_name || "",
          tested: !!row.tested,
          name_lock: !!row.name_locked,
        }));
        setNameLocked(!!row.name_locked);
        setMsg({ ok: true, text: assigned && row.name_locked ? `Saved. Named ${row.device_name}.` : "Saved." });
        onSaved?.(row);
      } else {
        setMsg({ ok: false, text: data.error || "Save failed" });
      }
    } catch {
      setMsg({ ok: false, text: "Network error" });
    } finally {
      setSaving(false);
    }
  };

  const label: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: THEME.text.tertiary, marginBottom: 6, display: "block" };
  const input: React.CSSProperties = {
    width: "100%", boxSizing: "border-box", padding: "10px 12px", fontSize: 13,
    border: `2px solid ${THEME.border.light}`, borderRadius: 8, color: THEME.text.primary,
    background: "white", outline: "none", fontFamily: "inherit",
  };
  const field = (l: string, node: React.ReactNode, hint?: string) => (
    <div style={{ marginBottom: 18 }}>
      <label style={label}>{l}</label>
      {node}
      {hint && <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 5 }}>{hint}</div>}
    </div>
  );

  return (
    <div style={{ padding: 24, height: "100%", overflow: "auto", background: THEME.background.secondary }}>
      <div style={{ maxWidth: 640, margin: "0 auto" }}>
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: THEME.text.primary, marginBottom: 4 }}>Edit Device</div>
          <div style={{ fontSize: 13, color: THEME.text.secondary }}>Metadata for this Nano unit. IMEI and protocol are fixed.</div>
        </div>

        {/* Read-only identity */}
        <div style={{ background: "white", border: `2px solid ${THEME.border.light}`, borderRadius: 12, padding: 16, marginBottom: 20, boxShadow: THEME.shadow.sm, display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 11, color: THEME.text.tertiary }}>IMEI</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: THEME.text.primary, fontFamily: "JetBrains Mono, monospace" }}>{device.imei}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: THEME.text.tertiary }}>Protocol</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#7c3aed" }}>NANO · GreenVision</div>
          </div>
          {device.firmware_version && (
            <div>
              <div style={{ fontSize: 11, color: THEME.text.tertiary }}>Firmware</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: THEME.text.primary }}>{device.firmware_version}</div>
            </div>
          )}
        </div>

        {/* Editable form */}
        <div style={{ background: "white", border: `2px solid ${THEME.border.light}`, borderRadius: 12, padding: 20, boxShadow: THEME.shadow.sm }}>
          {field("Device Name",
            <input
              style={nameLocked ? { ...input, background: THEME.neutral[50], color: THEME.text.tertiary, fontFamily: "JetBrains Mono, monospace", cursor: "not-allowed" } : input}
              value={form.device_name}
              disabled={nameLocked}
              onChange={(e) => set("device_name", e.target.value)}
              placeholder="Name this device so you can identify it"
            />,
            nameLocked
              ? "🔒 Locked. Untick “Lock Name” below and save to edit."
              : form.tested
                ? "⚠ Saving with Tested ticked replaces this with the next series name (SGT-XX-MMYY-####) and locks it."
                : "Editable until the device is marked tested. Blank falls back to the IMEI."
          )}

          {field("Customer",
            <select style={{ ...input, cursor: "pointer" }} value={form.customer_id} onChange={(e) => set("customer_id", e.target.value)}>
              <option value="">— Unassigned —</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company_name ? ` — ${c.company_name}` : ""}</option>)}
            </select>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            {field("Asset Type",
              <select style={{ ...input, cursor: "pointer" }} value={form.asset_name} onChange={(e) => set("asset_name", e.target.value)}>
                <option value="">— Select asset type —</option>
                {ASSET_SERIES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                {legacyAsset && <option value={legacyAsset}>{legacyAsset} (old value, no series)</option>}
              </select>,
              series ? `Names in the ${series.code} series.` : legacyAsset ? "Pick a type from the list to give this unit a series name." : undefined
            )}
            {field("Asset Type Series", <input style={input} value={form.asset_type} onChange={(e) => set("asset_type", e.target.value)} placeholder="Which asset is this device installed on?" />)}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            {field("SIM Number", <input style={input} value={form.sim_number} onChange={(e) => set("sim_number", e.target.value)} placeholder="ICCID / MSISDN" />)}
            {field("Status",
              <select style={{ ...input, cursor: "pointer" }} value={form.status} onChange={(e) => set("status", e.target.value)}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
          </div>

          {field("Tags", <input style={input} value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="comma, separated, tags" />, "Comma-separated.")}

          {/* Tested — with a customer and asset type, assigns and locks the series name */}
          <div style={{ marginBottom: 18 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: testedGateMet ? "pointer" : "not-allowed" }}>
              <input
                type="checkbox"
                checked={form.tested}
                disabled={!testedGateMet}
                onChange={(e) => { set("tested", e.target.checked); if (!e.target.checked) set("name_lock", false); }}
                style={{ width: 18, height: 18 }}
              />
              <span style={{ fontSize: 13, fontWeight: 600, color: THEME.text.primary }}>Tested</span>
            </label>
            <div style={{ fontSize: 11, color: form.tested ? "#16a34a" : THEME.text.tertiary, marginTop: 5, fontWeight: form.tested ? 600 : 400 }}>
              {!testedGateMet ? "Select a customer and asset type before marking as tested"
                : form.tested ? "✓ Marked as tested" : "Mark this once the unit has been bench-tested"}
            </div>
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
              <input type="checkbox" checked={form.name_lock} onChange={(e) => set("name_lock", e.target.checked)} style={{ width: 18, height: 18 }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: THEME.text.primary }}>
                Lock Name {nameLocked && <span style={{ color: "#16a34a" }}>🔒</span>}
              </span>
            </label>
            <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 5 }}>
              {nameLocked ? "Untick and save to unlock the name for editing" : "Freezes the current name as-is. Ticking Tested locks it automatically."}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 8 }}>
            <button onClick={save} disabled={saving}
              style={{ background: THEME.primary[500], color: "white", border: "none", borderRadius: 10, padding: "11px 28px", fontWeight: 700, fontSize: 14, cursor: saving ? "not-allowed" : "pointer", fontFamily: "inherit", boxShadow: THEME.shadow.md, opacity: saving ? 0.7 : 1 }}>
              {saving ? "Saving…" : "Save Changes"}
            </button>
            {msg && (
              <span style={{ fontSize: 13, fontWeight: 600, color: msg.ok ? THEME.status.success : "#dc2626" }}>
                {msg.ok ? "✓ " : "⚠️ "}{msg.text}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}