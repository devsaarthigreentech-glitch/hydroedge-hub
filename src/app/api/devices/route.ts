// import { NextRequest, NextResponse } from 'next/server';
// import { getServerSession } from 'next-auth';
// import { query } from '@/lib/db';

// export async function GET(request: NextRequest) {
//   try {
//     // Check session for role-based filtering
//     let customerIdFromSession: string | null = null;
//     try {
//       const { authOptions } = await import("@/lib/auth");
//       const session = await getServerSession(authOptions);
//       const user = session?.user as any;
//       // If user has a customerId, they're a customer user — restrict devices
//       if (user?.customerId) {
//         customerIdFromSession = user.customerId;
//       }
//     } catch (e) {
//       // Session check failed, continue without filtering
//     }

//     const searchParams = request.nextUrl.searchParams;
//     const customerId = customerIdFromSession || searchParams.get('customer_id');

//     // Read cached last-position columns directly from devices.
//     // These are kept up-to-date by the Python GPS server's save_gps_record() —
//     // no need to LATERAL-join gps_records every time.
//     let sql = `
//       SELECT 
//         d.id, d.imei, d.device_name, d.device_type,
//         d.manufacturer, d.protocol, d.status, d.connection_status,
//         d.customer_id, d.asset_name, d.asset_type,
//         d.sim_number, d.firmware_version, d.tags,
//         d.notes, d.tested, d.name_locked,
//         d.created_at, d.updated_at,
//         d.last_latitude, d.last_longitude, d.last_location_time
//       FROM devices d
//       WHERE d.deleted_at IS NULL
//     `;

//     const params: any[] = [];

//     if (customerId && customerId !== 'all') {
//       sql += ` AND d.customer_id = $1`;
//       params.push(customerId);
//     }

//     sql += ` ORDER BY d.device_name`;

//     const result = await query(sql, params);

//     return NextResponse.json({
//       success: true,
//       data: result.rows,
//       count: result.rowCount,
//     });
//   } catch (error: any) {
//     console.error('Error fetching devices:', error);
//     return NextResponse.json(
//       { success: false, error: 'Failed to fetch devices', message: error.message },
//       { status: 500 }
//     );
//   }
// }
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { query } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    // Check session for role-based filtering
    let customerIdFromSession: string | null = null;
    try {
      const { authOptions } = await import("@/lib/auth");
      const session = await getServerSession(authOptions);
      const user = session?.user as any;
      // If user has a customerId, they're a customer user — restrict devices
      if (user?.customerId) {
        customerIdFromSession = user.customerId;
      }
    } catch (e) {
      // Session check failed, continue without filtering
    }

    const searchParams = request.nextUrl.searchParams;
    const customerId = customerIdFromSession || searchParams.get('customer_id');

    // Read cached last-position columns directly from devices.
    // These are kept up-to-date by the Python GPS server's save_gps_record() —
    // no need to LATERAL-join gps_records every time.
    let sql = `
      SELECT 
        d.id, d.imei, d.device_name, d.device_type,
        d.manufacturer, d.protocol, d.status, d.connection_status,
        d.customer_id, d.asset_name, d.asset_type,
        d.sim_number, d.firmware_version, d.tags,
        d.notes, d.tested, d.name_locked,
        d.created_at, d.updated_at,
        d.last_latitude, d.last_longitude, d.last_location_time,
        d.last_contact_at,
        -- Device clock error measured by the ingest (migration 038), read
        -- through to_jsonb so an unmigrated database returns NULL.
        (to_jsonb(d) ->> 'clock_offset_seconds')::float8 AS clock_offset_seconds,
        -- Edit tab / health panel settings (migrations 006, 007). Without these
        -- the admin UI showed "Not set" / "Not configured" on every fresh load
        -- even when a value was stored, because the row never carried them.
        d.system_voltage, d.set_ain1_raw,
        -- Engine-off Ain.1 baseline (migration 039), same to_jsonb guard.
        (to_jsonb(d) ->> 'ain1_zero_raw')::float8 AS ain1_zero_raw,
        -- Weekly report override (migration 008). Read through to_jsonb so a
        -- database that has not run 008 yet returns 'auto' instead of failing
        -- the whole device list with a missing-column error.
        COALESCE(to_jsonb(d) ->> 'weekly_report', 'auto') AS weekly_report,
        -- Per-device alert switch (migration 020), same to_jsonb guard.
        COALESCE((to_jsonb(d) ->> 'alerts_enabled')::boolean, TRUE) AS alerts_enabled,
        -- Analytics fuel baseline (migration 023), same guard; NULL = default.
        (to_jsonb(d) ->> 'fuel_baseline_kmpl')::numeric AS fuel_baseline_kmpl
      FROM devices d
      WHERE d.deleted_at IS NULL
    `;

    const params: any[] = [];

    if (customerId && customerId !== 'all') {
      sql += ` AND d.customer_id = $1`;
      params.push(customerId);
    }

    sql += ` ORDER BY d.device_name`;

    const result = await query(sql, params);

    return NextResponse.json({
      success: true,
      data: result.rows,
      count: result.rowCount,
    });
  } catch (error: any) {
    console.error('Error fetching devices:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch devices', message: error.message },
      { status: 500 }
    );
  }
}