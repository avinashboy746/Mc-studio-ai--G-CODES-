import * as THREE from 'three';
import { ArmModel, BodyPartId, PoseData, PropType } from '../types/studio';

// Minecraft unit scale: 16 pixels = 1 meter
const PX = 1 / 16;

const TEX_W = 64;
const TEX_H = 64;

/**
 * Sets UV coordinates on a single face of a THREE.BoxGeometry using
 * standard top-left pixel coordinates from a 64x64 Minecraft skin texture.
 */
function setFaceUV(
  uvAttr: THREE.BufferAttribute,
  faceIndex: number,
  x: number,
  y: number,
  w: number,
  h: number,
  flipX = false,
  flipY = false
) {
  let u0 = x / TEX_W;
  let u1 = (x + w) / TEX_W;
  let vTop = 1 - y / TEX_H;
  let vBot = 1 - (y + h) / TEX_H;

  if (flipX) {
    const tmp = u0;
    u0 = u1;
    u1 = tmp;
  }
  if (flipY) {
    const tmp = vTop;
    vTop = vBot;
    vBot = tmp;
  }

  const i = faceIndex * 4;
  // BoxGeometry vertex order per face: TL, TR, BL, BR
  uvAttr.setXY(i + 0, u0, vTop);
  uvAttr.setXY(i + 1, u1, vTop);
  uvAttr.setXY(i + 2, u0, vBot);
  uvAttr.setXY(i + 3, u1, vBot);
}

/**
 * Maps a Minecraft UV box net (ox, oy, w, h, d) onto a Three.js BoxGeometry(w*PX, h*PX, d*PX).
 * Character faces +Z.
 * BoxGeometry face order: 0:+X (viewer right / char left), 1:-X (viewer left / char right),
 *                         2:+Y (top), 3:-Y (bottom), 4:+Z (front), 5:-Z (back)
 */
function createMinecraftBoxGeometry(
  ox: number,
  oy: number,
  w: number,
  h: number,
  d: number,
  inflate = 0
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(
    (w + inflate * 2) * PX,
    (h + inflate * 2) * PX,
    (d + inflate * 2) * PX
  );
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  // +X (character left side)
  setFaceUV(uv, 0, ox + d + w, oy + d, d, h);
  // -X (character right side)
  setFaceUV(uv, 1, ox, oy + d, d, h);
  // +Y (top)
  setFaceUV(uv, 2, ox + d, oy, w, d);
  // -Y (bottom)
  setFaceUV(uv, 3, ox + d + w, oy, w, d, false, true);
  // +Z (front)
  setFaceUV(uv, 4, ox + d, oy + d, w, h);
  // -Z (back)
  setFaceUV(uv, 5, ox + d + w + d, oy + d, w, h);

  uv.needsUpdate = true;
  return geo;
}

/**
 * Generates voxel-accurate handheld props procedurally via Canvas pixels
 */
function createVoxelPropMesh(type: PropType): THREE.Group | null {
  if (type === 'none') return null;

  const group = new THREE.Group();
  group.name = `prop_${type}`;

  const addVoxel = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    metalness = 0.25,
    roughness = 0.45,
    emissive = '#000000',
    emissiveIntensity = 0
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive,
      emissiveIntensity,
    });
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w * PX, h * PX, d * PX),
      mat
    );
    mesh.position.set(x * PX, y * PX, z * PX);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  if (type === 'diamondSword') {
    // Oriented upward/forward from hand grip
    const blade = new THREE.Group();
    // Handle
    addVoxel(0, 0, 0, 1.2, 3.6, 1.2, '#6d4c2f', 0.05, 0.85);
    // Pommel
    addVoxel(0, -2.0, 0, 2.0, 1.4, 1.6, '#14b8a6', 0.7, 0.22);
    // Crossguard
    addVoxel(0, 2.2, 0, 5.4, 1.3, 1.5, '#0d9488', 0.7, 0.24);
    addVoxel(0, 2.8, 0, 3.8, 0.8, 1.5, '#2dd4bf', 0.72, 0.2);
    // Blade body
    addVoxel(0, 7.6, 0, 2.4, 9.2, 0.85, '#38bdf8', 0.75, 0.16, '#0284c7', 0.25);
    addVoxel(0, 7.6, 0, 1.1, 8.8, 1.0, '#bae6fd', 0.85, 0.12, '#38bdf8', 0.3);
    // Tip
    addVoxel(0, 12.6, 0, 1.4, 1.6, 0.85, '#7dd3fc', 0.8, 0.14, '#0ea5e9', 0.3);
    group.add(blade);
    group.rotation.set(THREE.MathUtils.degToRad(72), 0, 0);
    group.position.set(0, -0.05, 0.14);
  } else if (type === 'pickaxe') {
    // Wooden shaft
    addVoxel(0, 4.5, 0, 1.2, 12.0, 1.2, '#784e2e', 0.05, 0.85);
    // Head center
    addVoxel(0, 10.6, 0, 2.2, 2.0, 1.6, '#0f766e', 0.65, 0.28);
    // Curved diamond wings
    addVoxel(0, 10.4, 2.2, 1.6, 1.8, 2.8, '#22d3ee', 0.78, 0.18, '#0284c7', 0.2);
    addVoxel(0, 9.4, 4.2, 1.4, 1.8, 1.8, '#67e8f9', 0.82, 0.14, '#06b6d4', 0.28);
    addVoxel(0, 10.4, -2.2, 1.6, 1.8, 2.8, '#22d3ee', 0.78, 0.18, '#0284c7', 0.2);
    addVoxel(0, 9.4, -4.2, 1.4, 1.8, 1.8, '#67e8f9', 0.82, 0.14, '#06b6d4', 0.28);
    group.rotation.set(THREE.MathUtils.degToRad(84), 0, 0);
    group.position.set(0, -0.04, 0.12);
  } else if (type === 'bow') {
    // Curved voxel bow
    addVoxel(0, 0, 1.5, 1.2, 3.2, 1.2, '#854d0e', 0.08, 0.82);
    addVoxel(0, 2.6, 1.0, 1.1, 2.4, 1.2, '#713f12', 0.08, 0.82);
    addVoxel(0, 4.8, 0.1, 1.0, 2.4, 1.2, '#854d0e', 0.08, 0.82);
    addVoxel(0, 6.4, -0.9, 1.0, 1.4, 1.2, '#a16207', 0.08, 0.82);
    addVoxel(0, -2.6, 1.0, 1.1, 2.4, 1.2, '#713f12', 0.08, 0.82);
    addVoxel(0, -4.8, 0.1, 1.0, 2.4, 1.2, '#854d0e', 0.08, 0.82);
    addVoxel(0, -6.4, -0.9, 1.0, 1.4, 1.2, '#a16207', 0.08, 0.82);
    // Bowstring
    addVoxel(0, 0, -1.2, 0.35, 12.6, 0.35, '#e2e8f0', 0.1, 0.7);
    // Loaded arrow with glowing tip
    addVoxel(0, 0, 2.2, 0.55, 0.55, 9.5, '#a16207', 0.05, 0.85);
    addVoxel(0, 0, 7.2, 1.1, 1.1, 1.5, '#a855f7', 0.65, 0.2, '#8b5cf6', 0.35);
    addVoxel(0, 0, -2.4, 1.2, 1.2, 1.4, '#f1f5f9', 0.05, 0.9);
    group.rotation.set(THREE.MathUtils.degToRad(90), 0, 0);
    group.position.set(0, -0.02, 0.22);
  } else if (type === 'shield') {
    // Oak body
    addVoxel(0, 0, 0, 7.2, 11.8, 1.1, '#713f12', 0.08, 0.82);
    // Metal outer frame
    addVoxel(0, 5.9, 0.1, 8.0, 1.0, 1.3, '#94a3b8', 0.85, 0.24);
    addVoxel(0, -5.9, 0.1, 8.0, 1.0, 1.3, '#94a3b8', 0.85, 0.24);
    addVoxel(-3.6, 0, 0.1, 1.0, 12.0, 1.3, '#94a3b8', 0.85, 0.24);
    addVoxel(3.6, 0, 0.1, 1.0, 12.0, 1.3, '#94a3b8', 0.85, 0.24);
    // OG purple & blue emblem
    addVoxel(0, 1.2, 0.72, 4.4, 5.4, 0.25, '#1e1b4b', 0.2, 0.55);
    addVoxel(0, 2.0, 0.82, 2.4, 2.4, 0.2, '#8b5cf6', 0.35, 0.32, '#7c3aed', 0.25);
    addVoxel(0, 0.2, 0.82, 2.4, 1.2, 0.2, '#38bdf8', 0.35, 0.32, '#0ea5e9', 0.25);
    group.rotation.set(THREE.MathUtils.degToRad(90), THREE.MathUtils.degToRad(-20), 0);
    group.position.set(0.08, -0.05, 0.2);
  }

  return group;
}

export class MinecraftRig {
  public readonly root: THREE.Group;
  public readonly waistPivot: THREE.Group;
  public readonly pivots: Record<BodyPartId, THREE.Group>;
  public readonly raycastTargets: THREE.Mesh[] = [];

  private baseMaterial: THREE.MeshStandardMaterial;
  private overlayMaterial: THREE.MeshStandardMaterial;
  private texture: THREE.Texture | null = null;
  private armModel: ArmModel = 'classic';
  private outerMeshes: THREE.Mesh[] = [];
  private partMeshes: Record<BodyPartId, THREE.Mesh> = {} as Record<BodyPartId, THREE.Mesh>;
  private selectionHelper: THREE.LineSegments | null = null;
  private selectedPart: BodyPartId | null = 'head';

  private rightArmPropSlot: THREE.Group;
  private leftArmPropSlot: THREE.Group;
  private currentRightProp: PropType = 'none';
  private currentLeftProp: PropType = 'none';

  // Keep reference to inner geometries for proper disposal on arm model rebuild
  private geometries: THREE.BufferGeometry[] = [];

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'minecraft_character_root';

    this.waistPivot = new THREE.Group();
    this.waistPivot.position.set(0, 12 * PX, 0); // Hip height
    this.root.add(this.waistPivot);

    this.pivots = {
      body: new THREE.Group(),
      head: new THREE.Group(),
      rightArm: new THREE.Group(),
      leftArm: new THREE.Group(),
      rightLeg: new THREE.Group(),
      leftLeg: new THREE.Group(),
    };

    // Body rotates from waist upward
    this.pivots.body.position.set(0, 0, 0);
    this.waistPivot.add(this.pivots.body);

    // Head attaches to top of body (neck pivot)
    this.pivots.head.position.set(0, 12 * PX, 0);
    this.pivots.body.add(this.pivots.head);

    // Arms attach to upper torso (shoulder pivots)
    this.pivots.rightArm.position.set(-6 * PX, 10 * PX, 0);
    this.pivots.leftArm.position.set(6 * PX, 10 * PX, 0);
    this.pivots.body.add(this.pivots.rightArm);
    this.pivots.body.add(this.pivots.leftArm);

    // Legs attach to hip pivot inside waistPivot (independent of body lean)
    this.pivots.rightLeg.position.set(-2 * PX, 0, 0);
    this.pivots.leftLeg.position.set(2 * PX, 0, 0);
    this.waistPivot.add(this.pivots.rightLeg);
    this.waistPivot.add(this.pivots.leftLeg);

    this.rightArmPropSlot = new THREE.Group();
    this.rightArmPropSlot.position.set(0, -10 * PX, 0);
    this.pivots.rightArm.add(this.rightArmPropSlot);

    this.leftArmPropSlot = new THREE.Group();
    this.leftArmPropSlot.position.set(0, -10 * PX, 0);
    this.pivots.leftArm.add(this.leftArmPropSlot);

    this.baseMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.05,
      alphaTest: 0.5,
      side: THREE.FrontSide,
    });

    this.overlayMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.06,
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
    });

    this.buildGeometry('classic');
  }

  private clearMeshes() {
    (Object.keys(this.pivots) as BodyPartId[]).forEach((part) => {
      const p = this.pivots[part];
      const toRemove = p.children.filter(
        (child) => child instanceof THREE.Mesh
      );
      toRemove.forEach((m) => p.remove(m));
    });
    this.geometries.forEach((g) => g.dispose());
    this.geometries = [];
    this.outerMeshes = [];
    this.raycastTargets.length = 0;
  }

  public buildGeometry(armModel: ArmModel) {
    this.armModel = armModel;
    this.clearMeshes();

    const armW = armModel === 'slim' ? 3 : 4;
    const armOffsetX = 4 + armW / 2;

    this.pivots.rightArm.position.set(-armOffsetX * PX, 10 * PX, 0);
    this.pivots.leftArm.position.set(armOffsetX * PX, 10 * PX, 0);

    const registerPart = (
      part: BodyPartId,
      innerGeo: THREE.BoxGeometry,
      outerGeo: THREE.BoxGeometry,
      offsetY: number
    ) => {
      this.geometries.push(innerGeo, outerGeo);

      const inner = new THREE.Mesh(innerGeo, this.baseMaterial);
      inner.position.set(0, offsetY, 0);
      inner.castShadow = true;
      inner.receiveShadow = true;
      inner.userData.bodyPart = part;
      this.pivots[part].add(inner);

      const outer = new THREE.Mesh(outerGeo, this.overlayMaterial);
      outer.position.set(0, offsetY, 0);
      outer.castShadow = true;
      outer.receiveShadow = true;
      outer.userData.bodyPart = part;
      this.pivots[part].add(outer);

      this.partMeshes[part] = inner;
      this.outerMeshes.push(outer);
      this.raycastTargets.push(inner);
    };

    // Head: base (0,0), hat (32,0), pivot at bottom-center of head
    registerPart(
      'head',
      createMinecraftBoxGeometry(0, 0, 8, 8, 8, 0),
      createMinecraftBoxGeometry(32, 0, 8, 8, 8, 0.5),
      4 * PX
    );

    // Body: base (16,16), jacket (16,32), pivot at bottom-center of body
    registerPart(
      'body',
      createMinecraftBoxGeometry(16, 16, 8, 12, 4, 0),
      createMinecraftBoxGeometry(16, 32, 8, 12, 4, 0.28),
      6 * PX
    );

    // Right Arm: base (40,16), sleeve (40,32), pivot 2px down from top edge
    registerPart(
      'rightArm',
      createMinecraftBoxGeometry(40, 16, armW, 12, 4, 0),
      createMinecraftBoxGeometry(40, 32, armW, 12, 4, 0.26),
      -4 * PX
    );

    // Left Arm: base (32,48), sleeve (48,48)
    registerPart(
      'leftArm',
      createMinecraftBoxGeometry(32, 48, armW, 12, 4, 0),
      createMinecraftBoxGeometry(48, 48, armW, 12, 4, 0.26),
      -4 * PX
    );

    // Right Leg: base (0,16), pant (0,32), pivot at top-center of leg
    registerPart(
      'rightLeg',
      createMinecraftBoxGeometry(0, 16, 4, 12, 4, 0),
      createMinecraftBoxGeometry(0, 32, 4, 12, 4, 0.26),
      -6 * PX
    );

    // Left Leg: base (16,48), pant (0,48)
    registerPart(
      'leftLeg',
      createMinecraftBoxGeometry(16, 48, 4, 12, 4, 0),
      createMinecraftBoxGeometry(0, 48, 4, 12, 4, 0.26),
      -6 * PX
    );

    this.setSelectedPart(this.selectedPart);
  }

  public setArmModel(armModel: ArmModel) {
    if (this.armModel !== armModel) {
      this.buildGeometry(armModel);
    }
  }

  public setOuterLayerVisible(visible: boolean) {
    this.outerMeshes.forEach((m) => {
      m.visible = visible;
    });
  }

  public async setSkinDataUrl(
    dataUrl: string,
    maxAnisotropy = 4
  ): Promise<void> {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = dataUrl;
    });

    if (!img) return;

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);

    const nextTex = new THREE.CanvasTexture(canvas);
    nextTex.colorSpace = THREE.SRGBColorSpace;
    nextTex.magFilter = THREE.NearestFilter;
    nextTex.minFilter = THREE.NearestFilter;
    nextTex.generateMipmaps = false;
    nextTex.anisotropy = Math.min(maxAnisotropy, 16);
    nextTex.needsUpdate = true;

    if (this.texture) {
      this.texture.dispose();
    }
    this.texture = nextTex;
    this.baseMaterial.map = nextTex;
    this.baseMaterial.needsUpdate = true;
    this.overlayMaterial.map = nextTex;
    this.overlayMaterial.needsUpdate = true;
  }

  public applyPose(pose: PoseData, yOffset = 0, bodyYawDeg = 0) {
    (Object.keys(this.pivots) as BodyPartId[]).forEach((part) => {
      const r = pose[part];
      this.pivots[part].rotation.set(
        THREE.MathUtils.degToRad(r.x),
        THREE.MathUtils.degToRad(r.y),
        THREE.MathUtils.degToRad(r.z),
        'YXZ'
      );
    });
    this.root.position.y = yOffset;
    this.root.rotation.y = THREE.MathUtils.degToRad(bodyYawDeg);
  }

  public setProps(rightProp: PropType, leftProp: PropType) {
    if (this.currentRightProp !== rightProp) {
      this.currentRightProp = rightProp;
      this.disposePropGroup(this.rightArmPropSlot);
      const mesh = createVoxelPropMesh(rightProp);
      if (mesh) this.rightArmPropSlot.add(mesh);
    }

    if (this.currentLeftProp !== leftProp) {
      this.currentLeftProp = leftProp;
      this.disposePropGroup(this.leftArmPropSlot);
      const mesh = createVoxelPropMesh(leftProp);
      if (mesh) this.leftArmPropSlot.add(mesh);
    }
  }

  private disposePropGroup(slot: THREE.Group) {
    while (slot.children.length > 0) {
      const child = slot.children[0];
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      slot.remove(child);
    }
  }

  public setSelectedPart(part: BodyPartId | null) {
    this.selectedPart = part;

    if (this.selectionHelper) {
      this.selectionHelper.parent?.remove(this.selectionHelper);
      this.selectionHelper.geometry.dispose();
      (this.selectionHelper.material as THREE.Material).dispose();
      this.selectionHelper = null;
    }

    if (!part || !this.partMeshes[part]) return;

    const target = this.partMeshes[part];
    const edges = new THREE.EdgesGeometry(target.geometry);
    const mat = new THREE.LineBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.75,
      depthTest: true,
    });
    const wire = new THREE.LineSegments(edges, mat);
    wire.position.copy(target.position);
    wire.scale.setScalar(1.045);
    wire.userData.isHelper = true;
    this.pivots[part].add(wire);
    this.selectionHelper = wire;
  }

  public setSelectionHelperVisible(visible: boolean) {
    if (this.selectionHelper) {
      this.selectionHelper.visible = visible;
    }
  }

  public dispose() {
    this.clearMeshes();
    this.disposePropGroup(this.rightArmPropSlot);
    this.disposePropGroup(this.leftArmPropSlot);
    if (this.selectionHelper) {
      this.selectionHelper.geometry.dispose();
      (this.selectionHelper.material as THREE.Material).dispose();
    }
    this.texture?.dispose();
    this.baseMaterial.dispose();
    this.overlayMaterial.dispose();
  }
}
