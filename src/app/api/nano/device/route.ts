// ============================================================================
// API ROUTE: /api/nano/device   (PATCH)
// ----------------------------------------------------------------------------
// Update editable metadata on the shared devices row for a Nano device.
// Whitelisted columns only. Body: { device_id, device_name?, customer_id?,
// asset_name?, asset_type?, sim_number?, status?, tags?, tested?, name_lock? }
//
// Naming follows the same series as every other device (lib/device-naming):
// once a customer, an asset type in the series map and tested=true are all
// set, device_name becomes SGT-<code>-MMYY-#### and is locked. A locked name
// ignores device_name until name_lock is turned off. The list shows a NANO
// tag from devices.protocol, so the name itself carries no Nano marker.
// ============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { seriesNameFor } from '@/lib/device-naming';

const ALLOWED = ['customer_id', 'asset_name', 'asset_type', 'sim_number', 'status', 'tags'];
const STATUSES = ['active', 'inactive', 'suspended', 'maintenance', 'stolen'];

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { device_id, ...fields } = body || {};
    if (!device_id) {
      return NextResponse.json({ success: false, error: 'device_id is required' }, { status: 400 });
    }

    const cur = await query(
      `SELECT customer_id, asset_name, tested, name_locked, device_name
         FROM devices WHERE id = $1 AND deleted_at IS NULL`,
      [device_id]
    );
    if (cur.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Device not found' }, { status: 404 });
    }
    const current = cur.rows[0];

    if ('tested' in fields && typeof fields.tested !== 'boolean') {
      return NextResponse.json({ success: false, error: 'tested must be true or false' }, { status: 400 });
    }
    if ('name_lock' in fields && typeof fields.name_lock !== 'boolean') {
      return NextResponse.json({ success: false, error: 'name_lock must be true or false' }, { status: 400 });
    }
    if ('device_name' in fields && fields.device_name && String(fields.device_name).length > 100) {
      return NextResponse.json({ success: false, error: 'Device name is too long (max 100 characters)' }, { status: 400 });
    }

    const sets: string[] = [];
    const vals: any[] = [];
    let i = 1;

    for (const key of ALLOWED) {
      if (!(key in fields)) continue;
      if (key === 'status' && fields[key] && !STATUSES.includes(fields[key])) {
        return NextResponse.json({ success: false, error: `Invalid status: ${fields[key]}` }, { status: 400 });
      }
      if (key === 'tags') {
        const tags = Array.isArray(fields[key])
          ? fields[key]
          : String(fields[key] || '').split(',').map((s: string) => s.trim()).filter(Boolean);
        sets.push(`tags = $${i++}`);
        vals.push(tags);
      } else {
        sets.push(`${key} = $${i++}`);
        vals.push(fields[key] === '' ? null : fields[key]);
      }
    }

    // ── Naming gate (same rule as /api/devices/[deviceId]) ──
    const blankToNull = (v: any) => (v === '' ? null : v);
    const newName = await seriesNameFor(current, {
      ...current,
      tested: 'tested' in fields ? fields.tested : current.tested,
      customer_id: 'customer_id' in fields ? blankToNull(fields.customer_id) : current.customer_id,
      asset_name: 'asset_name' in fields ? blankToNull(fields.asset_name) : current.asset_name,
    });

    if (newName) {
      // Name, lock and tested in one UPDATE: the number is already drawn.
      sets.push(`device_name = $${i++}`); vals.push(newName);
      sets.push(`name_locked = $${i++}`); vals.push(true);
      sets.push(`tested = $${i++}`); vals.push(true);
    } else {
      // Manual rename only while unlocked; blank falls back to the IMEI.
      if ('device_name' in fields && !current.name_locked) {
        const n = String(fields.device_name ?? '').trim();
        sets.push(`device_name = $${i++}`); vals.push(n || null);
      }
      if ('tested' in fields) { sets.push(`tested = $${i++}`); vals.push(fields.tested); }
      if ('name_lock' in fields) { sets.push(`name_locked = $${i++}`); vals.push(fields.name_lock); }
    }

    if (sets.length === 0) {
      return NextResponse.json({ success: false, error: 'No editable fields provided' }, { status: 400 });
    }

    sets.push('updated_at = now()');
    vals.push(device_id);

    const res = await query(
      `UPDATE devices SET ${sets.join(', ')}
        WHERE id = $${i} AND deleted_at IS NULL
      RETURNING id, device_name, asset_name, asset_type, customer_id, sim_number, status, tags, tested, name_locked`,
      vals
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ success: false, error: 'Device not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: res.rows[0] });
  } catch (error: any) {
    console.error('Error updating nano device:', error);
    return NextResponse.json({ success: false, error: 'Failed to update device', message: error.message }, { status: 500 });
  }
}
