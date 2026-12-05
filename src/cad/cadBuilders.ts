import * as THREE from 'three';
import {
  BasisTag,
  FLYWHEEL_MATERIALS,
  FlywheelMaterialId,
  IMPELLER_MATERIALS,
  ImpellerMaterialId,
  SystemId,
} from '../engineering/physics';

export interface PartMeta {
  id: string;
  name: string;
  spec: string;
  materialLabel: string;
  basis: BasisTag;
  baseY: number;
  baseZ: number;
  explodeDy: number;
  explodeDz: number;
  anchor: [number, number, number];
  spinDir: 1 | -1 | 0;
  isImpeller?: boolean;
  isCriticalTarget?: boolean;
  showCallout?: boolean;
  isTieRod?: boolean;
  isExternalCircuit?: boolean;
}

export interface FlowStream {
  mode: 'planar' | 'proton' | 'externalCircuit';
  points: THREE.Points;
  pts: [number, number][];
  cum: number[];
  totalLen: number;
  zOffset: number;
  count: number;
  speed: number;
}

export interface CadAssembly {
  system: SystemId;
  root: THREE.Group;
  parts: THREE.Group[];
  explodeAxis: 'y' | 'z';
  midOffset: number;
  camPos: [number, number, number];
  subtitle: string;
  flowStreams: FlowStream[];
  tieRodGroup?: THREE.Group;
  tieRodBaseSpan?: number;
  pemFrontGroup?: THREE.Group;
  pemBackGroup?: THREE.Group;
  pemAnodeCollector?: THREE.Group;
  pemCathodeCollector?: THREE.Group;
  extCircuitGroup?: THREE.Group;
  extCircuitSpanRail?: THREE.Mesh;
  extCircuitBaseSpan?: number;
  extCircuitLoadBlock?: THREE.Mesh;
  extAnodeLead?: THREE.Mesh;
  extAnodeRiser?: THREE.Mesh;
  extCathodeLead?: THREE.Mesh;
  extCathodeRiser?: THREE.Mesh;
}

export interface CadMaterialSet {
  alu: THREE.MeshStandardMaterial;
  pbt: THREE.MeshStandardMaterial;
  cu: THREE.MeshStandardMaterial;
  ss: THREE.MeshStandardMaterial;
  nd: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  flyRotor: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  epdm: THREE.MeshStandardMaterial;
  pcb: THREE.MeshStandardMaterial;
  acr: THREE.MeshPhysicalMaterial;
  fail: THREE.MeshStandardMaterial;
  // PEM-specific materials
  anodizedBlue: THREE.MeshStandardMaterial;
  insul: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  titanium: THREE.MeshStandardMaterial;
  groove: THREE.MeshStandardMaterial;
  viton: THREE.MeshStandardMaterial;
  gdl: THREE.MeshStandardMaterial;
  ptCatalyst: THREE.MeshStandardMaterial;
  pemMembrane: THREE.MeshPhysicalMaterial;
  h2Glow: THREE.MeshStandardMaterial;
  airGlow: THREE.MeshStandardMaterial;
  coolGlow: THREE.MeshStandardMaterial;
  electronGlow: THREE.MeshStandardMaterial;
  weaveTexture: THREE.CanvasTexture;
}

function createCarbonWeaveTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#121214';
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#2e3138' : '#1b1d22';
        ctx.fillRect(i * 16 + 2, j * 16 + 2, 12, 12);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 14);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCadMaterials(
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): CadMaterialSet {
  const std = (
    color: number,
    metalness: number,
    roughness: number,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {},
  ) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      ...extra,
    });

  const weaveTexture = createCarbonWeaveTexture(maxAnisotropy);

  return {
    alu: std(0xb9bec6, 0.92, 0.36),
    pbt: std(0x181b20, 0.08, 0.52),
    cu: std(0xc26e3d, 0.96, 0.25),
    ss: std(0xdde2e8, 0.98, 0.16),
    nd: std(0x888d94, 0.95, 0.26),
    steel: std(0x6d7580, 0.94, 0.38, { side: THREE.DoubleSide }),
    flyRotor: std(0x6d7580, 0.94, 0.34, { side: THREE.DoubleSide }),
    dark: std(0x262c34, 0.85, 0.5),
    brass: std(0xcea533, 0.96, 0.28),
    epdm: std(0x0b0c0e, 0.02, 0.92),
    pcb: std(0x13422b, 0.18, 0.62),
    acr: new THREE.MeshPhysicalMaterial({
      color: 0xa6dcff,
      metalness: 0.0,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 0.9,
      ior: 1.49,
      thickness: 0.4,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    fail: std(0xff2b2b, 0.25, 0.3, {
      emissive: 0x990000,
      emissiveIntensity: 1.1,
    }),
    anodizedBlue: std(0x1d5aa6, 0.85, 0.32),
    insul: std(0xd97706, 0.12, 0.65),
    graphite: std(0x4a4e55, 0.55, 0.42),
    titanium: std(0xa4aab0, 0.96, 0.28),
    groove: std(0x090a0c, 0.2, 0.8),
    viton: std(0x1f3a2b, 0.04, 0.88),
    gdl: std(0xffffff, 0.18, 0.84, {
      map: weaveTexture,
      bumpMap: weaveTexture,
      bumpScale: 0.03,
    }),
    ptCatalyst: std(0x3a3d46, 0.95, 0.25),
    pemMembrane: new THREE.MeshPhysicalMaterial({
      color: 0xcdeeff,
      metalness: 0,
      roughness: 0.15,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    h2Glow: std(0x22d3ee, 0.6, 0.3, { emissive: 0x0a5566 }),
    airGlow: std(0xffb020, 0.6, 0.3, { emissive: 0x6b3a00 }),
    coolGlow: std(0x3b82f6, 0.6, 0.3, { emissive: 0x0b2a66 }),
    electronGlow: std(0x34d399, 0.45, 0.25, { emissive: 0x10b981, emissiveIntensity: 0.9 }),
    weaveTexture,
  };
}

function sweepY(shape: THREE.Shape, height: number, bevel = false): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: bevel,
    bevelThickness: bevel ? 0.03 : 0,
    bevelSize: bevel ? 0.03 : 0,
    bevelSegments: bevel ? 2 : 1,
    curveSegments: 48,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height / 2, 0);
  return geo;
}

function ringGeo(ro: number, ri: number, height: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, ro, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, ri, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return sweepY(shape, height);
}

function rectPath<T extends THREE.Path>(path: T, w: number, d: number): T {
  path.moveTo(-w / 2, -d / 2);
  path.lineTo(w / 2, -d / 2);
  path.lineTo(w / 2, d / 2);
  path.lineTo(-w / 2, d / 2);
  path.closePath();
  return path;
}

function rectRing(w: number, d: number, iw: number, id: number, h: number): THREE.ExtrudeGeometry {
  const shape = rectPath(new THREE.Shape(), w, d);
  shape.holes.push(rectPath(new THREE.Path(), iw, id));
  return sweepY(shape, h);
}

function addMesh(
  group: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  ry = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (ry !== 0) mesh.rotation.y = ry;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.baseMaterial = mat;
  group.add(mesh);
  return mesh;
}

function radialPlace(
  count: number,
  radius: number,
  fn: (x: number, z: number, angle: number, idx: number) => void,
) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    fn(Math.cos(angle) * radius, Math.sin(angle) * radius, angle, i);
  }
}

function createPart(
  root: THREE.Group,
  parts: THREE.Group[],
  meta: PartMeta,
  build: (g: THREE.Group) => void,
): THREE.Group {
  const g = new THREE.Group();
  build(g);
  g.position.set(0, meta.baseY, meta.baseZ);
  g.userData = { showCallout: true, ...meta };
  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.userData.partId = meta.id;
    }
  });
  root.add(g);
  parts.push(g);
  return g;
}

// ---------- 1. 40x40x56mm Counter-Rotating Fan ----------
export function buildFanAssembly(mats: CadMaterialSet): CadAssembly {
  const root = new THREE.Group();
  const parts: THREE.Group[] = [];

  createPart(
    root,
    parts,
    {
      id: 'fan-frame',
      name: 'Die-Cast Outer Housing',
      spec: '40 × 40 × 56 mm · Plastic UL 94 V-0 / ADC12 · 0.5 mm tip clearance',
      materialLabel: 'ADC12 Aluminum / UL 94 V-0 Plastic',
      basis: 'Design Assumption',
      baseY: 0,
      baseZ: 0,
      explodeDy: -2.4,
      explodeDz: 0,
      anchor: [2.0, 0, 0],
      spinDir: 0,
    },
    (g) => {
      const s = rectPath(new THREE.Shape(), 4.0, 4.0);
      const bore = new THREE.Path();
      bore.absarc(0, 0, 1.72, 0, Math.PI * 2, true);
      s.holes.push(bore);
      const corners: [number, number][] = [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ];
      corners.forEach(([cx, cz]) => {
        const hole = new THREE.Path();
        hole.absarc(cx * 1.78, cz * 1.78, 0.13, 0, Math.PI * 2, true);
        s.holes.push(hole);
      });
      addMesh(g, sweepY(s, 3.2, true), mats.alu);
      addMesh(g, new THREE.CylinderGeometry(0.52, 0.52, 0.48, 36), mats.alu, 0, 0, 0);
      [90, 210, 330].forEach((deg) => {
        const a = (deg * Math.PI) / 180;
        addMesh(
          g,
          new THREE.BoxGeometry(1.26, 0.44, 0.14),
          mats.alu,
          Math.cos(a) * 1.12,
          0,
          Math.sin(a) * 1.12,
          -a,
        );
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fan-stator-rear',
      name: 'Rear Stator & 9-Slot Cu Windings',
      spec: 'Counter-rotating stage · laminated core + Cu coils',
      materialLabel: 'Electrical Steel + Copper',
      basis: 'Datasheet',
      baseY: -0.65,
      baseZ: 0,
      explodeDy: -1.4,
      explodeDz: 0,
      anchor: [0.95, 0, 0],
      spinDir: 0,
    },
    (g) => {
      addMesh(g, ringGeo(0.52, 0.22, 0.38), mats.dark);
      radialPlace(9, 0.68, (x, z) => {
        addMesh(g, new THREE.CylinderGeometry(0.14, 0.14, 0.44, 20), mats.cu, x, 0, z);
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fan-bearing-lower',
      name: 'Lower Dual Ball Bearing',
      spec: 'AISI 440C stainless · 4 mm bore · shielded',
      materialLabel: 'AISI 440C Stainless Steel',
      basis: 'Design Assumption',
      baseY: -1.15,
      baseZ: 0,
      explodeDy: -3.2,
      explodeDz: 0,
      anchor: [0.24, 0, 0],
      spinDir: 0,
    },
    (g) => {
      addMesh(g, ringGeo(0.24, 0.1, 0.18), mats.ss);
      const ballGeo = new THREE.SphereGeometry(0.045, 12, 12);
      radialPlace(8, 0.17, (x, z) => {
        addMesh(g, ballGeo, mats.ss, x, 0, z);
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fan-impeller-rear',
      name: 'Rear Counter-Rotating Impeller',
      spec: '9 swept blades · 10,400–15,400 RPM nominal band',
      materialLabel: 'PBT-GF30 (assumed)',
      basis: 'Datasheet',
      baseY: -0.95,
      baseZ: 0,
      explodeDy: -4.4,
      explodeDz: 0,
      anchor: [1.52, 0, 0],
      spinDir: -1,
      isImpeller: true,
      isCriticalTarget: true,
    },
    (g) => {
      addMesh(g, ringGeo(1.02, 0.88, 0.48), mats.pbt);
      addMesh(g, new THREE.CylinderGeometry(1.02, 1.02, 0.08, 44), mats.pbt, 0, -0.26, 0);
      radialPlace(9, 1.34, (x, z, a) => {
        const piv = new THREE.Group();
        piv.position.set(x, 0, z);
        piv.rotation.y = -a;
        const blade = addMesh(piv, new THREE.BoxGeometry(0.62, 0.035, 0.34), mats.pbt);
        blade.rotation.x = -0.52;
        g.add(piv);
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fan-stator-front',
      name: 'Front Stator Windings',
      spec: 'Primary stage · 9-slot enamelled Cu windings',
      materialLabel: 'Enamelled Copper + Core',
      basis: 'Datasheet',
      baseY: 0.55,
      baseZ: 0,
      explodeDy: 1.2,
      explodeDz: 0,
      anchor: [0.95, 0, 0],
      spinDir: 0,
    },
    (g) => {
      addMesh(g, ringGeo(0.52, 0.22, 0.4), mats.dark);
      radialPlace(9, 0.68, (x, z) => {
        addMesh(g, new THREE.CylinderGeometry(0.145, 0.145, 0.46, 20), mats.cu, x, 0, z);
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fan-rotor-magnet',
      name: 'Neodymium Magnet Rotor & Shaft',
      spec: 'N42SH ring · 8 poles · precision stainless shaft',
      materialLabel: 'NdFeB N42SH + 440C Shaft',
      basis: 'Datasheet',
      baseY: 0.72,
      baseZ: 0,
      explodeDy: 2.4,
      explodeDz: 0,
      anchor: [0.98, 0, 0],
      spinDir: 1,
      isCriticalTarget: true,
    },
    (g) => {
      addMesh(g, ringGeo(0.96, 0.87, 0.44), mats.nd);
      addMesh(g, new THREE.CylinderGeometry(0.1, 0.1, 2.3, 24), mats.ss, 0, -0.25, 0);
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fan-bearing-upper',
      name: 'Upper Dual Ball Bearing',
      spec: 'AISI 440C · grease packed · 40,000 h ref life',
      materialLabel: 'AISI 440C Stainless Steel',
      basis: 'Design Assumption',
      baseY: 1.15,
      baseZ: 0,
      explodeDy: 3.4,
      explodeDz: 0,
      anchor: [0.24, 0, 0],
      spinDir: 0,
    },
    (g) => {
      addMesh(g, ringGeo(0.24, 0.1, 0.18), mats.ss);
      const ballGeo = new THREE.SphereGeometry(0.045, 12, 12);
      radialPlace(8, 0.17, (x, z) => {
        addMesh(g, ballGeo, mats.ss, x, 0, z);
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fan-impeller-front',
      name: 'Front Impeller (11 Blades)',
      spec: '14,000–17,000 RPM · UL 94 V-0 polymer',
      materialLabel: 'PBT-GF30 (assumed)',
      basis: 'Design Assumption',
      baseY: 1.05,
      baseZ: 0,
      explodeDy: 4.5,
      explodeDz: 0,
      anchor: [1.56, 0.25, 0],
      spinDir: 1,
      isImpeller: true,
      isCriticalTarget: true,
    },
    (g) => {
      addMesh(g, ringGeo(1.08, 0.96, 0.52), mats.pbt);
      addMesh(g, new THREE.CylinderGeometry(1.08, 1.08, 0.08, 44), mats.pbt, 0, 0.29, 0);
      radialPlace(11, 1.37, (x, z, a) => {
        const piv = new THREE.Group();
        piv.position.set(x, 0.02, z);
        piv.rotation.y = -a;
        const blade = addMesh(piv, new THREE.BoxGeometry(0.62, 0.035, 0.36), mats.pbt);
        blade.rotation.x = 0.55;
        g.add(piv);
      });
    },
  );

  return {
    system: 'fan',
    root,
    parts,
    explodeAxis: 'y',
    midOffset: 0.2,
    camPos: [7.6, 4.8, 9.6],
    subtitle: '40 × 40 × 56 mm counter-rotating dual-rotor BLDC · Delta / Sanyo Denki specs',
    flowStreams: [],
  };
}

// ---------- 2. 1000W-Class Liquid Cold Plate ----------
export function buildPlateAssembly(mats: CadMaterialSet): CadAssembly {
  const root = new THREE.Group();
  const parts: THREE.Group[] = [];

  createPart(
    root,
    parts,
    {
      id: 'plate-copper-base',
      name: 'Copper Micro-Channel Base',
      spec: '83 × 70 × 16.3 mm · <0.1 mm flatness · 1.5–3 mm baseplate',
      materialLabel: 'Copper (C11000 typical; confirm BOM)',
      basis: 'Datasheet',
      baseY: 0,
      baseZ: 0,
      explodeDy: -1.1,
      explodeDz: 0,
      anchor: [2.5, 0.1, 0],
      spinDir: 0,
      isCriticalTarget: true,
    },
    (g) => {
      addMesh(g, new THREE.BoxGeometry(5.0, 0.36, 4.2), mats.cu);
      const finGeo = new THREE.BoxGeometry(3.5, 0.26, 0.06);
      for (let i = 0; i < 24; i++) {
        addMesh(g, finGeo, mats.cu, 0, 0.31, -1.35 + i * 0.117);
      }
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'plate-epdm-gasket',
      name: 'EPDM O-Ring Seal Gasket',
      spec: '70 Shore A · 15–30% compression · confirm wetted BOM',
      materialLabel: 'EPDM Elastomer (typical)',
      basis: 'Design Assumption',
      baseY: 0.44,
      baseZ: 0,
      explodeDy: 0.2,
      explodeDz: 0,
      anchor: [2.45, 0, 0],
      spinDir: 0,
      isCriticalTarget: true,
    },
    (g) => {
      addMesh(g, rectRing(4.85, 4.05, 3.85, 3.1, 0.08), mats.epdm);
      addMesh(g, rectRing(4.1, 3.35, 3.9, 3.15, 0.07), mats.epdm, 0, 0.07, 0);
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'plate-acrylic-manifold',
      name: 'Clear Top Flow Manifold',
      spec: 'PMMA / SS cover · max 1.5 m/s inlet velocity',
      materialLabel: 'Optical Grade PMMA Acrylic',
      basis: 'Design Assumption',
      baseY: 0.5,
      baseZ: 0,
      explodeDy: 1.5,
      explodeDz: 0,
      anchor: [2.5, 0.4, 0],
      spinDir: 0,
    },
    (g) => {
      const wall = addMesh(g, rectRing(5.0, 4.2, 3.85, 3.1, 0.68), mats.acr, 0, 0.34, 0);
      wall.renderOrder = 2;
      const cap = addMesh(g, new THREE.BoxGeometry(5.0, 0.2, 4.2), mats.acr, 0, 0.78, 0);
      cap.renderOrder = 3;
      const baffle = addMesh(g, new THREE.BoxGeometry(0.12, 0.52, 2.5), mats.acr, 0, 0.38, 0);
      baffle.renderOrder = 2;
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'plate-brass-fittings',
      name: 'G1/4 Inlet / Outlet Fittings',
      spec: '2 LPM @ 8 kPa nominal · 30 °C inlet',
      materialLabel: 'C36000 Brass / Stainless',
      basis: 'Datasheet',
      baseY: 1.38,
      baseZ: 0,
      explodeDy: 2.9,
      explodeDz: 0,
      anchor: [1.55, 0.45, 0],
      spinDir: 0,
    },
    (g) => {
      [-1.55, 1.55].forEach((x) => {
        addMesh(g, new THREE.CylinderGeometry(0.36, 0.36, 0.2, 6), mats.brass, x, 0.1, 0);
        addMesh(g, new THREE.CylinderGeometry(0.22, 0.22, 0.7, 28), mats.brass, x, 0.5, 0);
        addMesh(g, new THREE.CylinderGeometry(0.29, 0.26, 0.1, 28), mats.brass, x, 0.78, 0);
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'plate-fasteners',
      name: 'M3 Perimeter Retention Bolts',
      spec: '4× stainless SHCS · cross-pattern torque sequence',
      materialLabel: 'A2-70 Stainless Steel',
      basis: 'Design Assumption',
      baseY: 1.4,
      baseZ: 0,
      explodeDy: 3.9,
      explodeDz: 0,
      anchor: [2.2, 0.15, 1.8],
      spinDir: 0,
    },
    (g) => {
      const bolts: [number, number][] = [
        [2.2, 1.8],
        [-2.2, 1.8],
        [2.2, -1.8],
        [-2.2, -1.8],
      ];
      const headGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.14, 16);
      const shankGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.9, 16);
      bolts.forEach(([bx, bz]) => {
        addMesh(g, headGeo, mats.ss, bx, 0.1, bz);
        addMesh(g, shankGeo, mats.ss, bx, -0.4, bz);
      });
    },
  );

  return {
    system: 'plate',
    root,
    parts,
    explodeAxis: 'y',
    midOffset: 1.2,
    camPos: [8.2, 5.2, 9.6],
    subtitle: 'OCP OAI & ToneCooling 1000W-class liquid cold plate · 1.5 m/s velocity limit',
    flowStreams: [],
  };
}

// ---------- 3. Kinetic Flywheel UPS Rotor ----------
export function buildFlywheelAssembly(mats: CadMaterialSet): CadAssembly {
  const root = new THREE.Group();
  const parts: THREE.Group[] = [];

  createPart(
    root,
    parts,
    {
      id: 'fly-containment',
      name: 'Steel Burst Containment Shield',
      spec: 'Thick steel shield sized to 8.63 MJ KE · cutaway inspection',
      materialLabel: 'Structural Alloy Steel',
      basis: 'Design Assumption',
      baseY: 0,
      baseZ: 0,
      explodeDy: -3.5,
      explodeDz: 0,
      anchor: [3.65, -0.35, 0],
      spinDir: 0,
    },
    (g) => {
      // 260-degree cutaway thick burst containment sleeve + bottom plate
      const shieldGeo = new THREE.CylinderGeometry(3.65, 3.65, 2.0, 56, 1, true, 0.6, Math.PI * 1.48);
      addMesh(g, shieldGeo, mats.steel, 0, 0, 0);
      addMesh(g, ringGeo(3.68, 3.35, 0.24), mats.dark, 0, -0.92, 0);
      addMesh(g, ringGeo(3.68, 3.35, 0.2), mats.dark, 0, 0.92, 0);
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fly-vacuum-chamber',
      name: 'Vacuum Chamber Shell (1–10 Pa)',
      spec: '1–10 Pa (0.01–0.1 mbar) · windage & heating containment',
      materialLabel: 'Sealed Vacuum Vessel',
      basis: 'Design Assumption',
      baseY: -0.05,
      baseZ: 0,
      explodeDy: -2.4,
      explodeDz: 0,
      anchor: [3.26, 0.25, 0],
      spinDir: 0,
      isCriticalTarget: true,
    },
    (g) => {
      const vacGeo = new THREE.CylinderGeometry(3.26, 3.26, 1.55, 48, 1, true, 0.45, Math.PI * 1.55);
      const wall = addMesh(g, vacGeo, mats.acr, 0, 0, 0);
      wall.renderOrder = 2;
      // Vacuum pump port flange
      const port = new THREE.CylinderGeometry(0.28, 0.28, 0.42, 24);
      port.rotateZ(Math.PI / 2);
      addMesh(g, port, mats.ss, -3.4, -0.2, 0);
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fly-stator-ring',
      name: 'PM Motor/Generator Cu Stator',
      spec: 'High-speed PM synchronous machine · 18 Cu stator coils',
      materialLabel: 'Enamelled Copper + Laminated Steel',
      basis: 'Datasheet',
      baseY: -0.82,
      baseZ: 0,
      explodeDy: -1.4,
      explodeDz: 0,
      anchor: [2.1, 0.05, 0],
      spinDir: 0,
    },
    (g) => {
      addMesh(g, ringGeo(2.3, 1.05, 0.14), mats.dark, 0, -0.12, 0);
      const coilGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.36, 20);
      radialPlace(18, 1.7, (x, z) => {
        addMesh(g, coilGeo, mats.cu, x, 0.1, z);
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fly-mag-coupler',
      name: 'NdFeB Rotor Poles & Yoke',
      spec: '16 NdFeB permanent magnet poles · Vycon/PM sync architecture',
      materialLabel: 'NdFeB Magnet Array + Steel Yoke',
      basis: 'Datasheet',
      baseY: -0.36,
      baseZ: 0,
      explodeDy: -0.5,
      explodeDz: 0,
      anchor: [2.2, 0, 0],
      spinDir: 1,
    },
    (g) => {
      addMesh(g, ringGeo(2.2, 1.15, 0.11), mats.steel, 0, -0.08, 0);
      const segGeo = new THREE.BoxGeometry(0.32, 0.15, 0.22);
      radialPlace(16, 1.7, (x, z, a) => {
        addMesh(g, segGeo, mats.nd, x, 0.03, z, -a);
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fly-amb-lower',
      name: 'Active Magnetic Bearings (AMB)',
      spec: '0.5–1.0 mm radial air gap · frictionless EM levitation',
      materialLabel: 'EM Pole Laminations + Cu Coils',
      basis: 'Design Assumption',
      baseY: -0.56,
      baseZ: 0,
      explodeDy: 0.45,
      explodeDz: 0,
      anchor: [0.95, 0, 0],
      spinDir: 0,
      isCriticalTarget: true,
    },
    (g) => {
      addMesh(g, ringGeo(0.95, 0.48, 0.22), mats.dark, 0, 0, 0);
      radialPlace(8, 0.72, (x, z) => {
        addMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.26, 16), mats.cu, x, 0, z);
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fly-touchdown',
      name: 'Touchdown Backup Ball Bearings',
      spec: '0.2–0.25 mm radial gap · emergency spin-down catch',
      materialLabel: 'Ceramic-Hybrid Bearing Steel',
      basis: 'Design Assumption',
      baseY: -0.25,
      baseZ: 0,
      explodeDy: 1.2,
      explodeDz: 0,
      anchor: [0.58, 0, 0],
      spinDir: 0,
      isCriticalTarget: true,
    },
    (g) => {
      addMesh(g, ringGeo(0.58, 0.36, 0.16), mats.ss, 0, 0, 0);
      const ballGeo = new THREE.SphereGeometry(0.055, 12, 12);
      radialPlace(12, 0.47, (x, z) => {
        addMesh(g, ballGeo, mats.ss, x, 0, z);
      });
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fly-steel-disc',
      name: 'Forged 4340 Rotor Disc (350 kg)',
      spec: 'r = 0.30 m · I = 15.75 kg·m² · 8.63 MJ @ 10k RPM',
      materialLabel: 'AISI 4340 Forged Steel (Design Example)',
      basis: 'Worked Example',
      baseY: 0.12,
      baseZ: 0,
      explodeDy: 2.1,
      explodeDz: 0,
      anchor: [3.0, 0, 0],
      spinDir: 1,
      isCriticalTarget: true,
    },
    (g) => {
      const profile = [
        [0.34, -0.26],
        [0.82, -0.26],
        [0.82, -0.09],
        [2.28, -0.09],
        [2.28, -0.38],
        [3.0, -0.38],
        [3.0, 0.38],
        [2.28, 0.38],
        [2.28, 0.09],
        [0.82, 0.09],
        [0.82, 0.26],
        [0.34, 0.26],
        [0.34, -0.26],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const lathe = new THREE.LatheGeometry(profile, 72);
      addMesh(g, lathe, mats.flyRotor);
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'fly-shaft-cap',
      name: 'Drive Shaft & Upper AMB Hub',
      spec: 'ISO 21940-11 G1.0 balance target · UL 1778 / IEC 62040',
      materialLabel: '4340 / Stainless Shaft',
      basis: 'Worked Example',
      baseY: 0.2,
      baseZ: 0,
      explodeDy: 3.4,
      explodeDz: 0,
      anchor: [0.38, 0.7, 0],
      spinDir: 1,
      isCriticalTarget: true,
    },
    (g) => {
      addMesh(g, new THREE.CylinderGeometry(0.32, 0.32, 2.0, 32), mats.ss, 0, 0.42, 0);
      addMesh(g, new THREE.CylinderGeometry(0.56, 0.56, 0.14, 32), mats.ss, 0, 1.05, 0);
    },
  );

  return {
    system: 'fly',
    root,
    parts,
    explodeAxis: 'y',
    midOffset: 0.2,
    camPos: [9.2, 5.4, 11.2],
    subtitle: '350 kg 4340 steel flywheel (r = 0.30 m) · AMB, touchdown, vacuum chamber & burst shield',
    flowStreams: [],
  };
}

// ---------- 4. OCP ORv3 3 kW Power Shelf & Rectifier ----------
export function buildOrv3Assembly(mats: CadMaterialSet): CadAssembly {
  const root = new THREE.Group();
  const parts: THREE.Group[] = [];

  createPart(
    root,
    parts,
    {
      id: 'orv3-shelf-chassis',
      name: 'ORv3 Power Shelf Chassis',
      spec: '6-bay OCP shelf · 3-phase Δ 180–305V / Y 360–528V',
      materialLabel: 'Galvanized / Brushed Steel',
      basis: 'Datasheet',
      baseY: 0,
      baseZ: -0.4,
      explodeDy: 0,
      explodeDz: -3.0,
      anchor: [3.2, 0.5, -0.4],
      spinDir: 0,
    },
    (g) => {
      // Bottom, top, sides of 21-inch shelf bay
      addMesh(g, new THREE.BoxGeometry(6.4, 0.1, 4.0), mats.steel, 0, -0.65, 0);
      addMesh(g, new THREE.BoxGeometry(6.4, 0.1, 4.0), mats.steel, 0, 0.65, 0);
      addMesh(g, new THREE.BoxGeometry(0.12, 1.3, 4.0), mats.steel, -3.14, 0, 0);
      addMesh(g, new THREE.BoxGeometry(0.12, 1.3, 4.0), mats.steel, 3.14, 0, 0);
      // Rack mounting ears
      addMesh(g, new THREE.BoxGeometry(0.45, 1.3, 0.12), mats.alu, -3.4, 0, 1.94);
      addMesh(g, new THREE.BoxGeometry(0.45, 1.3, 0.12), mats.alu, 3.4, 0, 1.94);
      // Bay divider fins
      for (let i = -2; i <= 2; i++) {
        addMesh(g, new THREE.BoxGeometry(0.05, 1.18, 3.8), mats.dark, i * 1.04, 0, 0);
      }
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'orv3-rear-busbar',
      name: '50V / 48V Rear Blind-Mate Busbar',
      spec: '50 V AC bus · 48 V BBU bus · >97.5% peak eff.',
      materialLabel: 'Silver-Plated C11000 Copper',
      basis: 'Datasheet',
      baseY: 0,
      baseZ: -2.4,
      explodeDy: 0,
      explodeDz: -4.8,
      anchor: [2.6, 0.2, -2.4],
      spinDir: 0,
    },
    (g) => {
      addMesh(g, new THREE.BoxGeometry(5.8, 0.55, 0.16), mats.dark, 0, 0, 0);
      addMesh(g, new THREE.BoxGeometry(5.6, 0.14, 0.28), mats.cu, 0, 0.18, 0.12);
      addMesh(g, new THREE.BoxGeometry(5.6, 0.14, 0.28), mats.cu, 0, -0.18, 0.12);
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'orv3-rectifier-shell',
      name: '3 kW Rectifier Module Enclosure',
      spec: 'Single-phase 200–277 V ±10% · PF ≥ 0.98',
      materialLabel: 'Extruded Aluminum + Bezel',
      basis: 'Datasheet',
      baseY: 0,
      baseZ: 0.1,
      explodeDy: 0,
      explodeDz: 0.4,
      anchor: [0.55, 0.55, 0.1],
      spinDir: 0,
      isCriticalTarget: true,
    },
    (g) => {
      // Hero center module shell
      addMesh(g, new THREE.BoxGeometry(0.95, 0.08, 3.5), mats.alu, 0, -0.52, 0);
      addMesh(g, new THREE.BoxGeometry(0.08, 1.05, 3.5), mats.alu, -0.45, 0, 0);
      addMesh(g, new THREE.BoxGeometry(0.08, 1.05, 3.5), mats.alu, 0.45, 0, 0);
      // Perforated front latch handle
      addMesh(g, new THREE.BoxGeometry(0.95, 1.08, 0.12), mats.dark, 0, 0, 1.76);
      addMesh(g, new THREE.BoxGeometry(0.14, 0.65, 0.22), mats.brass, 0.32, 0, 1.88);
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'orv3-pcb-heatsink',
      name: 'PFC / LLC PCB & Finned Heatsinks',
      spec: '96.5% full-load eff w/ fan · GaN/SiC power stage',
      materialLabel: 'FR4 PCB + Anodized Al Heatsinks',
      basis: 'Design Assumption',
      baseY: -0.08,
      baseZ: 0.1,
      explodeDy: 0,
      explodeDz: 2.3,
      anchor: [0.42, 0.25, 0.1],
      spinDir: 0,
      isCriticalTarget: true,
    },
    (g) => {
      addMesh(g, new THREE.BoxGeometry(0.82, 0.08, 3.2), mats.pcb, 0, -0.35, 0);
      // Bulk capacitors
      [-0.2, 0.18].forEach((x) => {
        addMesh(g, new THREE.CylinderGeometry(0.14, 0.14, 0.48, 20), mats.dark, x, -0.05, 0.8);
      });
      // Toroidal choke
      addMesh(g, new THREE.TorusGeometry(0.2, 0.08, 14, 28), mats.cu, 0, -0.04, -0.15);
      // Extruded finned heatsink
      for (let i = -3; i <= 3; i++) {
        addMesh(g, new THREE.BoxGeometry(0.04, 0.56, 1.45), mats.alu, i * 0.1, 0.04, -0.75);
      }
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'orv3-output-connector',
      name: '50V Blind-Mate Card-Edge Fingers',
      spec: '60 A DC output stage · hot-swap contact',
      materialLabel: 'Gold/Silver-Plated Copper',
      basis: 'Datasheet',
      baseY: -0.1,
      baseZ: -1.65,
      explodeDy: 0,
      explodeDz: 1.3,
      anchor: [0.35, 0, -1.65],
      spinDir: 0,
    },
    (g) => {
      addMesh(g, new THREE.BoxGeometry(0.75, 0.35, 0.35), mats.dark, 0, 0, 0);
      addMesh(g, new THREE.BoxGeometry(0.6, 0.08, 0.45), mats.cu, 0, 0.08, -0.2);
      addMesh(g, new THREE.BoxGeometry(0.6, 0.08, 0.45), mats.cu, 0, -0.08, -0.2);
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'orv3-cooling-fan',
      name: 'Module 40×40 mm Cooling Fan',
      spec: '12 V DC intake fan · included in 96.5% full-load eff.',
      materialLabel: 'UL 94 V-0 Polymer + Cu Stator',
      basis: 'Datasheet',
      baseY: 0,
      baseZ: 1.55,
      explodeDy: 0,
      explodeDz: 4.1,
      anchor: [0.45, 0, 1.55],
      spinDir: 1,
      isCriticalTarget: true,
    },
    (g) => {
      const s = rectPath(new THREE.Shape(), 0.85, 0.85);
      const hole = new THREE.Path();
      hole.absarc(0, 0, 0.36, 0, Math.PI * 2, true);
      s.holes.push(hole);
      const frame = new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false, curveSegments: 32 });
      frame.translate(0, 0, -0.2);
      addMesh(g, frame, mats.dark);
      const hub = new THREE.CylinderGeometry(0.15, 0.15, 0.34, 24);
      hub.rotateX(Math.PI / 2);
      addMesh(g, hub, mats.pbt);
    },
  );

  return {
    system: 'orv3',
    root,
    parts,
    explodeAxis: 'z',
    midOffset: 0,
    camPos: [8.8, 5.2, 10.8],
    subtitle: 'OCP ORv3 power shelf · 3 kW modules · 50V AC / 48V BBU · 97.5% peak efficiency',
    flowStreams: [],
  };
}

// ---------- 5. HydroGuard 3D: 2-Cell & 3-Cell PEM Fuel Cell Stack ----------
const PEM_PORTS: [number, number, 'h2' | 'air' | 'cool'][] = [
  [-1.55, 1.0, 'h2'],
  [1.55, -1.0, 'h2'],
  [1.55, 1.0, 'air'],
  [-1.55, -1.0, 'cool'],
];
const PEM_RODS: [number, number][] = [
  [1.95, 1.55],
  [-1.95, 1.55],
  [1.95, -1.55],
  [-1.95, -1.55],
];

function pemSlab(
  w: number,
  d: number,
  t: number,
  opts: { iw?: number; id?: number; ports?: boolean; rods?: boolean; bevel?: number } = {},
): THREE.ExtrudeGeometry {
  const s = rectPath(new THREE.Shape(), w, d);
  if (opts.iw && opts.id) {
    s.holes.push(rectPath(new THREE.Path(), opts.iw, opts.id));
  }
  const holes: [number, number, number][] = [
    ...(opts.ports ? PEM_PORTS.map((p): [number, number, number] => [p[0], p[1], 0.18]) : []),
    ...(opts.rods ? PEM_RODS.map((r): [number, number, number] => [r[0], r[1], 0.09]) : []),
  ];
  holes.forEach(([hx, hy, hr]) => {
    const h = new THREE.Path();
    h.absarc(hx, hy, hr, 0, Math.PI * 2, true);
    s.holes.push(h);
  });
  const b = opts.bevel || 0;
  const dep = t - 2 * b;
  const g = new THREE.ExtrudeGeometry(s, {
    depth: dep,
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 28,
  });
  g.translate(0, 0, -dep / 2);
  return g;
}

function ringZ(ro: number, ri: number, t: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, ro, 0, Math.PI * 2, false);
  const p = new THREE.Path();
  p.absarc(0, 0, ri, 0, Math.PI * 2, true);
  s.holes.push(p);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 28 });
  g.translate(0, 0, -t / 2);
  return g;
}

function cylZ(rt: number, rb: number, h: number, seg = 28): THREE.CylinderGeometry {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.rotateX(Math.PI / 2);
  return g;
}

function serpPath(horiz: boolean, W: number, H: number, n: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const even = i % 2 === 0;
    if (horiz) {
      const y = -H / 2 + f * H;
      pts.push(even ? [-W / 2, y] : [W / 2, y], even ? [W / 2, y] : [-W / 2, y]);
    } else {
      const x = -W / 2 + f * W;
      pts.push(even ? [x, -H / 2] : [x, H / 2], even ? [x, H / 2] : [x, -H / 2]);
    }
  }
  return pts;
}

export function buildPemAssembly(mats: CadMaterialSet, cellCount: 2 | 3 = 2): CadAssembly {
  const root = new THREE.Group();
  const parts: THREE.Group[] = [];
  const flowStreams: FlowStream[] = [];

  const H2_PATH = serpPath(true, 2.0, 1.5, 9);
  const AIR_PATH = serpPath(false, 2.0, 1.5, 11);

  const portMatMap = {
    h2: mats.h2Glow,
    air: mats.airGlow,
    cool: mats.coolGlow,
  };

  function addPortRings(g: THREE.Group, t: number) {
    PEM_PORTS.forEach(([px, py, kind]) => {
      addMesh(g, ringZ(0.25, 0.18, t + 0.006), portMatMap[kind], px, py, 0);
    });
  }

  function addFlowField(g: THREE.Group, pts: [number, number][], z: number, colorHex: number) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      cum.push(cum[i - 1] + len);
      const horiz = Math.abs(b[1] - a[1]) < 1e-6;
      addMesh(
        g,
        new THREE.BoxGeometry(horiz ? len + 0.055 : 0.055, horiz ? 0.055 : len + 0.055, 0.012),
        mats.groove,
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        z,
      );
    }
    const count = 68;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: colorHex,
        size: 0.085,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    points.frustumCulled = false;
    g.add(points);
    flowStreams.push({
      mode: 'planar',
      points,
      pts,
      cum,
      totalLen: cum[cum.length - 1],
      zOffset: z + (z > 0 ? 0.024 : -0.024),
      count,
      speed: colorHex === 0x22d3ee ? 3.2 : 2.6,
    });
  }

  function addEndPlate(g: THREE.Group, mat: THREE.Material, sign: number, withPorts: boolean) {
    addMesh(g, pemSlab(4.6, 3.8, 0.46, { rods: true, ports: withPorts, bevel: 0.03 }), mat);
    addMesh(g, new THREE.BoxGeometry(2.8, 2.2, 0.05), mat, 0, 0, sign * 0.25);
    PEM_RODS.forEach(([rx, ry]) => {
      addMesh(g, cylZ(0.2, 0.2, 0.03, 24), mats.ss, rx, ry, sign * 0.25);
      addMesh(g, cylZ(0.14, 0.14, 0.13, 6), mats.ss, rx, ry, sign * 0.33);
    });
    if (withPorts) addPortRings(g, 0.46);
  }

  function addInsulationCoating(g: THREE.Group) {
    addMesh(g, pemSlab(4.35, 3.55, 0.06, { rods: true, ports: true }), mats.insul);
    addPortRings(g, 0.06);
  }

  function addCurrentCollector(g: THREE.Group, sign: number) {
    addMesh(g, pemSlab(4.2, 3.4, 0.09, { rods: true, ports: true }), mats.cu);
    addPortRings(g, 0.09);
    // Side terminal lug tab protruding to -X for external e- circuit loop
    addMesh(g, new THREE.BoxGeometry(0.75, 0.42, 0.09), mats.cu, -2.42, 0.55, 0);
    addMesh(g, cylZ(0.08, 0.08, 0.16, 16), mats.brass, -2.66, 0.55, sign * 0.03);
  }

  function addBipolarPlate(
    g: THREE.Group,
    mat: THREE.Material,
    t: number,
    showH2Front: boolean,
    showAirBack: boolean,
  ) {
    addMesh(g, pemSlab(4.2, 3.4, t, { rods: true, ports: true, bevel: 0.012 }), mat);
    addPortRings(g, t);
    if (showH2Front) addFlowField(g, H2_PATH, t / 2 + 0.006, 0x22d3ee);
    if (showAirBack) addFlowField(g, AIR_PATH, -t / 2 - 0.006, 0xffb020);
  }

  function addSubGasket(g: THREE.Group, mat: THREE.Material) {
    addMesh(g, pemSlab(3.75, 3.0, 0.06, { iw: 2.32, id: 1.72, ports: true }), mat);
    addPortRings(g, 0.06);
  }

  function addGdl(g: THREE.Group) {
    addMesh(g, new THREE.BoxGeometry(2.2, 1.6, 0.11), mats.gdl);
  }

  function addCatalyst(g: THREE.Group) {
    addMesh(g, new THREE.BoxGeometry(2.16, 1.56, 0.022), mats.ptCatalyst);
  }

  function addMembrane(g: THREE.Group) {
    const poly = addMesh(g, new THREE.BoxGeometry(2.4, 1.8, 0.05), mats.pemMembrane);
    poly.renderOrder = 2;

    // Animated H+ proton crossover particle lattice moving across Z (-0.18 -> +0.18)
    const count = 36;
    const pts: [number, number][] = [];
    for (let ix = -2; ix <= 2; ix++) {
      for (let iy = -1; iy <= 1; iy++) {
        pts.push([ix * 0.42, iy * 0.48]);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xa7f3d0,
        size: 0.095,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    points.frustumCulled = false;
    g.add(points);
    flowStreams.push({
      mode: 'proton',
      points,
      pts,
      cum: [0],
      totalLen: 0.36,
      zOffset: -0.18,
      count,
      speed: 0.45,
    });
  }

  interface LayerDef {
    id: string;
    name: string;
    spec: string;
    materialLabel: string;
    basis: BasisTag;
    thickness: number;
    anchor: [number, number, number];
    isCriticalTarget?: boolean;
    showCallout: boolean;
    build: (g: THREE.Group) => void;
  }

  const layers: LayerDef[] = [
    {
      id: 'pem-end-back',
      name: '316L Stainless End Plate',
      spec: 'Compression spine · tie-rod nuts · blind face',
      materialLabel: 'AISI 316L Stainless Steel',
      basis: 'Worked Example',
      thickness: 0.46,
      anchor: [2.3, 0, 0],
      showCallout: true,
      build: (g) => addEndPlate(g, mats.steel, -1, false),
    },
    {
      id: 'pem-insul-back',
      name: 'Insulation Coating (Anode End)',
      spec: 'Dielectric isolation between end plate & busbar',
      materialLabel: 'Dielectric Polymer / Ceramic Coat',
      basis: 'Worked Example',
      thickness: 0.06,
      anchor: [2.18, 0.3, 0],
      showCallout: true,
      build: addInsulationCoating,
    },
    {
      id: 'pem-collector-back',
      name: 'Copper Current Collector (−)',
      spec: 'Anode busbar plate · e⁻ extraction lug',
      materialLabel: 'Gold/Silver-Plated C11000 Copper',
      basis: 'Worked Example',
      thickness: 0.09,
      anchor: [-2.55, 0.55, 0],
      showCallout: true,
      build: (g) => addCurrentCollector(g, -1),
    },
  ];

  for (let c = 1; c <= cellCount; c++) {
    const isCellOne = c === 1;
    layers.push(
      {
        id: `pem-bp-anode-${c}`,
        name:
          c === 1
            ? 'Anode Bipolar Plate (Cell 1)'
            : `Inter-Cell Bipolar Plate (${c - 1}/${c})`,
        spec:
          c === 1
            ? 'H₂ cyan serpentine channels · graphite'
            : 'Coated Ti separator · O₂ back / H₂ front channels',
        materialLabel: c === 1 ? 'Machined Graphite Composite' : 'Coated Titanium',
        basis: 'Worked Example',
        thickness: 0.2,
        anchor: [2.1, 0, 0],
        isCriticalTarget: true,
        showCallout: c <= 2,
        build: (g) =>
          addBipolarPlate(
            g,
            c === 1 ? mats.graphite : mats.titanium,
            0.2,
            true,
            c > 1,
          ),
      },
      {
        id: `pem-subgasket-a-${c}`,
        name: `Sub-Gasket (Anode, Cell ${c})`,
        spec: 'Perimeter gas seal · active window frame',
        materialLabel: 'Fluoroelastomer (Viton)',
        basis: 'Design Assumption',
        thickness: 0.06,
        anchor: [1.85, 0, 0],
        showCallout: isCellOne,
        build: (g) => addSubGasket(g, mats.viton),
      },
      {
        id: `pem-gdl-a-${c}`,
        name: `Gas Diffusion Layer (Anode ${c})`,
        spec: 'Woven carbon cloth · H₂ porous transport',
        materialLabel: 'Woven Carbon Cloth',
        basis: 'Worked Example',
        thickness: 0.11,
        anchor: [1.1, 0, 0],
        showCallout: isCellOne,
        build: addGdl,
      },
      {
        id: `pem-cat-a-${c}`,
        name: `Carbon/Pt Catalyst Electrode (Anode ${c})`,
        spec: 'H₂ → 2H⁺ + 2e⁻ oxidation catalyst layer',
        materialLabel: 'Pt/C on Carbon Support',
        basis: 'Worked Example',
        thickness: 0.024,
        anchor: [1.08, -0.35, 0],
        isCriticalTarget: true,
        showCallout: isCellOne,
        build: addCatalyst,
      },
      {
        id: `pem-mea-${c}`,
        name: `Proton Exchange Membrane (Cell ${c})`,
        spec: 'H⁺ proton crossover bridge · ≤ 85 °C hydration limit',
        materialLabel: 'PFSA Polymer Electrolyte',
        basis: 'Worked Example',
        thickness: 0.05,
        anchor: [1.2, 0.2, 0],
        isCriticalTarget: true,
        showCallout: isCellOne,
        build: addMembrane,
      },
      {
        id: `pem-cat-c-${c}`,
        name: `Carbon/Pt Catalyst Electrode (Cathode ${c})`,
        spec: 'O₂ + 4H⁺ + 4e⁻ → 2H₂O reduction catalyst',
        materialLabel: 'Pt/C on Carbon Support',
        basis: 'Worked Example',
        thickness: 0.024,
        anchor: [1.08, -0.35, 0],
        isCriticalTarget: true,
        showCallout: false,
        build: addCatalyst,
      },
      {
        id: `pem-gdl-c-${c}`,
        name: `Gas Diffusion Layer (Cathode ${c})`,
        spec: 'Air / O₂ transport & product water removal',
        materialLabel: 'Woven Carbon Cloth',
        basis: 'Worked Example',
        thickness: 0.11,
        anchor: [1.1, 0, 0],
        showCallout: false,
        build: addGdl,
      },
      {
        id: `pem-subgasket-c-${c}`,
        name: `Sub-Gasket (Cathode, Cell ${c})`,
        spec: 'Compression-limited port & perimeter seal',
        materialLabel: 'Black EPDM',
        basis: 'Design Assumption',
        thickness: 0.06,
        anchor: [1.85, 0, 0],
        showCallout: false,
        build: (g) => addSubGasket(g, mats.epdm),
      },
    );
  }

  layers.push(
    {
      id: 'pem-bp-cathode-end',
      name: `Cathode Bipolar Plate (Cell ${cellCount})`,
      spec: 'O₂ amber serpentine flow channels · terminal',
      materialLabel: 'Machined Graphite Composite',
      basis: 'Worked Example',
      thickness: 0.2,
      anchor: [2.1, 0, 0],
      isCriticalTarget: true,
      showCallout: true,
      build: (g) => addBipolarPlate(g, mats.graphite, 0.2, false, true),
    },
    {
      id: 'pem-collector-front',
      name: 'Copper Current Collector (+)',
      spec: 'Cathode busbar plate · e⁻ return lug',
      materialLabel: 'Gold/Silver-Plated C11000 Copper',
      basis: 'Worked Example',
      thickness: 0.09,
      anchor: [-2.55, 0.55, 0],
      showCallout: false,
      build: (g) => addCurrentCollector(g, 1),
    },
    {
      id: 'pem-insul-front',
      name: 'Insulation Coating (Cathode End)',
      spec: 'Dielectric isolation plate · port cutouts',
      materialLabel: 'Dielectric Polymer / Ceramic Coat',
      basis: 'Worked Example',
      thickness: 0.06,
      anchor: [2.18, 0.3, 0],
      showCallout: false,
      build: addInsulationCoating,
    },
    {
      id: 'pem-end-front',
      name: 'Anodized Aluminum End Plate',
      spec: 'Hard-anodized · H₂ / Air / Coolant ports',
      materialLabel: 'Anodized 6061-T6 Aluminum',
      basis: 'Worked Example',
      thickness: 0.46,
      anchor: [2.3, 0, 0],
      showCallout: true,
      build: (g) => addEndPlate(g, mats.anodizedBlue, 1, true),
    },
  );

  const totalThick = layers.reduce((sum, l) => sum + l.thickness, 0);
  const spread = cellCount === 3 ? 0.58 : 0.72;
  const centerIdx = (layers.length - 1) / 2;

  let acc = 0;
  let backGroup: THREE.Group | undefined;
  let frontGroup: THREE.Group | undefined;
  let anodeCollector: THREE.Group | undefined;
  let cathodeCollector: THREE.Group | undefined;
  let frontEndZ = 0;

  layers.forEach((layer, idx) => {
    const baseZ = acc + layer.thickness / 2 - totalThick / 2;
    acc += layer.thickness;
    if (layer.id === 'pem-end-front') frontEndZ = baseZ;

    const grp = createPart(
      root,
      parts,
      {
        id: layer.id,
        name: layer.name,
        spec: layer.spec,
        materialLabel: layer.materialLabel,
        basis: layer.basis,
        baseY: 0,
        baseZ,
        explodeDy: 0,
        explodeDz: (idx - centerIdx) * spread,
        anchor: layer.anchor,
        spinDir: 0,
        isCriticalTarget: layer.isCriticalTarget,
        showCallout: layer.showCallout,
      },
      layer.build,
    );

    if (layer.id === 'pem-end-back') backGroup = grp;
    if (layer.id === 'pem-end-front') frontGroup = grp;
    if (layer.id === 'pem-collector-back') anodeCollector = grp;
    if (layer.id === 'pem-collector-front') cathodeCollector = grp;
  });

  const zEnd = frontEndZ + 0.25;
  function addManifoldPipe(g: THREE.Group, x: number, y: number, mat: THREE.Material) {
    addMesh(g, cylZ(0.13, 0.13, 0.7, 20), mat, x, y, 0);
    addMesh(g, cylZ(0.23, 0.23, 0.08, 20), mats.ss, x, y, -0.3);
    addMesh(g, cylZ(0.17, 0.17, 0.1, 20), mat, x, y, 0.3);
  }

  createPart(
    root,
    parts,
    {
      id: 'pem-manifold-h2',
      name: 'H₂ Inlet / Purge Manifold',
      spec: 'Cyan ports · 2 × G1/4 anode circuit',
      materialLabel: '316L / Anodized Couplings',
      basis: 'Worked Example',
      baseY: 0,
      baseZ: zEnd + 0.4,
      explodeDy: 0,
      explodeDz: (layers.length - centerIdx) * spread,
      anchor: [-1.55, 1.0, 0],
      spinDir: 0,
      showCallout: true,
    },
    (g) => {
      addManifoldPipe(g, -1.55, 1.0, mats.h2Glow);
      addManifoldPipe(g, 1.55, -1.0, mats.h2Glow);
    },
  );

  createPart(
    root,
    parts,
    {
      id: 'pem-manifold-air-cool',
      name: 'O₂ / Air + Coolant Manifold',
      spec: 'Amber cathode air · Blue ported coolant',
      materialLabel: '316L / Ported Fittings',
      basis: 'Worked Example',
      baseY: 0,
      baseZ: zEnd + 0.4,
      explodeDy: 0,
      explodeDz: (layers.length + 0.6 - centerIdx) * spread,
      anchor: [1.55, 1.0, 0],
      spinDir: 0,
      showCallout: true,
    },
    (g) => {
      addManifoldPipe(g, 1.55, 1.0, mats.airGlow);
      addManifoldPipe(g, -1.55, -1.0, mats.coolGlow);
    },
  );

  const rodBaseLen = totalThick + 0.9;
  const tieRodGroup = createPart(
    root,
    parts,
    {
      id: 'pem-tie-rods',
      name: 'Tie-Rod Compression Bolts',
      spec: '4 × M10 · 18–38 N·m clamping spine',
      materialLabel: 'High-Tensile Stainless M10',
      basis: 'Design Assumption',
      baseY: 0,
      baseZ: 0,
      explodeDy: 0,
      explodeDz: 0,
      anchor: [1.95, 1.55, 0],
      spinDir: 0,
      showCallout: true,
      isTieRod: true,
    },
    (g) => {
      PEM_RODS.forEach(([rx, ry]) => {
        addMesh(g, cylZ(0.06, 0.06, rodBaseLen, 16), mats.ss, rx, ry, 0);
      });
    },
  );

  // Glowing External Electron (e-) Circuit Loop connecting Anode (-) and Cathode (+) Current Collectors
  const extSpan =
    (cathodeCollector?.userData.baseZ ?? totalThick / 2) -
    (anodeCollector?.userData.baseZ ?? -totalThick / 2);
  let extCircuitSpanRail: THREE.Mesh | undefined;
  let extCircuitLoadBlock: THREE.Mesh | undefined;
  let extAnodeLead: THREE.Mesh | undefined;
  let extAnodeRiser: THREE.Mesh | undefined;
  let extCathodeLead: THREE.Mesh | undefined;
  let extCathodeRiser: THREE.Mesh | undefined;

  const extCircuitGroup = createPart(
    root,
    parts,
    {
      id: 'pem-external-circuit',
      name: 'External Electron (e⁻) Circuit Loop',
      spec: 'DC busbar connecting Anode (−) & Cathode (+) collectors',
      materialLabel: 'Insulated Copper Bus + DC Load',
      basis: 'Worked Example',
      baseY: 0,
      baseZ: 0,
      explodeDy: 0,
      explodeDz: 0,
      anchor: [-3.15, 1.35, 0],
      spinDir: 0,
      showCallout: true,
      isExternalCircuit: true,
    },
    (g) => {
      const zA = anodeCollector?.userData.baseZ ?? -totalThick / 2;
      const zC = cathodeCollector?.userData.baseZ ?? totalThick / 2;
      // Back & front horizontal leads from collector lugs (-2.66, 0.55) to outer bus (-3.25, 0.55)
      extAnodeLead = addMesh(g, new THREE.BoxGeometry(0.62, 0.07, 0.07), mats.electronGlow, -2.95, 0.55, zA);
      extCathodeLead = addMesh(g, new THREE.BoxGeometry(0.62, 0.07, 0.07), mats.electronGlow, -2.95, 0.55, zC);
      // Back & front risers from y=0.55 to y=1.55
      extAnodeRiser = addMesh(g, new THREE.BoxGeometry(0.07, 1.05, 0.07), mats.electronGlow, -3.25, 1.05, zA);
      extCathodeRiser = addMesh(g, new THREE.BoxGeometry(0.07, 1.05, 0.07), mats.electronGlow, -3.25, 1.05, zC);
      // Longitudinal span rail connecting Anode riser to Cathode riser along Z (dynamically stretched in tick)
      extCircuitSpanRail = addMesh(
        g,
        cylZ(0.045, 0.045, Math.max(0.5, extSpan), 16),
        mats.electronGlow,
        -3.25,
        1.55,
        0,
      );
      extCircuitLoadBlock = addMesh(
        g,
        new THREE.BoxGeometry(0.24, 0.24, 0.42),
        mats.brass,
        -3.25,
        1.55,
        0,
      );

      // Animated e- particles moving along the external circuit loop
      const eCount = 48;
      const eGeo = new THREE.BufferGeometry();
      eGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(eCount * 3), 3));
      const ePoints = new THREE.Points(
        eGeo,
        new THREE.PointsMaterial({
          color: 0x6ee7b7,
          size: 0.13,
          transparent: true,
          opacity: 0.98,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      ePoints.frustumCulled = false;
      g.add(ePoints);
      flowStreams.push({
        mode: 'externalCircuit',
        points: ePoints,
        pts: [],
        cum: [0],
        totalLen: 1,
        zOffset: 0,
        count: eCount,
        speed: 0.35,
      });
    },
  );

  return {
    system: 'pem',
    root,
    parts,
    explodeAxis: 'z',
    midOffset: 0,
    camPos: cellCount === 3 ? [10.4, 5.8, 14.8] : [9.4, 5.4, 13.4],
    subtitle: `HydroGuard 3D · ${cellCount}-cell PEM stack · ${parts.length} layers · H⁺ bridge & e⁻ external circuit`,
    flowStreams,
    tieRodGroup,
    tieRodBaseSpan: rodBaseLen,
    pemFrontGroup: frontGroup,
    pemBackGroup: backGroup,
    pemAnodeCollector: anodeCollector,
    pemCathodeCollector: cathodeCollector,
    extCircuitGroup,
    extCircuitSpanRail,
    extCircuitBaseSpan: Math.max(0.5, extSpan),
    extCircuitLoadBlock,
    extAnodeLead,
    extAnodeRiser,
    extCathodeLead,
    extCathodeRiser,
  };
}

export function applyImpellerMaterialColor(
  assembly: CadAssembly,
  materialId: ImpellerMaterialId,
  mats: CadMaterialSet,
): void {
  if (assembly.system !== 'fan') return;
  const spec = IMPELLER_MATERIALS[materialId];
  mats.pbt.color.setHex(spec.colorHex);
  if (materialId === 'alu') {
    mats.pbt.metalness = 0.88;
    mats.pbt.roughness = 0.35;
  } else if (materialId === 'abs') {
    mats.pbt.metalness = 0.04;
    mats.pbt.roughness = 0.38;
  } else {
    mats.pbt.metalness = 0.08;
    mats.pbt.roughness = 0.5;
  }
  mats.pbt.needsUpdate = true;
}

export function applyFlywheelMaterialColor(
  assembly: CadAssembly,
  materialId: FlywheelMaterialId,
  mats: CadMaterialSet,
): void {
  if (assembly.system !== 'fly') return;
  const spec = FLYWHEEL_MATERIALS[materialId];
  mats.flyRotor.color.setHex(spec.colorHex);
  if (materialId === 't700Rim') {
    mats.flyRotor.metalness = 0.25;
    mats.flyRotor.roughness = 0.48;
  } else if (materialId === 'castIron') {
    mats.flyRotor.metalness = 0.72;
    mats.flyRotor.roughness = 0.62;
  } else {
    mats.flyRotor.metalness = 0.94;
    mats.flyRotor.roughness = 0.34;
  }
  mats.flyRotor.needsUpdate = true;
}

export function applyPemBipolarColor(
  assembly: CadAssembly,
  bipolarMaterial: 'graphite-ti' | 'uncoated-steel',
  mats: CadMaterialSet,
): void {
  if (assembly.system !== 'pem') return;
  if (bipolarMaterial === 'uncoated-steel') {
    mats.graphite.color.setHex(0x8c7b6b);
    mats.titanium.color.setHex(0x8c7b6b);
  } else {
    mats.graphite.color.setHex(0x4a4e55);
    mats.titanium.color.setHex(0xa4aab0);
  }
  mats.graphite.needsUpdate = true;
  mats.titanium.needsUpdate = true;
}

export function disposeAssembly(assembly: CadAssembly): void {
  assembly.root.traverse((obj) => {
    const mesh = obj as THREE.Mesh | THREE.Points;
    if ((mesh as THREE.Mesh).isMesh || (mesh as THREE.Points).isPoints) {
      mesh.geometry?.dispose();
    }
  });
  for (const stream of assembly.flowStreams) {
    (stream.points.material as THREE.Material).dispose();
  }
}
