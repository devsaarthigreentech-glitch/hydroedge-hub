-- ============================================================================
-- 039_device_ain1_zero.sql
-- ----------------------------------------------------------------------------
-- devices.ain1_zero_raw: the RAW Ain.1 reading (millivolts) this unit shows
-- with the engine OFF (Din.1 = 0). It is treated as zero current: every amps
-- figure is (Ain.1 - ain1_zero_raw) / divisor, floored at 0.
--
-- Why: some current sensors sit at a standing offset instead of 0 V when no
-- current flows. SGT-GD-0126-0014 (FMB150, IMEI 353201355667400) reads a flat
-- 217 raw = 2.61 A whenever Din.1 is 0 (every such record over the 30 days to
-- 2026-12-18 was 217-218 apart from a few spikes). Because that is above the 2 A
-- "running" threshold, the health panel raised "Abnormal: current detected but
-- engine is OFF" around the clock and analytics counted idle time as load.
--
-- NULL (the default) means no offset, so every other device is unchanged.
-- The setpoint (set_ain1_raw) stays a raw reading and is compared raw against
-- raw, so this changes what is displayed and the 2 A thresholds, not the ±10%
-- setpoint band.
--
-- Settable per device on the Edit tab. Safe to run more than once.
-- ============================================================================

ALTER TABLE devices ADD COLUMN IF NOT EXISTS ain1_zero_raw NUMERIC;

COMMENT ON COLUMN devices.ain1_zero_raw IS
  'Raw Ain.1 (mV) read with the engine off; subtracted before converting to amps. NULL = no offset.';

UPDATE devices
   SET ain1_zero_raw = 217
 WHERE imei = '353201355667400'
   AND ain1_zero_raw IS NULL;
