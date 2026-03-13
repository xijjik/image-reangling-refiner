export class CameraStore {
  azimuth = $state(0);
  elevation = $state(30);
  distance = $state(1); // 0 = close, 1 = medium, 2 = wide

  get normalizedAzimuth() {
    return ((this.azimuth % 360) + 360) % 360;
  }

  get azimuthLabel() {
    const a = this.normalizedAzimuth;
    if (a <= 22.5 || a > 337.5) return "front";
    if (a <= 67.5) return "front-left three-quarter";
    if (a <= 112.5) return "left profile";
    if (a <= 157.5) return "rear-left three-quarter";
    if (a <= 202.5) return "rear";
    if (a <= 247.5) return "rear-right three-quarter";
    if (a <= 292.5) return "right profile";
    return "front-right three-quarter";
  }

  get elevationLabel() {
    const e = this.elevation;
    if (e >= 75) return "overhead";
    if (e > 15) return "high-angle";
    if (e >= -15) return "eye-level";
    if (e > -75) return "low-angle";
    return "worm's-eye";
  }

  get distanceLabel() {
    const d = this.distance;
    if (d === 0) return "close";
    if (d === 1) return "medium";
    return "wide";
  }

  get technicalDescription() {
    return `azimuth ${this.normalizedAzimuth}°, elevation ${this.elevation}°, distance ${this.distance}`;
  }

  get textDescription() {
    return `${this.azimuthLabel}, ${this.elevationLabel}, ${this.distanceLabel} shot`;
  }
}

export const cameraState = new CameraStore();