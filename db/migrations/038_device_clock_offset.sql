-- ============================================================================
-- 038_device_clock_offset.sql
-- ----------------------------------------------------------------------------
-- devices.clock_offset_seconds: server clock minus the device's own clock, in
-- seconds, as last measured by the Teltonika ingest (sgt-v8-prod.py).
--
-- A unit that boots with no GNSS fix and a dead backup battery starts its
-- clock at 2015-01-01 and stamps every record from there. The ingest now
-- stores such records under their estimated true time, so the stored
-- timestamps no longer reveal the fault; this column keeps it visible. The
-- admin panel shows a "CLOCK NOT SET" / "CLOCK OFF" chip from it.
--
--   ~0            clock is right (the normal case)
--   ~377,000,000  clock reads 2015 while the server reads late 2026
--   NULL          never measured (no contact since the ingest was updated)
--
-- The ingest checks for this column at start-up and only writes it if it is
-- there, so run this BEFORE restarting the ingest with the new script.
--
-- Safe to run more than once.
-- ============================================================================

ALTER TABLE devices ADD COLUMN IF NOT EXISTS clock_offset_seconds BIGINT;

COMMENT ON COLUMN devices.clock_offset_seconds IS
  'Server clock minus device RTC in seconds, last measured by the Teltonika ingest. Near 0 when the clock is right; hundreds of millions when the unit booted with an unset clock (2015). NULL = not measured yet.';

-- Backfill: devices whose most recent contact delivered unset-clock records
-- (stamped before 2020) get the offset of the newest such record, so the chip
-- is right before the unit next connects. Devices with a sane clock are left
-- NULL until the ingest measures them.
UPDATE devices d
SET clock_offset_seconds = EXTRACT(EPOCH FROM (g.server_timestamp - g."timestamp"))::bigint
FROM (
  SELECT DISTINCT ON (device_id) device_id, "timestamp", server_timestamp
  FROM gps_records
  WHERE "timestamp" < '2020-01-01'
  ORDER BY device_id, server_timestamp DESC, "timestamp" DESC
) g
WHERE g.device_id = d.id
  AND d.clock_offset_seconds IS NULL
  AND d.last_contact_at IS NOT NULL
  AND g.server_timestamp >= d.last_contact_at - INTERVAL '10 minutes';
