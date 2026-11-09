import * as THREE from 'three';

export type WindStrengthPreset = 'CALM' | 'LIGHT' | 'MODERATE' | 'STRONG' | 'STORM';

export interface WindConfig {
  directionRad: number;        // Angle in radians (0 = along +X, PI/2 = along +Z, -PI/2 = along -Z)
  baseSpeed: number;           // m/s (e.g. 1.5 calm to 12.0 storm)
  gustStrength: number;        // Extra speed during gusts (m/s)
  gustFrequency: number;       // Hz (e.g. 0.15 - 0.35)
  turbulence: number;          // 0.0 - 1.0 noise intensity
  clothingFlutter: number;     // 0.0 - 1.0 cloth modifier
}

export class WindSystem {
  public config: WindConfig = {
    directionRad: -Math.PI * 0.42, // Default: ocean breeze angled from sea to court
    baseSpeed: 4.5,
    gustStrength: 3.2,
    gustFrequency: 0.22,
    turbulence: 0.55,
    clothingFlutter: 0.85,
  };

  private _directionVec: THREE.Vector3 = new THREE.Vector3();
  private _sampleVec: THREE.Vector3 = new THREE.Vector3();

  constructor(initialConfig?: Partial<WindConfig>) {
    if (initialConfig) {
      this.config = { ...this.config, ...initialConfig };
    }
    this.updateDirectionVector();
  }

  public setPreset(preset: WindStrengthPreset): void {
    switch (preset) {
      case 'CALM':
        this.config.baseSpeed = 1.2;
        this.config.gustStrength = 0.8;
        this.config.gustFrequency = 0.1;
        this.config.turbulence = 0.2;
        this.config.clothingFlutter = 0.3;
        break;
      case 'LIGHT':
        this.config.baseSpeed = 3.0;
        this.config.gustStrength = 2.0;
        this.config.gustFrequency = 0.18;
        this.config.turbulence = 0.4;
        this.config.clothingFlutter = 0.6;
        break;
      case 'MODERATE':
        this.config.baseSpeed = 5.5;
        this.config.gustStrength = 3.8;
        this.config.gustFrequency = 0.25;
        this.config.turbulence = 0.6;
        this.config.clothingFlutter = 0.85;
        break;
      case 'STRONG':
        this.config.baseSpeed = 9.0;
        this.config.gustStrength = 5.5;
        this.config.gustFrequency = 0.35;
        this.config.turbulence = 0.8;
        this.config.clothingFlutter = 1.0;
        break;
      case 'STORM':
        this.config.baseSpeed = 13.5;
        this.config.gustStrength = 8.0;
        this.config.gustFrequency = 0.45;
        this.config.turbulence = 0.95;
        this.config.clothingFlutter = 1.0;
        break;
    }
  }

  public setDirectionDegrees(deg: number): void {
    this.config.directionRad = (deg * Math.PI) / 180;
    this.updateDirectionVector();
  }

  public getDirectionDegrees(): number {
    return (this.config.directionRad * 180) / Math.PI;
  }

  public setDirection(deg: number): void {
    this.setDirectionDegrees(deg);
  }

  public get baseSpeed(): number {
    return this.config.baseSpeed;
  }

  public setBaseSpeed(speed: number): void {
    this.config.baseSpeed = Math.max(0, speed);
  }

  public setGustStrength(gust: number): void {
    this.config.gustStrength = Math.max(0, gust);
  }

  public setClothingFlutter(val: number): void {
    this.config.clothingFlutter = THREE.MathUtils.clamp(val, 0, 1.5);
  }

  private updateDirectionVector(): void {
    const angle = this.config.directionRad;
    this._directionVec.set(Math.cos(angle), 0, Math.sin(angle)).normalize();
  }

  /**
   * Returns current instantaneous wind speed (m/s) at global time t.
   */
  public getEffectiveSpeed(time: number): number {
    const freq = this.config.gustFrequency;
    // Multi-octave wave superposition for natural breathing gusts
    const gustWave =
      Math.sin(time * freq * Math.PI * 2) * 0.55 +
      Math.sin(time * freq * 2.37 * Math.PI * 2 + 1.2) * 0.3 +
      Math.sin(time * freq * 4.71 * Math.PI * 2 + 2.8) * 0.15;

    const gustNorm = THREE.MathUtils.clamp((gustWave + 0.3) / 1.3, 0, 1);
    return this.config.baseSpeed + gustNorm * this.config.gustStrength;
  }

  /**
   * Returns instantaneous 3D wind vector at given position and time,
   * factoring in spatial turbulence and directional gusts.
   */
  public getWindAt(position: THREE.Vector3, time: number): THREE.Vector3 {
    this.updateDirectionVector();
    const speed = this.getEffectiveSpeed(time);

    // Spatial phase shift so gusts travel across the arena in the wind direction
    const travelPhase = (position.x * this._directionVec.x + position.z * this._directionVec.z) * 0.12;
    const localTime = time - travelPhase;

    // Spatial turbulence micro-variations
    const turbX = Math.sin(position.z * 0.4 + localTime * 1.8) * this.config.turbulence * 0.35;
    const turbZ = Math.cos(position.x * 0.4 + localTime * 1.6) * this.config.turbulence * 0.35;
    const turbY = Math.sin((position.x + position.z) * 0.3 + localTime * 2.1) * this.config.turbulence * 0.15;

    this._sampleVec.copy(this._directionVec).multiplyScalar(speed);
    this._sampleVec.x += turbX * speed;
    this._sampleVec.y += turbY * speed;
    this._sampleVec.z += turbZ * speed;

    return this._sampleVec;
  }

  /**
   * Generates a GLSL shader chunk string that can be injected into onBeforeCompile
   * for palm fronds, grass, flags, and jersey clothing flutter.
   */
  public getGLSLFlutterSnippet(): string {
    return `
      uniform float uWindTime;
      uniform vec3 uWindDir;
      uniform float uWindSpeed;
      uniform float uWindFlutter;

      vec3 applyWindFlutter(vec3 pos, vec3 normal, float heightWeight) {
        float phase = dot(pos.xz, uWindDir.xz * 0.15) - uWindTime * (1.2 + uWindSpeed * 0.2);
        float flutterWave = sin(phase * 4.0) * 0.6 + sin(phase * 9.5) * 0.3 + sin(phase * 16.0) * 0.1;
        float bend = heightWeight * heightWeight * (uWindSpeed * 0.04);
        vec3 displaced = pos + uWindDir * (bend + flutterWave * uWindFlutter * heightWeight * 0.08);
        displaced.y -= bend * 0.12;
        return displaced;
      }
    `;
  }
}

export const globalWindSystem = new WindSystem();
