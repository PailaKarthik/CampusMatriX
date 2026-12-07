const fields = ['top_left_lat', 'top_left_lng', 'bottom_right_lat', 'bottom_right_lng'];

function parseCampusBounds(input) {
  const values = fields.map((field) => input[field]);
  if (values.every((value) => value === undefined || value === null || value === '')) return null;
  const [north, west, south, east] = values.map((value) =>
    (typeof value === 'number' || (typeof value === 'string' && value.trim())) ? Number(value) : NaN
  );
  if (![north, west, south, east].every(Number.isFinite) ||
      north > 90 || south < -90 || east > 180 || west < -180 ||
      north - south < 0.00000001 || east - west < 0.00000001) {
    const error = new Error('Enter four valid coordinates. The top-left corner must be north and west of the bottom-right corner.');
    error.status = 400;
    throw error;
  }
  return Object.fromEntries(fields.map((field, index) => [field, [north, west, south, east][index]]));
}

function parseOrientationDeg(input) {
  const raw = input?.orientation_deg ?? input?.orientationDeg ?? input?.bearing;
  if (raw === undefined || raw === null || raw === '') return 0;
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    const error = new Error('Campus orientation must be a number of degrees (0-359).');
    error.status = 400;
    throw error;
  }
  return ((Math.round(value) % 360) + 360) % 360;
}

module.exports = { parseCampusBounds, parseOrientationDeg };
