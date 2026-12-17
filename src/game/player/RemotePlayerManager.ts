import * as THREE from 'three';
import type { NetworkPlayerTransform } from '../net/protocol';
import type { PlayerStatus, SurvivorSkinId } from '../types';

const SKIN_COLORS: Record<
  SurvivorSkinId,
  { suit: number; trim: number; visor: number; labelAr: string }
> = {
  hazmat: { suit: 0xeab308, trim: 0x1e293b, visor: 0x38bdf8, labelAr: 'بدلة الحجر الصحي' },
  medic: { suit: 0xf1f5f9, trim: 0xdc2626, visor: 0x67e8f9, labelAr: 'مسعف الطوارئ' },
  scout: { suit: 0x0284c7, trim: 0x0f172a, visor: 0xfde047, labelAr: 'كشاف الممرات' },
  engineer: { suit: 0xea580c, trim: 0x334155, visor: 0xa7f3d0, labelAr: 'مهندس الصيانة' },
};

export const SURVIVOR_SKINS: { id: SurvivorSkinId; labelAr: string; hex: string }[] = [
  { id: 'hazmat', labelAr: 'بدلة الحجر الصحي', hex: '#eab308' },
  { id: 'medic', labelAr: 'مسعف الطوارئ', hex: '#f1f5f9' },
  { id: 'scout', labelAr: 'كشاف الممرات', hex: '#0284c7' },
  { id: 'engineer', labelAr: 'مهندس الصيانة', hex: '#ea580c' },
];

interface RemotePlayerRig {
  id: string;
  name: string;
  skin: SurvivorSkinId;
  status: PlayerStatus;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  headlampMesh: THREE.Mesh;
  distressRing: THREE.Mesh;
  nametagSprite: THREE.Sprite;
  nametagCanvas: HTMLCanvasElement;
  nametagTex: THREE.CanvasTexture;
  targetPos: THREE.Vector3;
  targetYaw: number;
  isMoving: boolean;
  isSprinting: boolean;
  flashlightOn: boolean;
  downedSecondsLeft: number;
  walkPhase: number;
  lastTagStatus: PlayerStatus;
  lastTagSeconds: number;
}

export class RemotePlayerManager {
  private readonly root = new THREE.Group();
  private readonly rigs = new Map<string, RemotePlayerRig>();
  private readonly disposables: { dispose: () => void }[] = [];

  private readonly torsoGeo: THREE.BoxGeometry;
  private readonly headGeo: THREE.BoxGeometry;
  private readonly visorGeo: THREE.BoxGeometry;
  private readonly limbGeo: THREE.BoxGeometry;
  private readonly lampGeo: THREE.SphereGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly crossHGeo: THREE.BoxGeometry;
  private readonly crossVGeo: THREE.BoxGeometry;

  constructor(private readonly scene: THREE.Scene) {
    this.scene.add(this.root);
    this.torsoGeo = this.track(new THREE.BoxGeometry(0.52, 0.72, 0.28));
    this.headGeo = this.track(new THREE.BoxGeometry(0.32, 0.34, 0.32));
    this.visorGeo = this.track(new THREE.BoxGeometry(0.24, 0.14, 0.04));
    this.limbGeo = this.track(new THREE.BoxGeometry(0.16, 0.62, 0.16));
    this.lampGeo = this.track(new THREE.SphereGeometry(0.06, 8, 8));
    this.ringGeo = this.track(new THREE.RingGeometry(0.45, 0.62, 24));
    this.crossHGeo = this.track(new THREE.BoxGeometry(0.18, 0.05, 0.03));
    this.crossVGeo = this.track(new THREE.BoxGeometry(0.05, 0.18, 0.03));
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private createNametag(name: string, status: PlayerStatus, secondsLeft: number): {
    canvas: HTMLCanvasElement;
    tex: THREE.CanvasTexture;
    sprite: THREE.Sprite;
  } {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 68;
    const tex = this.track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    this.redrawNametag(canvas, tex, name, status, secondsLeft);

    const mat = this.track(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      })
    );
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.5, 0.4, 1);
    sprite.position.set(0, 2.15, 0);
    return { canvas, tex, sprite };
  }

  private redrawNametag(
    canvas: HTMLCanvasElement,
    tex: THREE.CanvasTexture,
    name: string,
    status: PlayerStatus,
    secondsLeft: number
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const isDowned = status === 'downed';
    ctx.fillStyle = isDowned ? 'rgba(127, 29, 29, 0.88)' : 'rgba(16, 14, 10, 0.82)';
    ctx.fillRect(10, 10, 236, 48);
    ctx.strokeStyle = isDowned ? '#f87171' : '#e6c34c';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 236, 48);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isDowned ? '#fecaca' : '#f7f0d4';
    ctx.font = 'bold 22px Cairo, Tajawal, sans-serif';
    const text = isDowned
      ? `مصاب! ${name} (${Math.ceil(secondsLeft)}ث)`
      : name;
    ctx.fillText(text, 128, 35);
    tex.needsUpdate = true;
  }

  private createRig(player: NetworkPlayerTransform): RemotePlayerRig {
    const palette = SKIN_COLORS[player.skin] ?? SKIN_COLORS.hazmat;
    const group = new THREE.Group();
    group.position.set(player.x, Math.max(0, player.y - 1.65), player.z);

    const bodyPivot = new THREE.Group();
    group.add(bodyPivot);

    const suitMat = this.track(
      new THREE.MeshStandardMaterial({
        color: palette.suit,
        roughness: 0.65,
        metalness: 0.12,
      })
    );
    const trimMat = this.track(
      new THREE.MeshStandardMaterial({
        color: palette.trim,
        roughness: 0.72,
        metalness: 0.25,
      })
    );
    const visorMat = this.track(
      new THREE.MeshStandardMaterial({
        color: palette.visor,
        emissive: palette.visor,
        emissiveIntensity: 0.35,
        roughness: 0.2,
      })
    );
    const lampMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xfff3c4,
      })
    );

    const torso = new THREE.Mesh(this.torsoGeo, suitMat);
    torso.position.y = 1.02;
    bodyPivot.add(torso);

    if (player.skin === 'medic') {
      const cH = new THREE.Mesh(this.crossHGeo, trimMat);
      cH.position.set(0, 1.06, -0.15);
      const cV = new THREE.Mesh(this.crossVGeo, trimMat);
      cV.position.set(0, 1.06, -0.15);
      bodyPivot.add(cH, cV);
    }

    const head = new THREE.Mesh(this.headGeo, suitMat);
    head.position.y = 1.56;
    bodyPivot.add(head);

    const visor = new THREE.Mesh(this.visorGeo, visorMat);
    visor.position.set(0, 1.58, -0.16);
    bodyPivot.add(visor);

    const headlampMesh = new THREE.Mesh(this.lampGeo, lampMat);
    headlampMesh.position.set(0, 1.72, -0.16);
    headlampMesh.visible = player.flashlightOn;
    bodyPivot.add(headlampMesh);

    const leftArm = new THREE.Mesh(this.limbGeo, suitMat);
    leftArm.position.set(-0.36, 1.02, 0);
    const rightArm = new THREE.Mesh(this.limbGeo, suitMat);
    rightArm.position.set(0.36, 1.02, 0);

    const leftLeg = new THREE.Mesh(this.limbGeo, trimMat);
    leftLeg.position.set(-0.14, 0.34, 0);
    const rightLeg = new THREE.Mesh(this.limbGeo, trimMat);
    rightLeg.position.set(0.14, 0.34, 0);

    bodyPivot.add(leftArm, rightArm, leftLeg, rightLeg);

    const ringMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const distressRing = new THREE.Mesh(this.ringGeo, ringMat);
    distressRing.rotation.x = -Math.PI / 2;
    distressRing.position.y = 0.05;
    distressRing.visible = player.status === 'downed';
    group.add(distressRing);

    const tag = this.createNametag(player.name, player.status, player.downedSecondsLeft);
    group.add(tag.sprite);

    this.root.add(group);

    return {
      id: player.id,
      name: player.name,
      skin: player.skin,
      status: player.status,
      group,
      bodyPivot,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      headlampMesh,
      distressRing,
      nametagSprite: tag.sprite,
      nametagCanvas: tag.canvas,
      nametagTex: tag.tex,
      targetPos: new THREE.Vector3(player.x, Math.max(0, player.y - 1.65), player.z),
      targetYaw: player.yaw,
      isMoving: player.isMoving,
      isSprinting: player.isSprinting,
      flashlightOn: player.flashlightOn,
      downedSecondsLeft: player.downedSecondsLeft,
      walkPhase: Math.random() * Math.PI * 2,
      lastTagStatus: player.status,
      lastTagSeconds: Math.ceil(player.downedSecondsLeft),
    };
  }

  public syncPlayers(
    players: NetworkPlayerTransform[],
    localPlayerId: string | null,
    getGroundHeightAt?: (x: number, z: number) => number
  ): void {
    const activeIds = new Set<string>();
    for (const p of players) {
      if (p.id === localPlayerId) continue;
      activeIds.add(p.id);
      let rig = this.rigs.get(p.id);
      if (!rig || rig.skin !== p.skin || rig.name !== p.name) {
        if (rig) {
          this.root.remove(rig.group);
          this.rigs.delete(p.id);
        }
        rig = this.createRig(p);
        this.rigs.set(p.id, rig);
      }

      const gy = getGroundHeightAt ? getGroundHeightAt(p.x, p.z) : Math.max(0, p.y - 1.65);
      rig.targetPos.set(p.x, gy, p.z);
      rig.targetYaw = p.yaw;
      rig.status = p.status;
      rig.isMoving = p.isMoving;
      rig.isSprinting = p.isSprinting;
      rig.flashlightOn = p.flashlightOn;
      rig.downedSecondsLeft = p.downedSecondsLeft;
    }

    for (const [id, rig] of this.rigs.entries()) {
      if (!activeIds.has(id)) {
        this.root.remove(rig.group);
        this.rigs.delete(id);
      }
    }
  }

  public update(dt: number, elapsed: number): void {
    const alpha = Math.min(1, dt * 14);
    for (const rig of this.rigs.values()) {
      if (rig.status === 'eliminated') {
        rig.group.visible = false;
        continue;
      }
      rig.group.visible = true;
      rig.group.position.lerp(rig.targetPos, alpha);

      let diff = rig.targetYaw - rig.bodyPivot.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rig.bodyPivot.rotation.y += diff * alpha;

      rig.headlampMesh.visible = rig.flashlightOn && rig.status === 'alive';

      if (rig.status === 'downed') {
        // Prone pose on floor with pulsing distress ring
        rig.bodyPivot.rotation.x = THREE.MathUtils.damp(
          rig.bodyPivot.rotation.x,
          -Math.PI * 0.46,
          10,
          dt
        );
        rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, 0.25, 10, dt);
        rig.leftArm.rotation.x = 0.25;
        rig.rightArm.rotation.x = -0.2;
        rig.leftLeg.rotation.x = 0;
        rig.rightLeg.rotation.x = 0;
        rig.distressRing.visible = true;
        const pulseScale = 0.92 + Math.sin(elapsed * 5.2) * 0.14;
        rig.distressRing.scale.setScalar(pulseScale);
        rig.nametagSprite.position.y = 1.25;
      } else {
        rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, 0, 10, dt);
        rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, 0, 10, dt);
        rig.distressRing.visible = false;
        rig.nametagSprite.position.y = 2.15;

        if (rig.isMoving) {
          rig.walkPhase += dt * (rig.isSprinting ? 14 : 8.5);
          const swing = Math.sin(rig.walkPhase) * (rig.isSprinting ? 0.65 : 0.42);
          rig.leftArm.rotation.x = swing;
          rig.rightArm.rotation.x = -swing;
          rig.leftLeg.rotation.x = -swing;
          rig.rightLeg.rotation.x = swing;
        } else {
          rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 10, dt);
          rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 10, dt);
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
        }
      }

      const ceilSec = Math.ceil(rig.downedSecondsLeft);
      if (rig.lastTagStatus !== rig.status || (rig.status === 'downed' && rig.lastTagSeconds !== ceilSec)) {
        rig.lastTagStatus = rig.status;
        rig.lastTagSeconds = ceilSec;
        this.redrawNametag(
          rig.nametagCanvas,
          rig.nametagTex,
          rig.name,
          rig.status,
          rig.downedSecondsLeft
        );
      }
    }
  }

  public clear(): void {
    for (const rig of this.rigs.values()) {
      this.root.remove(rig.group);
    }
    this.rigs.clear();
  }

  public dispose(): void {
    this.clear();
    this.scene.remove(this.root);
    this.disposables.forEach((d) => d.dispose());
    this.disposables.length = 0;
  }
}
