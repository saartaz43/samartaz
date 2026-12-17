import * as THREE from 'three';
import { AABBCollider, GameSettings } from '../types';

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export class PlayerController {
  public readonly position = new THREE.Vector3();
  public readonly camera: THREE.PerspectiveCamera;

  public yaw = 0;
  public pitch = 0;
  public stamina = 100;
  public isExhausted = false;
  public isMoving = false;
  public isSprinting = false;
  public movementLocked = false;
  public downedMode = false;
  public flashlightOn = true;

  private readonly radius = 0.42;
  private readonly eyeHeight = 1.65;
  private currentEyeHeight = 1.65;
  private readonly walkSpeed = 5.35;
  private readonly sprintSpeed = 9.25;

  private readonly flashlight: THREE.SpotLight;
  private readonly flashlightFill: THREE.PointLight;
  private readonly keys: Record<string, boolean> = {};
  private staminaRegenDelay = 0;
  private bobPhase = 0;
  private currentBobY = 0;
  private currentGroundY = 0;
  private currentRoll = 0;
  private pointerLocked = false;
  private isDraggingLook = false;
  private baseFov = 78;

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onMouseDownBound: (e: MouseEvent) => void;
  private readonly onMouseUpBound: () => void;
  private readonly onMouseMoveBound: (e: MouseEvent) => void;
  private readonly onPointerLockChangeBound: () => void;

  private onInteractRequested?: () => void;
  private onPauseRequested?: () => void;
  private onToggleBookRequested?: () => void;
  private onToggleFlashlightRequested?: (on: boolean) => void;
  private getSensitivity: () => number;
  private getHeadBob: () => boolean;
  private isPlaying: () => boolean;

  constructor(
    camera: THREE.PerspectiveCamera,
    spawnPos: THREE.Vector3,
    settings: GameSettings,
    callbacks: {
      onInteractRequested?: () => void;
      onPauseRequested?: () => void;
      onToggleBookRequested?: () => void;
      onToggleFlashlightRequested?: (on: boolean) => void;
      onPointerLockChanged?: (locked: boolean) => void;
      getSettings: () => GameSettings;
      isPlaying: () => boolean;
    }
  ) {
    this.camera = camera;
    this.position.copy(spawnPos);
    this.position.y = this.eyeHeight;
    this.camera.rotation.order = 'YXZ';
    this.baseFov = settings.fov;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();

    // Strong, reliable player flashlight attached to camera (toggled with F)
    this.flashlight = new THREE.SpotLight(0xfff2d2, 6.8, 30, Math.PI / 5.0, 0.54, 1.35);
    this.flashlight.position.set(0.14, -0.08, -0.1);
    this.flashlight.target.position.set(0, -0.04, -6);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlight.target);

    this.flashlightFill = new THREE.PointLight(0xffe9bd, 0.95, 5.2, 1.75);
    this.flashlightFill.position.set(0, -0.04, -0.35);
    this.camera.add(this.flashlightFill);

    this.onInteractRequested = callbacks.onInteractRequested;
    this.onPauseRequested = callbacks.onPauseRequested;
    this.onToggleBookRequested = callbacks.onToggleBookRequested;
    this.onToggleFlashlightRequested = callbacks.onToggleFlashlightRequested;
    this.getSensitivity = () => callbacks.getSettings().mouseSensitivity;
    this.getHeadBob = () => callbacks.getSettings().headBob;
    this.isPlaying = callbacks.isPlaying;

    this.onKeyDownBound = (e: KeyboardEvent) => {
      this.keys[e.code] = true;
      if (!this.isPlaying() || this.movementLocked) return;

      if (e.code === 'KeyE' && !e.repeat) {
        this.onInteractRequested?.();
      } else if (e.code === 'KeyF' && !e.repeat) {
        this.setFlashlight(!this.flashlightOn);
        this.onToggleFlashlightRequested?.(this.flashlightOn);
      } else if (e.code === 'KeyB' && !e.repeat) {
        this.onToggleBookRequested?.();
      } else if (e.code === 'Escape' && !e.repeat) {
        this.onPauseRequested?.();
      }
    };

    this.onKeyUpBound = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    };

    this.onMouseDownBound = (e: MouseEvent) => {
      if (!this.isPlaying() || this.movementLocked) return;
      if (e.button === 0) this.isDraggingLook = true;
    };

    this.onMouseUpBound = () => {
      this.isDraggingLook = false;
    };

    this.onMouseMoveBound = (e: MouseEvent) => {
      if (!this.isPlaying() || this.movementLocked) return;
      if (!this.pointerLocked && !this.isDraggingLook) return;
      const sens = 0.0021 * this.getSensitivity();
      this.yaw -= e.movementX * sens;
      this.pitch -= e.movementY * sens;
      const maxPitch = 1.42;
      if (this.pitch > maxPitch) this.pitch = maxPitch;
      if (this.pitch < -maxPitch) this.pitch = -maxPitch;
    };

    this.onPointerLockChangeBound = () => {
      const locked = document.pointerLockElement !== null;
      this.pointerLocked = locked;
      callbacks.onPointerLockChanged?.(locked);
      if (!locked && this.isPlaying()) {
        Object.keys(this.keys).forEach((k) => {
          this.keys[k] = false;
        });
      }
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    document.addEventListener('mousemove', this.onMouseMoveBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);

    this.syncCamera(0.016, 0, Infinity);
  }

  public applySettings(settings: GameSettings): void {
    this.baseFov = settings.fov;
  }

  public setFlashlight(on: boolean): void {
    this.flashlightOn = on;
    this.flashlight.visible = on;
    this.flashlightFill.visible = on;
    this.flashlight.intensity = on ? 6.8 : 0;
    this.flashlightFill.intensity = on ? 0.95 : 0;
  }

  public restoreMaxWaterEnergy(): void {
    this.stamina = Math.max(this.stamina, 200);
    if (this.stamina > 500) this.stamina = 500;
    this.isExhausted = false;
    this.staminaRegenDelay = 0;
  }

  public restoreRedBullEnergy(): void {
    this.stamina = 500;
    this.isExhausted = false;
    this.staminaRegenDelay = 0;
  }

  public setEnergy(val: number): void {
    this.stamina = Math.max(0, Math.min(500, val));
    this.isExhausted = this.stamina <= 0.01;
    this.staminaRegenDelay = 0;
  }

  public isKeyEHeld(): boolean {
    return Boolean(this.keys['KeyE']);
  }

  public reset(spawnPos: THREE.Vector3, initialYaw = 0, preserveEnergy = false): void {
    this.position.set(spawnPos.x, this.eyeHeight, spawnPos.z);
    this.yaw = initialYaw;
    this.pitch = 0;
    this.currentRoll = 0;
    this.currentGroundY = 0;
    this.currentEyeHeight = this.eyeHeight;
    this.movementLocked = false;
    this.downedMode = false;
    if (!preserveEnergy) {
      this.stamina = 100;
      this.isExhausted = false;
    } else {
      this.stamina = Math.max(0, Math.min(500, this.stamina));
      this.isExhausted = this.stamina <= 0.01;
    }
    this.staminaRegenDelay = 0;
    this.isDraggingLook = false;
    Object.keys(this.keys).forEach((k) => {
      this.keys[k] = false;
    });
    this.syncCamera(0.016, 0, Infinity, 0);
  }

  public update(
    dt: number,
    colliders: AABBCollider[],
    nearestMonsterDist = Infinity,
    elapsed = 0,
    glitchSpike = 0,
    waterDepth: 0 | 1 | 2 = 0,
    groundHeight = 0
  ): void {
    if (this.movementLocked) {
      this.isMoving = false;
      this.isSprinting = false;
      return;
    }

    const moveFwd =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const moveRight =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    const wantsMove = !this.downedMode && (moveFwd !== 0 || moveRight !== 0);
    const shiftHeld = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);

    const canSprint = !this.downedMode && !this.isExhausted && this.stamina > 0;
    this.isSprinting = wantsMove && shiftHeld && canSprint;

    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
      this.staminaRegenDelay = 0.85;
      if (this.stamina <= 0.01) {
        this.stamina = 0;
        this.isExhausted = true;
      }
    } else {
      if (this.staminaRegenDelay > 0) {
        this.staminaRegenDelay -= dt;
      } else if (this.stamina < 100) {
        this.stamina = Math.min(100, this.stamina + 16 * dt);
        if (this.isExhausted && this.stamina >= 25) {
          this.isExhausted = false;
        }
      }
      if (this.stamina > 500) {
        this.stamina = 500;
      }
    }

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.crossVectors(_forward, _up).normalize();

    _move.set(0, 0, 0);
    if (wantsMove) {
      _move.addScaledVector(_forward, moveFwd);
      _move.addScaledVector(_right, moveRight);
      if (_move.lengthSq() > 0) _move.normalize();
    }

    this.isMoving = wantsMove && _move.lengthSq() > 0;

    // Water slows movement naturally in Level 5 (shallow 0.84x, deep 0.68x)
    const waterFactor = waterDepth === 2 ? 0.68 : waterDepth === 1 ? 0.84 : 1.0;
    const baseSpeed = this.isSprinting ? this.sprintSpeed : this.walkSpeed;
    const speed = baseSpeed * waterFactor;

    if (this.isMoving) {
      this.position.x += _move.x * speed * dt;
      this.position.z += _move.z * speed * dt;
      this.resolveCollisions(colliders);
    }

    // Smooth ground terrain height & downed eye drop
    this.currentGroundY = THREE.MathUtils.damp(this.currentGroundY, groundHeight, 10, dt);
    const targetEye = this.downedMode ? 0.64 : this.eyeHeight;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEye, 9, dt);

    // Head bobbing (wading rhythm in water)
    if (this.isMoving && this.getHeadBob()) {
      const bobRate = (this.isSprinting ? 14.5 : 9.2) * (waterDepth > 0 ? 0.82 : 1.0);
      const bobAmp = (this.isSprinting ? 0.065 : 0.036) * (waterDepth === 2 ? 1.25 : 1.0);
      this.bobPhase += dt * bobRate;
      const targetBob = Math.sin(this.bobPhase) * bobAmp;
      this.currentBobY = THREE.MathUtils.damp(this.currentBobY, targetBob, 14, dt);
    } else {
      this.currentBobY = THREE.MathUtils.damp(this.currentBobY, 0, 10, dt);
    }

    const proximity = nearestMonsterDist < 10 ? Math.max(0, 1 - nearestMonsterDist / 10) : 0;
    const targetFov =
      (this.isSprinting ? Math.min(110, this.baseFov + 6.5) : this.baseFov) -
      proximity * 2.6 -
      glitchSpike * 2.2;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 9, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.flashlightOn) {
      const flickerDip =
        glitchSpike > 0.34 && Math.sin(elapsed * 49) > 0.35
          ? 0.35
          : nearestMonsterDist < 6.5 && Math.sin(elapsed * 37) > 0.65
          ? 0.58
          : 1.0;
      this.flashlight.intensity = 6.8 * flickerDip;
      this.flashlightFill.intensity = 0.95 * flickerDip;
    }

    this.syncCamera(dt, elapsed, nearestMonsterDist, glitchSpike);
  }

  /**
   * Locks camera onto catching monster with intense shake & zoom-in during cinematic jumpscare.
   */
  public applyJumpscareCamera(
    worldPos: THREE.Vector3,
    dt: number,
    elapsed: number,
    shakeAmp = 0.095
  ): void {
    this.movementLocked = true;
    this.isMoving = false;
    this.isSprinting = false;

    const dx = worldPos.x - this.position.x;
    const dz = worldPos.z - this.position.z;
    const targetYaw = Math.atan2(-dx, -dz);
    const distHoriz = Math.max(0.25, Math.hypot(dx, dz));
    const targetPitch = THREE.MathUtils.clamp(
      Math.atan2((worldPos.y || 1.5) - (this.currentGroundY + this.eyeHeight), distHoriz),
      -0.65,
      0.65
    );

    let diff = targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 26);
    this.pitch = THREE.MathUtils.lerp(this.pitch, targetPitch, Math.min(1, dt * 26));

    // Rapid claustrophobic FOV snap
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 60, 18, dt);
    this.camera.updateProjectionMatrix();

    const sx = Math.sin(elapsed * 78) * shakeAmp;
    const sy = Math.cos(elapsed * 67) * shakeAmp * 0.9;
    const sr = Math.sin(elapsed * 53) * 0.11;

    this.camera.position.set(
      this.position.x + sx,
      this.currentGroundY + this.eyeHeight + sy,
      this.position.z
    );
    this.camera.rotation.set(this.pitch, this.yaw, sr, 'YXZ');
  }

  private resolveCollisions(colliders: AABBCollider[]): void {
    const r = this.radius;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < colliders.length; i++) {
        const box = colliders[i];
        if (
          this.position.x + r < box.minX ||
          this.position.x - r > box.maxX ||
          this.position.z + r < box.minZ ||
          this.position.z - r > box.maxZ
        ) {
          continue;
        }

        const closestX = Math.max(box.minX, Math.min(this.position.x, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(this.position.z, box.maxZ));

        const dx = this.position.x - closestX;
        const dz = this.position.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < r * r) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const overlap = r - dist;
            this.position.x += (dx / dist) * overlap;
            this.position.z += (dz / dist) * overlap;
          } else {
            const leftPen = this.position.x - box.minX;
            const rightPen = box.maxX - this.position.x;
            const topPen = this.position.z - box.minZ;
            const botPen = box.maxZ - this.position.z;
            const minPen = Math.min(leftPen, rightPen, topPen, botPen);
            if (minPen === leftPen) this.position.x = box.minX - r;
            else if (minPen === rightPen) this.position.x = box.maxX + r;
            else if (minPen === topPen) this.position.z = box.minZ - r;
            else this.position.z = box.maxZ + r;
          }
        }
      }
    }
  }

  private syncCamera(
    dt: number,
    elapsed: number,
    nearestMonsterDist: number,
    glitchSpike = 0
  ): void {
    const proximity = nearestMonsterDist < 10 ? Math.max(0, 1 - nearestMonsterDist / 10) : 0;
    const tremor = Math.max(proximity, glitchSpike * 0.75);
    const jitterX = tremor > 0.02 ? Math.sin(elapsed * 39) * 0.016 * tremor : 0;
    const jitterY = tremor > 0.02 ? Math.cos(elapsed * 33) * 0.013 * tremor : 0;
    const targetRoll = tremor > 0.02 ? Math.sin(elapsed * 24) * 0.026 * tremor : 0;
    this.currentRoll = THREE.MathUtils.damp(this.currentRoll, targetRoll, 12, dt);

    this.camera.position.set(
      this.position.x + jitterX,
      this.currentGroundY + this.currentEyeHeight + this.currentBobY + jitterY,
      this.position.z
    );
    this.camera.rotation.set(this.pitch, this.yaw, this.currentRoll, 'YXZ');
  }

  public dispose(): void {
    this.camera.remove(this.flashlight);
    this.camera.remove(this.flashlight.target);
    this.camera.remove(this.flashlightFill);
    this.flashlight.dispose();
    this.flashlightFill.dispose();

    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    document.removeEventListener('mousemove', this.onMouseMoveBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
  }
}
