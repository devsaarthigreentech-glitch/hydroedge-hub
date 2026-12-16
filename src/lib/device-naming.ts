// ============================================================================
// DEVICE SERIES NAMING — server side, shared by every device edit route
// ============================================================================
//
// A device is named SGT-<code>-MMYY-#### once it has a customer, an asset type
// (devices.asset_name) in the map below, and tested=true. The name is locked at
// the same moment it is drawn. Teltonika units are saved through
// /api/devices/[deviceId], Nano units through /api/nano/device; both call
// seriesNameFor() so the two lines share one numbering.
//
// src/lib/asset-series.ts is the client-side mirror for dropdowns: if a series
// is added or renamed here, update it there too.

import { query } from "@/lib/db";

// ── Auto-naming series switch ───────────────────────────────────────────
// TRUE  = Tested-gated auto-naming/locking is ACTIVE. device_name is
//         server-generated as SGT-XX-MMYY-#### once a device has a customer,
//         an asset type, and tested=true — then permanently locked.
//         Any device_name sent by the client is ignored.
// FALSE = manual naming; device_name accepted from the client, gate never fires.
//
// If ever set back to false and then true again, re-run reenable_autonaming.sql
// first: existing names must be locked and the sequences advanced past any
// manually-assigned numbers, or devices will be silently renamed.
// Sequences were last set 2026-07-25: GD=24, GX=30 (next are 0025 / 0031).
export const AUTO_NAME_ASSIGNMENT_ENABLED = true;

// Fixed, hard-coded whitelist — never built from user input.
export const ASSET_CODE_MAP: Record<string, { code: string; sequence: string }> = {
    EOW: { code: "GD", sequence: "device_seq_gd" },
    DG: { code: "GX", sequence: "device_seq_gx" },
    Marine: { code: "GM", sequence: "device_seq_mr" },
    Industrial: { code: "GI", sequence: "device_seq_in" },
};

// A name already drawn from a series. Free-text placeholders (Device-123456,
// "bench unit 3", etc.) do not match and stay eligible for assignment.
export const SERIES_NAME_RE = /^SGT-G[DXMI]-\d{4}-\d+$/;

export interface NamingState {
    name_locked: boolean;
    device_name: string | null;
    tested: boolean;
    customer_id: string | null;
    asset_name: string | null;
}

/**
 * The series name to assign on this save, or null when the gate does not fire.
 * Draws a number from the sequence, so call it only when the caller will also
 * write the name and lock it in the same UPDATE: nextval() is not rolled back,
 * and a device left "assigned but unlocked" would burn a number on every save.
 */
export async function seriesNameFor(current: NamingState, effective: NamingState): Promise<string | null> {
    if (!AUTO_NAME_ASSIGNMENT_ENABLED) return null;
    if (current.name_locked) return null;
    // A device that already carries a series name is never renumbered, even
    // if it is unlocked and re-saved with tested still ticked.
    if (SERIES_NAME_RE.test(current.device_name || "")) return null;
    if (effective.tested !== true || !effective.customer_id || !effective.asset_name) return null;
    const series = ASSET_CODE_MAP[effective.asset_name];
    if (!series) return null;

    const seqRes = await query(`SELECT nextval('${series.sequence}') AS n`);
    const num = seqRes.rows[0].n as number;

    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yy = String(now.getFullYear()).slice(-2);
    return `SGT-${series.code}-${mm}${yy}-${String(num).padStart(4, "0")}`;
}
