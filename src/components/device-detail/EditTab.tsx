"use client";

import React, { useState } from "react";
import { Device, Customer } from "@/types";
import { THEME } from "@/lib/theme";
import { ASSET_SERIES, getAssetSeries } from "@/lib/asset-series";
import { currentDivisorFor } from "@/lib/dg-metrics";

interface EditTabProps {
  device: Device;
  customers: Customer[];
  onSaved?: (updatedDevice: Device) => void;
  onDeleted?: () => void;
}

const DUMMY_NAME = "SGT-####";

export function EditTab({ device, customers, onSaved, onDeleted }: EditTabProps) {
  const [formData, setFormData] = useState({
    device_name: device.device_name || "",
    device_type: device.device_type,
    asset_name: device.asset_name || "",
    asset_type: device.asset_type || "",
    sim_number: device.sim_number || "",
    system_voltage: device.system_voltage ? String(device.system_voltage) : "",
    // Held in the form as VOLTS (what the user types); converted to raw
    // millivolts on submit, which is how devices.set_ain1_raw stores it.
    set_ain1_volts: device.set_ain1_raw != null ? String(device.set_ain1_raw / 1000) : "",
    // Engine-off Ain.1 baseline, also typed in volts, stored as raw mV.
    ain1_zero_volts: device.ain1_zero_raw != null ? String(device.ain1_zero_raw / 1000) : "",
    weekly_report: device.weekly_report || "auto",
    alerts_enabled: device.alerts_enabled !== false,
    customer_id: device.customer_id || "",
    notes: device.notes || "",
    tested: device.tested || false,
    name_lock: device.name_locked || false,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const series = getAssetSeries(formData.asset_name);
  const showHealthHint = !!series?.healthMonitoring;

  // Auto-naming is ACTIVE (AUTO_NAME_ASSIGNMENT_ENABLED = true in route.ts).
  // Device Name is server-generated and read-only; ticking Tested with a customer
  // and asset type set will assign the name and lock it permanently.
  const nameLocked = !!device.name_locked;
  const hasRealName = !!device.device_name && device.device_name !== DUMMY_NAME;
  const testedGateMet = !!formData.customer_id && !!formData.asset_name;
  const testedDisabled = !testedGateMet;
  // Name Lock only becomes available once the device is marked tested.
  // Lock is a free toggle: untick to make the name editable again.
  const nameLockDisabled = false;

  const inputStyle: React.CSSProperties = {
    width: "100%", background: "white", border: `2px solid ${THEME.border.light}`,
    borderRadius: 10, padding: "12px 16px", color: THEME.text.primary, fontSize: 14,
    fontFamily: "inherit", outline: "none", boxSizing: "border-box",
    transition: "all 0.2s", boxShadow: THEME.shadow.sm,
  };

  const textareaStyle: React.CSSProperties = {
    ...inputStyle,
    resize: "vertical",
    minHeight: 90,
    lineHeight: 1.5,
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 11, color: THEME.text.tertiary, textTransform: "uppercase",
    letterSpacing: 1, display: "block", marginBottom: 8, fontWeight: 600,
  };

  const focusStyle = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    e.currentTarget.style.borderColor = THEME.primary[500];
    e.currentTarget.style.boxShadow = `0 0 0 3px ${THEME.primary[100]}`;
  };
  const blurStyle = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    e.currentTarget.style.borderColor = THEME.border.light;
    e.currentTarget.style.boxShadow = THEME.shadow.sm;
  };

  const handleSave = async () => {
    setError("");
    setSuccess(false);
    if (!nameLocked && !formData.device_name.trim()) {
      setError("Device name cannot be empty"); return;
    }
    setIsSaving(true);
    try {
      const response = await fetch(`/api/devices/${device.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_name: formData.device_name,
          device_type: formData.device_type,
          asset_name: formData.asset_name,
          asset_type: formData.asset_type,
          sim_number: formData.sim_number,
          system_voltage: formData.system_voltage === "" ? null : Number(formData.system_voltage),
          // Volts in the form → raw millivolts on the wire and in the column.
          set_ain1_raw: formData.set_ain1_volts === ""
            ? null
            : parseFloat((Number(formData.set_ain1_volts) * 1000).toFixed(2)),
          // Sent only when edited, so this form keeps saving on a database
          // that has not run migration 039 yet.
          ...(formData.ain1_zero_volts !== (device.ain1_zero_raw != null ? String(device.ain1_zero_raw / 1000) : "")
            ? {
                ain1_zero_raw: formData.ain1_zero_volts === ""
                  ? null
                  : parseFloat((Number(formData.ain1_zero_volts) * 1000).toFixed(2)),
              }
            : {}),
          weekly_report: formData.weekly_report,
          alerts_enabled: formData.alerts_enabled,
          customer_id: formData.customer_id,
          notes: formData.notes,
          tested: formData.tested,
          name_lock: formData.name_lock,
        }),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setSuccess(true);
        // NOTE: route returns the updated row as `data.data`, not `data.device`
        onSaved?.({ ...device, ...formData, ...(data.data || {}) });
        setTimeout(() => setSuccess(false), 3000);
      } else {
        setError(data.error || "Failed to update device");
      }
    } catch (err: any) {
      setError("Network error. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/devices/${device.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      onDeleted?.();
    } catch (err: unknown) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Delete failed" });
      setIsDeleting(false);
    }
  };

  const deleteMatch = deleteConfirmText.trim().toLowerCase() === (device.device_name ?? "").trim().toLowerCase();

  return (
    <div style={{ padding: 24, height: "100%", overflow: "auto", background: THEME.background.secondary }}>

      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: THEME.text.primary, marginBottom: 8 }}>Edit Device</div>
        <div style={{ fontSize: 13, color: THEME.text.secondary }}>Update device information and settings</div>
      </div>

      {/* Form Card */}
      <div style={{ background: "white", borderRadius: 12, border: `2px solid ${THEME.border.light}`, padding: 24, maxWidth: 700, boxShadow: THEME.shadow.sm }}>

        {/* Device Name — free text until locked, then immutable */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Device Name</label>
          <input
            type="text"
            value={formData.device_name}
            disabled={nameLocked}
            onChange={(e) => setFormData({ ...formData, device_name: e.target.value })}
            placeholder="Name this device so you can identify it"
            style={nameLocked
              ? { ...inputStyle, background: THEME.neutral[50], color: THEME.text.tertiary, fontFamily: "JetBrains Mono, monospace", cursor: "not-allowed", opacity: 0.7 }
              : inputStyle}
            onFocus={nameLocked ? undefined : focusStyle}
            onBlur={nameLocked ? undefined : blurStyle}
          />
          <div style={{ fontSize: 11, color: nameLocked ? "#16a34a" : THEME.text.tertiary, marginTop: 6, fontWeight: nameLocked ? 600 : 400 }}>
            {nameLocked
              ? "🔒 Locked. Untick \u201cLock Name\u201d below and save to edit."
              : formData.tested
                ? "\u26a0 Saving with Tested ticked will replace this with the next series name and lock it"
                : "Editable \u2014 rename freely until the device is marked tested"}
          </div>
        </div>

        {/* IMEI (read-only) */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>IMEI</label>
          <input
            type="text"
            value={device.imei}
            disabled
            style={{ ...inputStyle, background: THEME.neutral[50], color: THEME.text.tertiary, fontFamily: "JetBrains Mono, monospace", cursor: "not-allowed", opacity: 0.7 }}
          />
          <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 6 }}>IMEI cannot be changed</div>
        </div>

        {/* Device Type */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Device Type</label>
          <select
            value={formData.device_type || device.device_type}
            onChange={(e) => setFormData({ ...formData, device_type: e.target.value })}
            style={inputStyle as React.CSSProperties}
            onFocus={focusStyle}
            onBlur={blurStyle}
          >
            <option value="FMB150">FMB150</option>
            <option value="FMB120">FMB120</option>
            <option value="FMC650">FMC650</option>
            <option value="FMB920">FMB920</option>
            <option value="FMB140">FMB140</option>
          </select>
        </div>

        {/* ── Asset Type dropdown ── */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Asset Type</label>
          <select
            value={formData.asset_name}
            onChange={(e) => setFormData({ ...formData, asset_name: e.target.value })}
            style={{
              ...inputStyle as React.CSSProperties,
              color: formData.asset_name ? THEME.text.primary : THEME.text.tertiary,
              cursor: "pointer",
            }}
            onFocus={focusStyle}
            onBlur={blurStyle}
          >
            <option value="">— Select asset type —</option>
            {ASSET_SERIES.map((a) => (
              <option key={a.value} value={a.value}>{a.label}</option>
            ))}
          </select>

          {/* DG hint */}
          {showHealthHint && (
            <div style={{
              marginTop: 8, padding: "8px 12px", borderRadius: 8,
              background: "#eff6ff", border: "1px solid #bfdbfe",
              fontSize: 12, color: "#1d4ed8", fontWeight: 600,
              display: "flex", alignItems: "center", gap: 6,
            }}>
              <span>⚡</span>
              {series?.brand} system health monitoring will be enabled for this device
            </div>
          )}
        </div>

        {/* ── Asset Type Series — free text: the asset this unit sits on ── */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Asset Type Series</label>
          <input
            type="text"
            value={formData.asset_type}
            onChange={(e) => setFormData({ ...formData, asset_type: e.target.value })}
            placeholder="Which asset is this device installed on?"
            style={inputStyle}
            onFocus={focusStyle}
            onBlur={blurStyle}
          />
        </div>

        {/* SIM Number */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>SIM Number</label>
          <input
            type="text"
            value={formData.sim_number}
            onChange={(e) => setFormData({ ...formData, sim_number: e.target.value })}
            placeholder="Enter SIM number (optional)"
            style={inputStyle}
            onFocus={focusStyle}
            onBlur={blurStyle}
          />
        </div>

        {/* Weekly report — whether this device appears in the customer's Monday email */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Weekly Report</label>
          <select
            value={formData.weekly_report}
            onChange={(e) => setFormData({ ...formData, weekly_report: e.target.value as "auto" | "always" | "never" })}
            style={{ ...inputStyle as React.CSSProperties, cursor: "pointer" }}
            onFocus={focusStyle}
            onBlur={blurStyle}
          >
            <option value="auto">Auto — include when operational</option>
            <option value="always">Always include</option>
            <option value="never">Never include</option>
          </select>
          <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 6, lineHeight: 1.5 }}>
            {formData.weekly_report === "auto" && (
              <>
                Included when the device is <strong>active</strong>, <strong>commissioned</strong> (tested
                or carrying a series name) and has <strong>reported within 30 days</strong>. Assigned but
                uninstalled units are left out automatically.
              </>
            )}
            {formData.weekly_report === "always" && (
              <>Always listed in the weekly report, even with no data — shown as "no data received".</>
            )}
            {formData.weekly_report === "never" && (
              <>Left out of the weekly report regardless of activity. Alerts are unaffected.</>
            )}
          </div>
        </div>

        {/* Alert emails — off for decommissioned / not-yet-installed units */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Alert Emails</label>
          <div style={{ display: "flex", gap: 8 }}>
            {[
              { on: true,  text: "On — monitor this device" },
              { on: false, text: "Off — decommissioned / not installed" },
            ].map((opt) => {
              const selected = formData.alerts_enabled === opt.on;
              const color = opt.on ? "#16a34a" : "#dc2626";
              return (
                <button
                  key={String(opt.on)}
                  type="button"
                  onClick={() => setFormData({ ...formData, alerts_enabled: opt.on })}
                  style={{
                    flex: 1, padding: "10px 12px", borderRadius: 10, fontSize: 12, fontWeight: 700,
                    fontFamily: "inherit", cursor: "pointer",
                    background: selected ? color : "white",
                    color: selected ? "white" : THEME.text.secondary,
                    border: `2px solid ${selected ? color : THEME.border.light}`,
                  }}
                >
                  {opt.text}
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 11, color: formData.alerts_enabled ? THEME.text.tertiary : "#dc2626", marginTop: 6, lineHeight: 1.5 }}>
            {formData.alerts_enabled ? (
              <>Faults on this device go into the customer&apos;s daily summary and the support digest.</>
            ) : (
              <>
                This device is <strong>skipped by the alert scan</strong> — no customer summary, support
                digest or urgent email will mention it, including &ldquo;no data received&rdquo;. Its open
                faults are closed when you save. Turn it back on once the unit is installed.
              </>
            )}
          </div>
        </div>

        {/* System Voltage — drives the external-power alarm threshold */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>System Voltage</label>
          <select
            value={formData.system_voltage}
            onChange={(e) => setFormData({ ...formData, system_voltage: e.target.value })}
            style={{ ...inputStyle as React.CSSProperties, cursor: "pointer" }}
            onFocus={focusStyle}
            onBlur={blurStyle}
          >
            <option value="">— Not set —</option>
            <option value="12">12 V</option>
            <option value="24">24 V</option>
          </select>
          <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 6, lineHeight: 1.5 }}>
            {formData.system_voltage === "12" && (
              <>Sends an immediate alert when external power drops below <strong>8 V</strong>.</>
            )}
            {formData.system_voltage === "24" && (
              <>Sends an immediate alert when external power drops below <strong>20 V</strong>.</>
            )}
            {!formData.system_voltage && (
              <>
                Low-voltage alerts are <strong>off</strong> for this device. The threshold
                depends on the vehicle — 8 V on a 12 V system, 20 V on a 24 V one — so it
                cannot be checked until this is set.
              </>
            )}
          </div>
        </div>

        {/* Set point — stored as the RAW Ain.1 value, drives the ±10% deviation
            alarm. Raw rather than amps so the threshold survives a correction to
            the amps divisor (47 FMC650, 83 FMB150, 214 FMB120) — see migration 007. */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Set Point — Ain.1 Voltage (V)</label>
          <input
            type="number"
            min="0"
            max="60"
            step="0.001"
            value={formData.set_ain1_volts}
            onChange={(e) => setFormData({ ...formData, set_ain1_volts: e.target.value })}
            placeholder="Ain.1 voltage, e.g. 0.830 (leave empty if not commissioned)"
            style={inputStyle}
            onFocus={focusStyle}
            onBlur={blurStyle}
          />
          <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 6, lineHeight: 1.5 }}>
            {formData.set_ain1_volts ? (
              (() => {
                // Display-only conversion. The stored value and the alarm
                // comparison both stay in raw millivolts.
                const divisor = currentDivisorFor(formData.device_type);
                const volts = Number(formData.set_ain1_volts);
                const raw = volts * 1000;
                const amps = (raw / divisor).toFixed(1);
                const lo = ((raw * 0.9) / divisor).toFixed(1);
                const hi = ((raw * 1.1) / divisor).toFixed(1);
                return (
                  <>
                    <strong>{volts} V</strong> = <strong>{raw.toFixed(0)}</strong> raw (mV)
                    ÷ {divisor} = <strong>{amps} A</strong>. Alerts fire when measured
                    current leaves <strong>{lo}–{hi} A</strong> while the unit is running
                    (±10%).
                  </>
                );
              })()
            ) : (
              <>
                Under/over-current alerts are <strong>off</strong> for this device. Enter
                the <strong>Ain.1 voltage in volts</strong> (not amps) taken at
                commissioning — the same figure the Telemetry tab shows for{" "}
                <code>ain.1</code>, e.g. <code>0.830</code> rather than <code>830</code>.
                Current is calculated from it automatically.
              </>
            )}
          </div>
        </div>

        {/* Engine-off baseline — devices.ain1_zero_raw (migration 039). The raw
            Ain.1 the unit reads with Din.1 OFF; it is treated as 0 A. Only sent
            when changed, so saving other fields works before 039 is applied. */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Engine-off Baseline — Ain.1 Voltage (V)</label>
          <input
            type="number"
            min="0"
            max="60"
            step="0.001"
            value={formData.ain1_zero_volts}
            onChange={(e) => setFormData({ ...formData, ain1_zero_volts: e.target.value })}
            placeholder="Ain.1 voltage with the engine off, e.g. 0.217 (leave empty for none)"
            style={inputStyle}
            onFocus={focusStyle}
            onBlur={blurStyle}
          />
          <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 6, lineHeight: 1.5 }}>
            {formData.ain1_zero_volts && Number(formData.ain1_zero_volts) > 0 ? (
              <>
                <strong>{Number(formData.ain1_zero_volts)} V</strong> ={" "}
                {(Number(formData.ain1_zero_volts) * 1000 / currentDivisorFor(formData.device_type)).toFixed(2)} A
                is read as <strong>0 A</strong>. Every current figure, the 2 A
                running test and the &ldquo;current while OFF&rdquo; alert use Ain.1 minus this.
              </>
            ) : (
              <>
                Use when the current sensor never reads 0 with the engine off. Enter the
                lowest <code>ain.1</code> voltage the unit shows while Din.1 is OFF.
              </>
            )}
          </div>
        </div>

        {/* Assigned Customer */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Assigned Customer</label>
          <select
            value={formData.customer_id || ""}
            onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
            style={{ ...inputStyle as React.CSSProperties, cursor: "pointer" }}
            onFocus={focusStyle}
            onBlur={blurStyle}
          >
            <option value="">— Unassigned —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {"— ".repeat(c.hierarchy_level)}{c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Tested — prerequisite for locking the name */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: testedDisabled ? "not-allowed" : "pointer" }}>
            <input
              type="checkbox"
              checked={formData.tested}
              disabled={testedDisabled}
              onChange={(e) => setFormData({
                ...formData,
                tested: e.target.checked,
                // A device can't be locked without being tested.
                name_lock: e.target.checked ? formData.name_lock : false,
              })}
              style={{ width: 18, height: 18, cursor: testedDisabled ? "not-allowed" : "pointer" }}
            />
            <span style={{ fontSize: 13, fontWeight: 600, color: THEME.text.primary }}>Tested</span>
          </label>

          {!testedGateMet ? (
            <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 6 }}>
              Select a customer and asset type before marking as tested
            </div>
          ) : formData.tested ? (
            <div style={{ fontSize: 11, color: "#16a34a", marginTop: 6, fontWeight: 600 }}>
              ✓ Marked as tested
            </div>
          ) : (
            <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 6 }}>
              Mark this once the device has been bench-tested
            </div>
          )}
        </div>

        {/* Name Lock — enabled only after Tested; assigns + locks the name */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: nameLockDisabled ? "not-allowed" : "pointer", opacity: nameLockDisabled ? 0.5 : 1 }}>
            <input
              type="checkbox"
              checked={formData.name_lock}
              disabled={nameLockDisabled}
              onChange={(e) => setFormData({ ...formData, name_lock: e.target.checked })}
              style={{ width: 18, height: 18, cursor: nameLockDisabled ? "not-allowed" : "pointer" }}
            />
            <span style={{ fontSize: 13, fontWeight: 600, color: THEME.text.primary }}>
              Lock Name {nameLocked && <span style={{ color: "#16a34a" }}>🔒</span>}
            </span>
          </label>

          {nameLocked ? (
            <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 6 }}>
              Untick and save to unlock the name for editing
            </div>
          ) : (
            <div style={{ fontSize: 11, color: THEME.text.tertiary, marginTop: 6 }}>
              Freezes the current name as-is. Ticking Tested locks it automatically.
            </div>
          )}
        </div>

        {/* Notes */}
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Notes</label>
          <textarea
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Internal notes about this device (optional)"
            rows={3}
            style={textareaStyle}
            onFocus={focusStyle}
            onBlur={blurStyle}
          />
        </div>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: 12, marginTop: 32, paddingTop: 20, borderTop: `2px solid ${THEME.border.light}` }}>
          <button
            onClick={handleSave}
            disabled={isSaving}
            style={{
              background: THEME.primary[500], color: "white", border: "none", borderRadius: 10,
              padding: "12px 28px", fontWeight: 700, fontSize: 13,
              cursor: isSaving ? "not-allowed" : "pointer", fontFamily: "inherit",
              transition: "all 0.2s", boxShadow: THEME.shadow.md, opacity: isSaving ? 0.7 : 1,
            }}
            onMouseEnter={(e) => { if (!isSaving) { e.currentTarget.style.background = THEME.primary[600]; e.currentTarget.style.transform = "translateY(-2px)"; } }}
            onMouseLeave={(e) => { e.currentTarget.style.background = THEME.primary[500]; e.currentTarget.style.transform = "translateY(0)"; }}
          >
            {isSaving ? "SAVING..." : "💾 SAVE CHANGES"}
          </button>

          <button
            onClick={() => { setShowDeleteConfirm(true); setDeleteConfirmText(""); }}
            style={{
              background: "white", color: "#ef4444", border: "2px solid #ef4444", borderRadius: 10,
              padding: "12px 28px", fontWeight: 700, fontSize: 13, cursor: "pointer",
              fontFamily: "inherit", transition: "all 0.2s", boxShadow: THEME.shadow.sm,
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "#ef4444"; e.currentTarget.style.color = "white"; e.currentTarget.style.transform = "translateY(-2px)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "white"; e.currentTarget.style.color = "#ef4444"; e.currentTarget.style.transform = "translateY(0)"; }}
          >
            🗑️ DELETE DEVICE
          </button>
        </div>
      </div>

      {/* Success toast */}
      {success && (
        <div style={{ position: "fixed", top: 20, right: 20, padding: 16, background: "#d1fae5", border: "2px solid #10b981", borderRadius: 12, color: "#047857", fontSize: 14, fontWeight: 600, boxShadow: THEME.shadow.lg, zIndex: 999, maxWidth: 400, display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 20 }}>✅</span>
          <span>Device updated successfully!</span>
        </div>
      )}

      {/* Error toast */}
      {error && (
        <div style={{ position: "fixed", top: 20, right: 20, padding: 16, background: "#fee", border: "2px solid #ef4444", borderRadius: 12, color: "#dc2626", fontSize: 14, fontWeight: 600, boxShadow: THEME.shadow.lg, zIndex: 999, maxWidth: 400, display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 20 }}>⚠️</span>
          <span>{error}</span>
        </div>
      )}

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div
          style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}
          onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmText(""); }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ background: "white", borderRadius: 16, width: "100%", maxWidth: 480, boxShadow: "0 25px 80px rgba(0,0,0,0.4)", overflow: "hidden" }}>

            {/* Red header */}
            <div style={{ background: "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)", padding: "24px 32px", display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ width: 48, height: 48, borderRadius: 12, background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>🗑️</div>
              <div>
                <div style={{ fontSize: 20, fontWeight: 800, color: "white" }}>Permanent Deletion</div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.8)", marginTop: 2 }}>This action is irreversible</div>
              </div>
            </div>

            <div style={{ padding: "24px 32px" }}>
              {/* Warning box */}
              <div style={{ background: "#fef2f2", border: "2px solid #fecaca", borderRadius: 12, padding: 16, marginBottom: 20 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#991b1b", marginBottom: 8 }}>⚠️ All data will be permanently lost</div>
                <div style={{ fontSize: 13, color: "#7f1d1d", lineHeight: 1.6 }}>
                  Deleting <strong style={{ color: "#dc2626" }}>{device.device_name}</strong> (IMEI: <code style={{ background: "#fee2e2", padding: "2px 6px", borderRadius: 4, fontSize: 12, fontFamily: "JetBrains Mono, monospace" }}>{device.imei}</code>) will permanently remove all GPS history, telemetry, analytics, and configuration.
                </div>
              </div>

              {/* Type to confirm */}
              <div style={{ marginBottom: 24 }}>
                <label style={{ fontSize: 13, color: THEME.text.primary, display: "block", marginBottom: 10, fontWeight: 600 }}>
                  Type <span style={{ background: "#fee2e2", color: "#dc2626", padding: "2px 8px", borderRadius: 6, fontWeight: 800, fontFamily: "JetBrains Mono, monospace", fontSize: 13 }}>{device.device_name}</span> to confirm:
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={`Type "${device.device_name}" here`}
                  autoFocus
                  style={{ width: "100%", background: deleteMatch ? "#f0fdf4" : "white", border: `2px solid ${deleteMatch ? "#22c55e" : "#e5e7eb"}`, borderRadius: 10, padding: "12px 16px", color: THEME.text.primary, fontSize: 14, fontFamily: "JetBrains Mono, monospace", outline: "none", boxSizing: "border-box", transition: "all 0.2s" }}
                />
                {deleteConfirmText.length > 0 && !deleteMatch && (
                  <div style={{ fontSize: 12, color: "#ef4444", marginTop: 6, fontWeight: 500 }}>Name does not match</div>
                )}
                {deleteMatch && (
                  <div style={{ fontSize: 12, color: "#16a34a", marginTop: 6, fontWeight: 600 }}>✓ Name confirmed</div>
                )}
              </div>

              {message?.type === "error" && (
                <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: 12, marginBottom: 16, fontSize: 13, color: "#dc2626" }}>{message.text}</div>
              )}

              <div style={{ display: "flex", gap: 12 }}>
                <button
                  onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmText(""); }}
                  style={{ flex: 1, background: THEME.neutral[100], color: THEME.text.primary, border: "none", borderRadius: 10, padding: "14px 24px", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = THEME.neutral[200]; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = THEME.neutral[100]; }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={!deleteMatch || isDeleting}
                  style={{ flex: 1, background: deleteMatch ? "#dc2626" : "#f3f4f6", color: deleteMatch ? "white" : "#9ca3af", border: "none", borderRadius: 10, padding: "14px 24px", fontWeight: 700, fontSize: 14, cursor: deleteMatch && !isDeleting ? "pointer" : "not-allowed", fontFamily: "inherit", transition: "all 0.2s", opacity: isDeleting ? 0.7 : 1 }}
                  onMouseEnter={(e) => { if (deleteMatch && !isDeleting) { e.currentTarget.style.background = "#b91c1c"; e.currentTarget.style.transform = "translateY(-1px)"; } }}
                  onMouseLeave={(e) => { if (deleteMatch) { e.currentTarget.style.background = "#dc2626"; e.currentTarget.style.transform = "translateY(0)"; } }}
                >
                  {isDeleting ? "DELETING..." : "DELETE PERMANENTLY"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}