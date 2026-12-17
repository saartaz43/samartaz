import * as THREE from 'three';
import { AABBCollider, GameSettings } from '../types';

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _muzzlePos = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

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
  public battery = 100;

  public readonly magSize = 6;
  public ammoInMag = 6;
  public ammoReserve = 6;
  private readonly maxReserve = 18;
  private reloadTimer = 0;
  private fireCooldown = 0;
  private recoilTimer = 0;
  private frozenRemaining = 0;

  private readonly radius = 0.42;
  private readonly eyeHeight = 1.65;
  private currentEyeHeight = 1.65;
  private readonly walkSpeed = 5.35;
  private readonly sprintSpeed = 9.25;

  private readonly flashlight: THREE.SpotLight;
  private readonly flashlightFill: THREE.PointLight;
  private readonly emitterGroup: THREE.Group;
  private readonly emitterMuzzle: THREE.Object3D;
  private readonly emitterCoreMat: THREE.MeshStandardMaterial;
  private readonly emitterDisposables: { dispose: () => void }[] = [];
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
  private onShootRequested?: () => void;
  private onReloadStart?: () => void;
  private onFlashlightEmpty?: () => void;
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
      onShootRequested?: () => void;
      onReloadStart?: () => void;
      onFlashlightEmpty?: () => void;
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

    // Defensive sci-fi Pulse Emitter viewmodel attached to camera (non-graphic defense)
    this.emitterGroup = new THREE.Group();
    this.emitterGroup.position.set(0.28, -0.24, -0.45);
    const bodyGeo = new THREE.BoxGeometry(0.075, 0.085, 0.34);
    const railGeo = new THREE.BoxGeometry(0.048, 0.025, 0.24);
    const shroudGeo = new THREE.BoxGeometry(0.055, 0.055, 0.14);
    const coreGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.18, 10);
    const muzzleGeo = new THREE.TorusGeometry(0.026, 0.007, 8, 16);
    const gripGeo = new THREE.BoxGeometry(0.046, 0.11, 0.065);

    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x1e242d,
      roughness: 0.42,
      metalness: 0.65,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.75,
    });
    this.emitterCoreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.55,
      roughness: 0.2,
    });
    this.emitterDisposables.push(
      bodyGeo,
      railGeo,
      shroudGeo,
      coreGeo,
      muzzleGeo,
      gripGeo,
      chassisMat,
      trimMat,
      this.emitterCoreMat
    );

    const body = new THREE.Mesh(bodyGeo, chassisMat);
    const rail = new THREE.Mesh(railGeo, trimMat);
    rail.position.set(0, 0.052, -0.02);
    const shroud = new THREE.Mesh(shroudGeo, trimMat);
    shroud.position.set(0, 0.004, -0.2);
    const core = new THREE.Mesh(coreGeo, this.emitterCoreMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.015, -0.09);
    const muzzleRing = new THREE.Mesh(muzzleGeo, this.emitterCoreMat);
    muzzleRing.position.set(0, 0.005, -0.275);
    const grip = new THREE.Mesh(gripGeo, chassisMat);
    grip.position.set(0, -0.075, 0.08);
    grip.rotation.x = 0.22;

    this.emitterMuzzle = new THREE.Object3D();
    this.emitterMuzzle.position.set(0, 0.005, -0.29);

    this.emitterGroup.add(body, rail, shroud, core, muzzleRing, grip, this.emitterMuzzle);
    this.camera.add(this.emitterGroup);

    this.onInteractRequested = callbacks.onInteractRequested;
    this.onPauseRequested = callbacks.onPauseRequested;
    this.onToggleBookRequested = callbacks.onToggleBookRequested;
    this.onToggleFlashlightRequested = callbacks.onToggleFlashlightRequested;
    this.onShootRequested = callbacks.onShootRequested;
    this.onReloadStart = callbacks.onReloadStart;
    this.onFlashlightEmpty = callbacks.onFlashlightEmpty;
    this.getSensitivity = () => callbacks.getSettings().mouseSensitivity;
    this.getHeadBob = () => callbacks.getSettings().headBob;
    this.isPlaying = callbacks.isPlaying;

    this.onKeyDownBound = (e: KeyboardEvent) => {
      this.keys[e.code] = true;
      if (!this.isPlaying() || this.movementLocked) return;

      if (e.code === 'KeyE' && !e.repeat) {
        this.onInteractRequested?.();
      } else if (e.code === 'KeyF' && !e.repeat) {
        if (!this.flashlightOn && this.battery <= 0.01) {
          this.onFlashlightEmpty?.();
          return;
        }
        this.setFlashlight(!this.flashlightOn);
        this.onToggleFlashlightRequested?.(this.flashlightOn);
      } else if (e.code === 'KeyV' && !e.repeat) {
        this.onShootRequested?.();
      } else if (e.code === 'KeyR' && !e.repeat) {
        this.startReload();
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
      if (e.button === 0) {
        this.isDraggingLook = true;
        if (this.pointerLocked) {
          this.onShootRequested?.();
        }
      }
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
    const next = on && this.battery > 0.01;
    this.flashlightOn = next;
    this.flashlight.visible = next;
    this.flashlightFill.visible = next;
    this.flashlight.intensity = next ? 6.8 : 0;
    this.flashlightFill.intensity = next ? 0.95 : 0;
  }

  public addBattery(amount = 48): void {
    this.battery = Math.min(100, this.battery + amount);
  }

  public setBattery(val: number): void {
    this.battery = Math.max(0, Math.min(100, val));
    if (this.battery <= 0.01 && this.flashlightOn) {
      this.setFlashlight(false);
    }
  }

  public applyFreeze(seconds = 3.0): void {
    this.frozenRemaining = Math.max(this.frozenRemaining, seconds);
  }

  public getFrozenSecondsLeft(): number {
    return this.frozenRemaining;
  }

  public startReload(): boolean {
    if (
      this.downedMode ||
      this.movementLocked ||
      this.reloadTimer > 0 ||
      this.ammoInMag >= this.magSize ||
      this.ammoReserve <= 0
    ) {
      return false;
    }
    this.reloadTimer = 1.2;
    this.onReloadStart?.();
    return true;
  }

  public addAmmoCells(amount = 6): void {
    this.ammoReserve = Math.min(this.maxReserve, this.ammoReserve + amount);
  }

  public getAmmoState(): { inMag: number; reserve: number; isReloading: boolean } {
    return {
      inMag: this.ammoInMag,
      reserve: this.ammoReserve,
      isReloading: this.reloadTimer > 0,
    };
  }

  public setAmmoState(inMag: number, reserve: number): void {
    this.ammoInMag = Math.max(0, Math.min(this.magSize, Math.round(inMag)));
    this.ammoReserve = Math.max(0, Math.min(this.maxReserve, Math.round(reserve)));
    this.reloadTimer = 0;
  }

  public tryConsumePulseShot(): {
    fired: boolean;
    empty: boolean;
    reloading: boolean;
    origin: THREE.Vector3;
    dir: THREE.Vector3;
    muzzle: THREE.Vector3;
  } {
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldPosition(_rayOrigin);
    this.camera.getWorldDirection(_rayDir);
    this.emitterMuzzle.getWorldPosition(_muzzlePos);

    if (this.downedMode || this.movementLocked || this.reloadTimer > 0) {
      return {
        fired: false,
        empty: false,
        reloading: this.reloadTimer > 0,
        origin: _rayOrigin,
        dir: _rayDir,
        muzzle: _muzzlePos,
      };
    }
    if (this.fireCooldown > 0) {
      return {
        fired: false,
        empty: false,
        reloading: false,
        origin: _rayOrigin,
        dir: _rayDir,
        muzzle: _muzzlePos,
      };
    }
    if (this.ammoInMag <= 0) {
      if (this.ammoReserve > 0) {
        this.startReload();
        return {
          fired: false,
          empty: false,
          reloading: true,
          origin: _rayOrigin,
          dir: _rayDir,
          muzzle: _muzzlePos,
        };
      }
      return {
        fired: false,
        empty: true,
        reloading: false,
        origin: _rayOrigin,
        dir: _rayDir,
        muzzle: _muzzlePos,
      };
    }

    this.ammoInMag -= 1;
    this.fireCooldown = 0.32;
    this.recoilTimer = 0.16;
    return {
      fired: true,
      empty: false,
      reloading: false,
      origin: _rayOrigin,
      dir: _rayDir,
      muzzle: _muzzlePos,
    };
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
    this.frozenRemaining = 0;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.recoilTimer = 0;
    if (!preserveEnergy) {
      this.stamina = 100;
      this.isExhausted = false;
      this.battery = 100;
      this.ammoInMag = this.magSize;
      this.ammoReserve = 6;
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
      this.emitterGroup.visible = false;
      return;
    }

    if (this.frozenRemaining > 0) {
      this.frozenRemaining = Math.max(0, this.frozenRemaining - dt);
    }
    if (this.fireCooldown > 0) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    }
    if (this.recoilTimer > 0) {
      this.recoilTimer = Math.max(0, this.recoilTimer - dt);
    }
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const needed = Math.min(this.magSize - this.ammoInMag, this.ammoReserve);
        this.ammoInMag += needed;
        this.ammoReserve -= needed;
      }
    }

    // Drain flashlight battery only when turned on during active gameplay
    if (this.flashlightOn && !this.downedMode) {
      this.battery = Math.max(0, this.battery - 1.25 * dt);
      if (this.battery <= 0.01) {
        this.battery = 0;
        this.setFlashlight(false);
        this.onToggleFlashlightRequested?.(false);
        this.onFlashlightEmpty?.();
      }
    }

    const moveFwd =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const moveRight =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    const wantsMove =
      !this.downedMode && this.frozenRemaining <= 0 && (moveFwd !== 0 || moveRight !== 0);
    const shiftHeld = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);

    const canSprint =
      !this.downedMode && this.frozenRemaining <= 0 && !this.isExhausted && this.stamina > 0;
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
      const lowBatMult = this.battery < 15 ? 0.72 + Math.sin(elapsed * 21) * 0.14 : 1.0;
      this.flashlight.intensity = 6.8 * flickerDip * lowBatMult;
      this.flashlightFill.intensity = 0.95 * flickerDip * lowBatMult;
    }

    // Animate defensive Pulse Emitter viewmodel
    this.emitterGroup.visible = this.isPlaying() && !this.downedMode;
    if (this.emitterGroup.visible) {
      const recoilPct = this.recoilTimer / 0.16;
      const reloadTilt = this.reloadTimer > 0 ? Math.sin((this.reloadTimer / 1.2) * Math.PI) : 0;
      const swayX = this.isMoving ? Math.cos(this.bobPhase * 0.5) * 0.012 : Math.sin(elapsed * 1.4) * 0.003;
      const swayY = this.isMoving ? Math.abs(Math.sin(this.bobPhase * 0.5)) * 0.01 : Math.cos(elapsed * 1.8) * 0.002;
      this.emitterGroup.position.set(
        0.28 + swayX,
        -0.24 - swayY - reloadTilt * 0.08,
        -0.45 + recoilPct * 0.055
      );
      this.emitterGroup.rotation.set(
        recoilPct * 0.14 - reloadTilt * 0.42,
        reloadTilt * 0.25,
        0
      );
      this.emitterCoreMat.emissiveIntensity =
        this.ammoInMag > 0 ? 1.35 + recoilPct * 2.2 : 0.25;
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
