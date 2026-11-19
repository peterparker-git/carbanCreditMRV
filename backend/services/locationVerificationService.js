import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point, polygon } from '@turf/helpers';

/**
 * Validate that a GeoJSON Polygon boundary is structurally valid.
 * GeoJSON Polygon specification:
 * - type: "Polygon"
 * - coordinates: Array of LinearRings (arrays of [longitude, latitude] positions)
 * - Each linear ring must have >= 4 positions
 * - First and last position of each ring must be identical
 * - Longitude must be [-180, 180], Latitude [-90, 90]
 *
 * @param {Object|null|undefined} boundary - The GeoJSON boundary object
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateBoundary(boundary) {
  if (boundary === undefined || boundary === null) {
    return { valid: true };
  }

  if (typeof boundary !== 'object' || Array.isArray(boundary)) {
    return { valid: false, error: 'Boundary must be a valid GeoJSON object' };
  }

  if (boundary.type !== 'Polygon') {
    return { valid: false, error: 'Boundary type must be "Polygon"' };
  }

  if (!Array.isArray(boundary.coordinates) || boundary.coordinates.length === 0) {
    return { valid: false, error: 'Boundary coordinates must be a non-empty array of linear rings' };
  }

  for (let r = 0; r < boundary.coordinates.length; r++) {
    const ring = boundary.coordinates[r];
    if (!Array.isArray(ring) || ring.length < 4) {
      return {
        valid: false,
        error: `Polygon linear ring at index ${r} must contain at least 4 coordinate positions`
      };
    }

    for (let p = 0; p < ring.length; p++) {
      const pos = ring[p];
      if (!Array.isArray(pos) || pos.length < 2) {
        return {
          valid: false,
          error: `Coordinate position at ring ${r}, index ${p} must be a [longitude, latitude] array`
        };
      }

      const [lng, lat] = pos;
      if (typeof lng !== 'number' || isNaN(lng) || typeof lat !== 'number' || isNaN(lat)) {
        return {
          valid: false,
          error: `Coordinate at ring ${r}, index ${p} contains non-numeric values: [${lng}, ${lat}]`
        };
      }

      if (lng < -180 || lng > 180) {
        return {
          valid: false,
          error: `Longitude ${lng} at ring ${r}, index ${p} is outside valid range [-180, 180]`
        };
      }

      if (lat < -90 || lat > 90) {
        return {
          valid: false,
          error: `Latitude ${lat} at ring ${r}, index ${p} is outside valid range [-90, 90]`
        };
      }
    }

    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      return {
        valid: false,
        error: `Polygon linear ring at index ${r} must be closed (first coordinate [${first}] must match last coordinate [${last}])`
      };
    }
  }

  return { valid: true };
}

/**
 * Verify whether a coordinate pair [latitude, longitude] falls inside a project boundary.
 *
 * @param {number|string} latitude - Geographic latitude (-90 to 90)
 * @param {number|string} longitude - Geographic longitude (-180 to 180)
 * @param {Object|null|undefined} boundary - GeoJSON Polygon boundary
 * @returns {{ status: 'inside'|'outside'|'not_checked'|'invalid', message: string, latitude: number|null, longitude: number|null }}
 */
export function verifyLocation(latitude, longitude, boundary) {
  // Check presence
  if (
    latitude === undefined ||
    latitude === null ||
    latitude === '' ||
    longitude === undefined ||
    longitude === null ||
    longitude === ''
  ) {
    return {
      status: 'invalid',
      message: 'Latitude and longitude coordinates are required',
      latitude: null,
      longitude: null
    };
  }

  const lat = typeof latitude === 'number' ? latitude : Number(latitude);
  const lng = typeof longitude === 'number' ? longitude : Number(longitude);

  if (isNaN(lat) || isNaN(lng)) {
    return {
      status: 'invalid',
      message: 'Latitude and longitude must be valid numeric values',
      latitude: lat,
      longitude: lng
    };
  }

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return {
      status: 'invalid',
      message: 'Coordinates are out of geographic range [-90..90, -180..180]',
      latitude: lat,
      longitude: lng
    };
  }

  // If no boundary defined on the project
  if (
    !boundary ||
    !boundary.coordinates ||
    !Array.isArray(boundary.coordinates) ||
    boundary.coordinates.length === 0
  ) {
    return {
      status: 'not_checked',
      message: 'Project has no boundary polygon defined',
      latitude: lat,
      longitude: lng
    };
  }

  // Validate boundary structure
  const boundaryCheck = validateBoundary(boundary);
  if (!boundaryCheck.valid) {
    return {
      status: 'invalid',
      message: `Invalid project boundary: ${boundaryCheck.error}`,
      latitude: lat,
      longitude: lng
    };
  }

  try {
    // GeoJSON coordinates order: [longitude, latitude]
    const pt = point([lng, lat]);
    const poly = polygon(boundary.coordinates);
    const isInside = booleanPointInPolygon(pt, poly);

    return {
      status: isInside ? 'inside' : 'outside',
      message: isInside
        ? 'Coordinates are within project boundary'
        : 'Coordinates are outside project boundary',
      latitude: lat,
      longitude: lng
    };
  } catch (err) {
    return {
      status: 'invalid',
      message: `Point-in-polygon calculation error: ${err.message}`,
      latitude: lat,
      longitude: lng
    };
  }
}
