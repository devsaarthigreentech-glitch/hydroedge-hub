"use client";

import React, { useState } from "react";
import { Device, DeviceTab, Customer, Command } from "@/types";
import { Icons } from "@/components/ui/Icons";
import { InfoTab } from "../device-detail/InfoTab";
import { EditTab } from "../device-detail/EditTab";
import { TelemetryTab } from "../device-detail/TelemetryTab";
import { TelemetryGraphTab } from "../device-detail/TelemetryGraphTab";
import { CommandsTab } from "../device-detail/CommandsTab";
import { LogsTab } from "../device-detail/LogsTab";
import { timeAgo } from "@/lib/utils";
import { MapTab } from "../device-detail/MapTab";
import { AnalyticsTab } from "../device-detail/AnalyticsTab";
import { DgTwinTab } from "../device-detail/DgTwinTab";
import { TeltonikaConfigurator } from "../device-detail/TeltonikaConfigurator";
import { getAllowedTabs } from "@/lib/tab-permissions";
import { useIsMobile } from "@/hooks/useIsMobile";
import { NanoDeviceDetail } from "./NanoDeviceDetail";

interface DeviceDetailProps {
  device: Device;
  onClose: () => void;
  customers: Customer[];
  telemetry: any[];
  commands: Command[];
  lastUpdate?: string;
  onSendCommand: (command: string) => void;
  onDeviceDeleted: () => void;
  onDeviceUpdated: (device: Device) => void;
  customerType?: string;
}

export function DeviceDetail({
  device,
  onClose,
  customers,
  telemetry,
  commands,
  lastUpdate,
  onSendCommand,
  onDeviceDeleted,
  onDeviceUpdated,
  customerType,
}: DeviceDetailProps) {
  const [selectedTab, setSelectedTab] = useState<DeviceTab>("telemetry");
  const isMobile = useIsMobile();

  const customer = customers.find((c) => c.id === device.customer_id);
  const isOnline = device.connection_status === "online";

  // ── "Last seen" must come from the SERVER clock ──────────────────────────
  // last_location_time is the timestamp INSIDE the AVL record — i.e. the
  // device's own RTC. Units with an unsynced clock report wildly wrong dates
  // (e.g. IMEI 352592579879552 streams live data stamped Aug 2024), which made
  // actively-connected devices display as "last seen 702d ago".
  // last_contact_at is stamped with NOW() by the ingest service on every packet.
  // Falls back to last_location_time for rows predating that column.
  const lastContact = device.last_contact_at || device.last_location_time;

  // Surface a bad device clock instead of letting it silently confuse things.
  // clock_offset_seconds is the ingest's own measurement of server clock minus
  // device clock. Without it the error is guessed from last_contact_at minus
  // last_location_time, which is really "time since the last correctly stamped
  // record": a unit back after 96 days with a 2015 clock showed "96d". The
  // guess is kept only for rows the ingest has not measured yet.
  const DAY_MS = 24 * 60 * 60 * 1000;
  const measuredOffset = device.clock_offset_seconds;
  const clockDriftMs =
    measuredOffset != null
      ? Number(measuredOffset) * 1000
      : device.last_contact_at && device.last_location_time
        ? new Date(device.last_contact_at).getTime() -
          new Date(device.last_location_time).getTime()
        : 0;
  const hasClockDrift = Math.abs(clockDriftMs) > DAY_MS;
  const driftDays = Math.round(Math.abs(clockDriftMs) / DAY_MS);
  // More than five years behind is not drift: the clock was never set (a unit
  // that powers up with no GPS fix and a flat backup battery starts at 2015).
  const clockUnset = measuredOffset != null && clockDriftMs > 5 * 365 * DAY_MS;
  const deviceClockDate =
    clockUnset && device.last_contact_at
      ? new Date(new Date(device.last_contact_at).getTime() - clockDriftMs)
          .toISOString()
          .slice(0, 10)
      : null;
  const clockChipLabel = clockUnset
    ? "CLOCK NOT SET"
    : driftDays >= 730
      ? `CLOCK OFF ${Math.round(driftDays / 365)}y`
      : `CLOCK OFF ${driftDays}d`;
  const clockChipTitle = clockUnset
    ? `Device clock is not set${deviceClockDate ? `: at last contact it read ${deviceClockDate}` : ""}, about ${Math.round(driftDays / 365)} years behind. This happens when the unit powers up without a GPS fix and its backup battery is flat. Records are stored under the server's time until it gets a fix.`
    : `Device clock is off by about ${driftDays} days. Telemetry timestamps come from the device, so stored records carry the wrong date. Last contact shown is from the server clock.`;

  const tabs = [
    { key: "info" as DeviceTab, label: "INFO", icon: Icons.Info },
    { key: "edit" as DeviceTab, label: "EDIT", icon: Icons.Edit },
    { key: "telemetry" as DeviceTab, label: "TELEMETRY", icon: Icons.Telemetry },
    // The digital twin draws a genset and its GreenX unit, so DGs only.
    ...(device.asset_name === "DG" ? [{ key: "twin" as DeviceTab, label: "TWIN", icon: Icons.Telemetry }] : []),
    { key: "graphs" as DeviceTab, label: "GRAPHS", icon: Icons.TrendingUp },
    { key: "analytics" as DeviceTab, label: "ANALYTICS", icon: Icons.TrendingUp },
    { key: "commands" as DeviceTab, label: "COMMANDS", icon: Icons.Commands },
    { key: "config" as DeviceTab, label: "CONFIG", icon: Icons.Commands },
    { key: "logs" as DeviceTab, label: "LOGS & MESSAGES", icon: Icons.Logs },
    { key: "map" as DeviceTab, label: "MAP", icon: Icons.MapPin },
  ];

  const visibleTabs = customerType
    ? tabs.filter((tab) => getAllowedTabs(customerType).includes(tab.key))
    : tabs;

  if (device.protocol === "nano") {
    return <NanoDeviceDetail device={device} onClose={onClose} customers={customers} customerType={customerType} />;
  }

  const clockDriftChip = hasClockDrift ? (
    <span
      title={clockChipTitle}
      style={{
        fontSize: 9,
        fontWeight: 700,
        color: "#fbbf24",
        background: "rgba(251,191,36,0.12)",
        border: "1px solid rgba(251,191,36,0.3)",
        padding: "1px 6px",
        borderRadius: 4,
        whiteSpace: "nowrap",
        cursor: "help",
      }}
    >
      ⚠ {clockChipLabel}
    </span>
  ) : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>

      {/* ── Device Header ── */}
      {isMobile ? (
        /* ── MOBILE HEADER: compact card ── */
        <div
          style={{
            background: "#242424",
            borderBottom: "1px solid #333",
            borderLeft: `4px solid ${isOnline ? "#00c853" : "#525252"}`,
            padding: "12px 14px",
            flexShrink: 0,
          }}
        >
          {/* Row 1: back + status dot + name */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <button
              onClick={onClose}
              style={{
                background: "#333",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
                padding: 6,
                display: "flex",
                borderRadius: 6,
                flexShrink: 0,
              }}
            >
              <Icons.Close />
            </button>
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: isOnline ? "#00c853" : "#525252",
                boxShadow: isOnline ? "0 0 8px rgba(0,200,83,0.5)" : "none",
                flexShrink: 0,
              }}
            />
            <div
              style={{
                fontWeight: 700,
                fontSize: 14,
                color: "#f1f5f9",
                flex: 1,
                lineHeight: 1.3,
                // Allow wrapping instead of truncating — names are important
                wordBreak: "break-word",
              }}
            >
              {device.device_name}
            </div>
          </div>

          {/* Row 2: IMEI */}
          <div
            style={{
              fontSize: 11,
              color: "#6b7280",
              fontFamily: "monospace",
              marginLeft: 52, // align under the name (button 32 + gap 10 + dot 10)
              marginBottom: 6,
            }}
          >
            {device.imei}
          </div>

          {/* Row 3: type badge + last seen */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginLeft: 52,
              flexWrap: "wrap",
            }}
          >
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#00e676",
                background: "rgba(0,230,118,0.1)",
                border: "1px solid rgba(0,230,118,0.2)",
                padding: "2px 8px",
                borderRadius: 4,
              }}
            >
              {device.manufacturer} {device.device_type}
            </span>
            <span style={{ fontSize: 10, color: "#6b7280" }}>
              ⏱ {timeAgo(lastContact)}
            </span>
            {clockDriftChip}
          </div>
        </div>
      ) : (
        /* ── DESKTOP HEADER: horizontal layout ── */
        <div
          style={{
            background: "#242424",
            borderBottom: "1px solid #333",
            borderLeft: `4px solid ${isOnline ? "#00c853" : "#525252"}`,
            padding: "12px 20px",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: "#94a3b8",
              cursor: "pointer",
              padding: 4,
              display: "flex",
            }}
          >
            <Icons.Close />
          </button>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              background: "#2a2a2a",
              border: "1px solid #3a3a3a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icons.Devices />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "#f1f5f9" }}>
              {device.device_name}
            </div>
            <div style={{ fontSize: 11, color: "#6b7280", fontFamily: "monospace" }}>
              ▫ {device.imei}
            </div>
          </div>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              background: isOnline ? "#00c853" : "#424242",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: isOnline ? "0 0 12px rgba(0, 200, 83, 0.4)" : "none",
            }}
          >
            <Icons.Power />
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "#00e676" }}>
              {device.manufacturer} {device.device_type}
            </div>
            <div style={{ fontSize: 10, color: "#6b7280", display: "flex", alignItems: "center", gap: 6, justifyContent: "flex-end" }}>
              <span>⏱ {timeAgo(lastContact)} · FW {device.firmware_version}</span>
              {clockDriftChip}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              gap: 10,
              fontSize: 11,
              color: "#525252",
              borderLeft: "1px solid #333",
              paddingLeft: 16,
              marginLeft: 8,
            }}
          >
            <span>▣ 0</span>
            <span>⚡ 0</span>
            <span>⚙ 0</span>
            <span>⊞ 0</span>
          </div>
        </div>
      )}

      {/* ── Tab Bar — horizontally scrollable ── */}
      <div
        style={{
          display: "flex",
          background: "#1e1e1e",
          borderBottom: "1px solid #333",
          overflowX: "auto",
          overflowY: "hidden",
          flexShrink: 0,
          WebkitOverflowScrolling: "touch" as any,
          // Hide scrollbar but keep scrollable
          scrollbarWidth: "none" as any,
          msOverflowStyle: "none" as any,
        }}
      >
        {visibleTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setSelectedTab(tab.key)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: isMobile ? 4 : 6,
              padding: isMobile ? "10px 12px" : "10px 18px",
              border: "none",
              cursor: "pointer",
              background: selectedTab === tab.key ? "#2a2a2a" : "transparent",
              color: selectedTab === tab.key ? "#f1f5f9" : "#6b7280",
              borderBottom:
                selectedTab === tab.key
                  ? "2px solid #00e676"
                  : "2px solid transparent",
              fontSize: isMobile ? 10 : 11,
              fontWeight: 600,
              letterSpacing: 0.5,
              fontFamily: "inherit",
              whiteSpace: "nowrap",
              flexShrink: 0,
              transition: "all 0.15s",
            }}
            onMouseEnter={(e) => {
              if (selectedTab !== tab.key)
                e.currentTarget.style.color = "#d4d4d8";
            }}
            onMouseLeave={(e) => {
              if (selectedTab !== tab.key)
                e.currentTarget.style.color = "#6b7280";
            }}
          >
            {/* Hide tab icons on mobile to save space */}
            {!isMobile && <tab.icon />}
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab Content ── */}
      <div style={{ flex: 1, overflow: "auto", WebkitOverflowScrolling: "touch" as any }}>
        {selectedTab === "info" && (
          <InfoTab device={device} customer={customer} />
        )}
        {selectedTab === "edit" && (
          <EditTab
            device={device}
            customers={customers}
            onSaved={(updatedDevice) => {
              onDeviceUpdated?.(updatedDevice);
            }}
            onDeleted={() => {
              onClose();
              onDeviceDeleted?.();
            }}
          />
        )}
        {selectedTab === "telemetry" && (
          <TelemetryTab
            telemetry={telemetry}
            lastUpdate={lastUpdate}
            device={device}
            customerType={customerType}
          />
        )}
        {selectedTab === "graphs" && <TelemetryGraphTab device={device} />}
        {selectedTab === "twin" && <DgTwinTab device={device} telemetry={telemetry} />}
        {selectedTab === "analytics" && (
          <AnalyticsTab device={device} onSaved={(updatedDevice) => onDeviceUpdated?.(updatedDevice)} />
        )}
        {selectedTab === "commands" && <CommandsTab device={device} />}
        {selectedTab === "config" && <TeltonikaConfigurator device={device} />}
        {selectedTab === "map" && <MapTab device={device} />}
        {selectedTab === "logs" && <LogsTab device={device} />}
      </div>

      {/* Hide scrollbar via inline style tag */}
      <style>{`
        div::-webkit-scrollbar { height: 0; width: 0; }
      `}</style>
    </div>
  );
}