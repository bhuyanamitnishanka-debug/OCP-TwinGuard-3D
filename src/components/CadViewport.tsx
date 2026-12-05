import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  applyFlywheelMaterialColor,
  applyImpellerMaterialColor,
  applyPemBipolarColor,
  buildFanAssembly,
  buildFlywheelAssembly,
  buildOrv3Assembly,
  buildPemAssembly,
  buildPlateAssembly,
  CadAssembly,
  CadMaterialSet,
  createCadMaterials,
  disposeAssembly,
  PartMeta,
} from '../cad/cadBuilders';
import { FlywheelMaterialId, ImpellerMaterialId, SystemId } from '../engineering/physics';

export interface CadViewportProps {
  system: SystemId;
  impellerMaterial: ImpellerMaterialId;
  flyMaterialId: FlywheelMaterialId;
  pemBipolarMaterial: 'graphite-ti' | 'uncoated-steel';
  pemCellCount: 2 | 3;
  explodePct: number;
  spinEnabled: boolean;
  autoOrbit: boolean;
  showCallouts: boolean;
  thermalMapEnabled: boolean;
  thermalRatio: number;
  overallStatus: 'NOMINAL' | 'WARNING' | 'CRITICAL';
  criticalPartMatch: RegExp | null;
  frontRpmRatio: number;
  rearRpmRatio: number;
  selectedPartId: string | null;
  isolatedPartId: string | null;
  sidebarOpen: boolean;
  resetCameraNonce: number;
  exportPngNonce: number;
  onSelectPart: (part: PartMeta | null) => void;
  onPartsLoaded: (parts: PartMeta[], subtitle: string) => void;
}

const _vec3 = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _coolColor = new THREE.Color(0x22d3ee);
const _warmColor = new THREE.Color(0xf59e0b);
const _hotColor = new THREE.Color(0xef4444);
const _tempColor = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

function createContactShadowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(2, 10, 24, 0.58)');
    grad.addColorStop(0.5, 'rgba(2, 10, 24, 0.22)');
    grad.addColorStop(1, 'rgba(2, 10, 24, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildAssemblyForSystem(
  system: SystemId,
  mats: CadMaterialSet,
  pemCellCount: 2 | 3,
): CadAssembly {
  switch (system) {
    case 'fan':
      return buildFanAssembly(mats);
    case 'plate':
      return buildPlateAssembly(mats);
    case 'fly':
      return buildFlywheelAssembly(mats);
    case 'orv3':
      return buildOrv3Assembly(mats);
    case 'pem':
      return buildPemAssembly(mats, pemCellCount);
  }
}

export const CadViewport: React.FC<CadViewportProps> = ({
  system,
  impellerMaterial,
  flyMaterialId,
  pemBipolarMaterial,
  pemCellCount,
  explodePct,
  spinEnabled,
  autoOrbit,
  showCallouts,
  thermalMapEnabled,
  thermalRatio,
  overallStatus,
  criticalPartMatch,
  frontRpmRatio,
  rearRpmRatio,
  selectedPartId,
  isolatedPartId,
  sidebarOpen,
  resetCameraNonce,
  exportPngNonce,
  onSelectPart,
  onPartsLoaded,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const labelsRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const stateRef = useRef({
    explodeTarget: explodePct / 100,
    spinEnabled,
    autoOrbit,
    showCallouts,
    thermalMapEnabled,
    thermalRatio,
    overallStatus,
    criticalPartMatch,
    frontRpmRatio,
    rearRpmRatio,
    selectedPartId,
    isolatedPartId,
    sidebarOpen,
  });

  stateRef.current = {
    explodeTarget: explodePct / 100,
    spinEnabled,
    autoOrbit,
    showCallouts,
    thermalMapEnabled,
    thermalRatio,
    overallStatus,
    criticalPartMatch,
    frontRpmRatio,
    rearRpmRatio,
    selectedPartId,
    isolatedPartId,
    sidebarOpen,
  };

  const callbacksRef = useRef({ onSelectPart, onPartsLoaded });
  callbacksRef.current = { onSelectPart, onPartsLoaded };

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    mats: CadMaterialSet;
    assembly: CadAssembly | null;
    isSoftwareGl: boolean;
    camLerpActive: boolean;
    camTargetPos: THREE.Vector3;
    controlsTargetPos: THREE.Vector3;
    explodeCurrent: number;
    prevMidOffset: number;
    thermalMaterials: Map<THREE.Mesh, THREE.MeshStandardMaterial>;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      240,
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.5;
    controls.maxDistance = 44;
    controls.autoRotateSpeed = 1.1;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0x8ec5ff, 0x102238, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1de, 1.55);
    keyLight.position.set(7, 11, 8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x5eb4ff, 0.85);
    rimLight.position.set(-7, 5, -8);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(44, 44, 0x4aa3ff, 0x265c96);
    grid.position.y = -4.2;
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.3;
    scene.add(grid);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture(maxAnisotropy);
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.7,
      }),
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = -4.18;
    scene.add(contactPlane);

    const mats = createCadMaterials(isSoftwareGl, maxAnisotropy);

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      controls,
      mats,
      assembly: null,
      isSoftwareGl,
      camLerpActive: false,
      camTargetPos: new THREE.Vector3(7.6, 4.8, 9.6),
      controlsTargetPos: new THREE.Vector3(0, 0, 0),
      explodeCurrent: 0,
      prevMidOffset: 0,
      thermalMaterials: new Map(),
    };

    const stopCamLerp = () => {
      if (sceneRefs.current) sceneRefs.current.camLerpActive = false;
    };
    controls.addEventListener('start', stopCamLerp);

    const raycaster = new THREE.Raycaster();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 6 || !sceneRefs.current?.assembly) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(sceneRefs.current.assembly.parts, true);
      if (hits.length > 0) {
        const hitPartId = hits[0].object.userData.partId as string | undefined;
        const partGroup = sceneRefs.current.assembly.parts.find(
          (p) => (p.userData as PartMeta).id === hitPartId,
        );
        if (partGroup) {
          callbacksRef.current.onSelectPart(partGroup.userData as PartMeta);
          return;
        }
      }
      callbacksRef.current.onSelectPart(null);
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 60 || !sceneRefs.current?.assembly) return;
      lastHoverCheck = now;
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(sceneRefs.current.assembly.parts, true);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();

    const labelNodes = new Map<
      string,
      { el: HTMLDivElement; path: SVGPathElement; dot: SVGCircleElement }
    >();
    const SVG_NS = 'http://www.w3.org/2000/svg';

    function syncLabelNodes(assembly: CadAssembly | null) {
      const svgEl = svgRef.current;
      const labelsEl = labelsRef.current;
      if (!svgEl || !labelsEl) return;

      const visibleParts = assembly
        ? assembly.parts.filter((p) => (p.userData as PartMeta).showCallout !== false)
        : [];
      const currentIds = new Set(visibleParts.map((p) => (p.userData as PartMeta).id));

      for (const [id, nodes] of labelNodes.entries()) {
        if (!currentIds.has(id)) {
          nodes.el.remove();
          nodes.path.remove();
          nodes.dot.remove();
          labelNodes.delete(id);
        }
      }
      if (!assembly) return;

      for (const partGroup of visibleParts) {
        const meta = partGroup.userData as PartMeta;
        if (!labelNodes.has(meta.id)) {
          const el = document.createElement('div');
          el.className =
            'pointer-events-auto absolute left-0 top-0 cursor-pointer border border-[#2c5c8f] bg-[#061830]/92 px-2.5 py-1.5 transition-colors hover:border-[#ffb547]';
          el.style.willChange = 'transform';

          const title = document.createElement('div');
          title.className = 'font-display text-[13px] font-semibold leading-tight tracking-wide text-white';
          title.textContent = meta.name;

          const sub = document.createElement('div');
          sub.className = 'mt-0.5 text-[10px] leading-tight text-[#86add9]';
          sub.textContent = `${meta.spec} · ${meta.basis}`;

          el.appendChild(title);
          el.appendChild(sub);
          el.addEventListener('click', (ev) => {
            ev.stopPropagation();
            callbacksRef.current.onSelectPart(meta);
          });

          const path = document.createElementNS(SVG_NS, 'path');
          path.setAttribute('fill', 'none');
          path.setAttribute('stroke', '#ffb547');
          path.setAttribute('stroke-width', '1');
          path.setAttribute('opacity', '0.82');

          const dot = document.createElementNS(SVG_NS, 'circle');
          dot.setAttribute('r', '3.5');
          dot.setAttribute('fill', '#071a33');
          dot.setAttribute('stroke', '#ffb547');
          dot.setAttribute('stroke-width', '1.5');

          labelsEl.appendChild(el);
          svgEl.appendChild(path);
          svgEl.appendChild(dot);
          labelNodes.set(meta.id, { el, path, dot });
        }
      }
    }

    function updateCallouts(assembly: CadAssembly) {
      const svgEl = svgRef.current;
      const labelsEl = labelsRef.current;
      if (!svgEl || !labelsEl) return;

      const { showCallouts: show, isolatedPartId: isolated, selectedPartId: selected } = stateRef.current;
      const w = container?.clientWidth ?? 0;
      const isNarrow = w < 900;
      const visible = show && !isNarrow;
      labelsEl.style.display = visible ? '' : 'none';
      svgEl.style.display = visible ? '' : 'none';
      if (!visible) return;

      syncLabelNodes(assembly);

      const h = container?.clientHeight ?? 1;
      const colLeft = 20;
      const boxWidth = 232;
      const leaderEndX = colLeft + boxWidth;

      const projected: Array<{ meta: PartMeta; x: number; y: number }> = [];
      for (const p of assembly.parts) {
        const meta = p.userData as PartMeta;
        if (meta.showCallout === false) continue;

        if (isolated && isolated !== meta.id) {
          const nodes = labelNodes.get(meta.id);
          if (nodes) {
            nodes.el.style.display = 'none';
            nodes.path.style.display = 'none';
            nodes.dot.style.display = 'none';
          }
          continue;
        }
        _vec3.set(-Math.abs(meta.anchor[0]), meta.anchor[1], meta.anchor[2]);
        p.localToWorld(_vec3);
        _vec3.project(camera);
        projected.push({
          meta,
          x: ((_vec3.x + 1) / 2) * w,
          y: ((1 - _vec3.y) / 2) * h,
        });
      }

      projected.sort((a, b) => a.y - b.y);
      const top = 84;
      const bot = Math.max(top + 120, h - 146);
      const step = projected.length > 1 ? (bot - top) / (projected.length - 1) : 0;

      projected.forEach((item, idx) => {
        const nodes = labelNodes.get(item.meta.id);
        if (!nodes) return;
        const ly = top + step * idx;
        nodes.el.style.display = '';
        nodes.path.style.display = '';
        nodes.dot.style.display = '';
        nodes.el.style.width = `${boxWidth}px`;
        nodes.el.style.transform = `translate(${colLeft}px, ${ly - 18}px)`;
        nodes.el.style.borderColor =
          selected === item.meta.id ? '#38bdf8' : 'rgba(44, 92, 143, 0.9)';

        const elbowX = leaderEndX + 24;
        nodes.path.setAttribute('d', `M${item.x},${item.y} L${elbowX},${ly} L${leaderEndX},${ly}`);
        nodes.path.setAttribute('stroke', selected === item.meta.id ? '#38bdf8' : '#ffb547');
        nodes.dot.setAttribute('cx', String(item.x));
        nodes.dot.setAttribute('cy', String(item.y));
        nodes.dot.setAttribute('stroke', selected === item.meta.id ? '#38bdf8' : '#ffb547');
      });
    }

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (!sync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(cb, 5);
    }

    function tick() {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const refs = sceneRefs.current;
      const st = stateRef.current;

      if (refs && refs.assembly) {
        const assembly = refs.assembly;

        refs.explodeCurrent = THREE.MathUtils.damp(
          refs.explodeCurrent,
          st.explodeTarget,
          7.5,
          dt,
        );

        const midOffset = refs.explodeCurrent * assembly.midOffset;
        const deltaMid = midOffset - refs.prevMidOffset;
        refs.prevMidOffset = midOffset;
        if (assembly.explodeAxis === 'y') {
          controls.target.y += deltaMid;
          camera.position.y += deltaMid;
        }

        if (refs.camLerpActive) {
          const factor = 1 - Math.exp(-6 * dt);
          camera.position.lerp(refs.camTargetPos, factor);
          controls.target.lerp(refs.controlsTargetPos, factor);
          if (camera.position.distanceTo(refs.camTargetPos) < 0.04) {
            refs.camLerpActive = false;
          }
        }

        controls.autoRotate = !isSoftwareGl && st.autoOrbit;

        if (st.thermalMapEnabled) {
          if (st.thermalRatio < 0.5) {
            _tempColor.copy(_coolColor).lerp(_warmColor, st.thermalRatio * 2);
          } else {
            _tempColor.copy(_warmColor).lerp(_hotColor, (st.thermalRatio - 0.5) * 2);
          }
        }

        const pulseIntensity = prefersReducedMotion
          ? 1.0
          : 0.65 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.008));
        refs.mats.fail.emissiveIntensity = pulseIntensity;

        for (const partGroup of assembly.parts) {
          const meta = partGroup.userData as PartMeta;
          if (!meta.isTieRod && !meta.isExternalCircuit) {
            partGroup.position.y = meta.baseY + meta.explodeDy * refs.explodeCurrent;
            partGroup.position.z = meta.baseZ + meta.explodeDz * refs.explodeCurrent;
          }

          partGroup.visible = !st.isolatedPartId || st.isolatedPartId === meta.id;

          if (st.spinEnabled && meta.spinDir !== 0 && !prefersReducedMotion) {
            const speedScale =
              meta.id === 'fan-impeller-rear'
                ? st.rearRpmRatio
                : meta.id === 'fan-impeller-front' || meta.id === 'fan-rotor-magnet'
                  ? st.frontRpmRatio
                  : 1.0;
            if (assembly.system === 'orv3') {
              partGroup.rotation.z += dt * 4.5 * meta.spinDir;
            } else {
              partGroup.rotation.y += dt * 3.8 * meta.spinDir * speedScale;
            }
          }

          const isCrit =
            st.overallStatus === 'CRITICAL' &&
            st.criticalPartMatch !== null &&
            st.criticalPartMatch.test(meta.name);
          const isSelected = st.selectedPartId === meta.id;

          partGroup.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh) return;
            const baseMat = mesh.userData.baseMaterial as THREE.Material | undefined;
            if (!baseMat) return;

            if (isCrit) {
              mesh.material = refs.mats.fail;
            } else if (st.thermalMapEnabled && meta.isCriticalTarget) {
              let tMat = refs.thermalMaterials.get(mesh);
              if (!tMat) {
                tMat = new THREE.MeshStandardMaterial({
                  color: _tempColor.clone(),
                  metalness: 0.35,
                  roughness: 0.4,
                  emissive: _tempColor.clone(),
                  emissiveIntensity: 0.22,
                });
                refs.thermalMaterials.set(mesh, tMat);
              } else {
                tMat.color.copy(_tempColor);
                tMat.emissive.copy(_tempColor);
              }
              mesh.material = tMat;
            } else {
              mesh.material = baseMat;
            }

            if (
              !isCrit &&
              mesh.material instanceof THREE.MeshStandardMaterial &&
              mesh.material !== refs.mats.acr &&
              mesh.material !== refs.mats.pemMembrane
            ) {
              if (isSelected && !st.thermalMapEnabled) {
                mesh.material.emissive.setHex(0x164e78);
                mesh.material.emissiveIntensity = 0.7;
              } else if (!st.thermalMapEnabled) {
                mesh.material.emissive.setHex(0x000000);
                mesh.material.emissiveIntensity = 0;
              }
            }
          });
        }

        // Dynamic PEM tie-rod stretch + external e- loop + H2/O2/H+/e- particle streams
        if (
          assembly.system === 'pem' &&
          assembly.tieRodGroup &&
          assembly.tieRodBaseSpan &&
          assembly.pemFrontGroup &&
          assembly.pemBackGroup
        ) {
          const span = assembly.pemFrontGroup.position.z - assembly.pemBackGroup.position.z;
          assembly.tieRodGroup.scale.z = (span + 0.9) / assembly.tieRodBaseSpan;
          assembly.tieRodGroup.position.z =
            (assembly.pemFrontGroup.position.z + assembly.pemBackGroup.position.z) / 2;
        }

        const zA = assembly.pemAnodeCollector?.position.z ?? -1.0;
        const zC = assembly.pemCathodeCollector?.position.z ?? 1.0;
        if (
          assembly.system === 'pem' &&
          assembly.extCircuitSpanRail &&
          assembly.extCircuitBaseSpan &&
          assembly.extAnodeLead &&
          assembly.extAnodeRiser &&
          assembly.extCathodeLead &&
          assembly.extCathodeRiser &&
          assembly.extCircuitLoadBlock
        ) {
          const extDist = Math.max(0.4, zC - zA);
          const zMid = (zA + zC) / 2;
          assembly.extAnodeLead.position.z = zA;
          assembly.extAnodeRiser.position.z = zA;
          assembly.extCathodeLead.position.z = zC;
          assembly.extCathodeRiser.position.z = zC;
          assembly.extCircuitSpanRail.scale.z = extDist / assembly.extCircuitBaseSpan;
          assembly.extCircuitSpanRail.position.z = zMid;
          assembly.extCircuitLoadBlock.position.z = zMid;
        }

        for (const stream of assembly.flowStreams) {
          stream.points.visible = st.spinEnabled;
          if (!st.spinEnabled || prefersReducedMotion) continue;
          const posAttr = stream.points.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;

          if (stream.mode === 'planar') {
            for (let i = 0; i < stream.count; i++) {
              const s = ((i / stream.count) * stream.totalLen + elapsed * stream.speed) % stream.totalLen;
              let seg = 0;
              while (seg < stream.cum.length - 2 && stream.cum[seg + 1] < s) seg++;
              const denom = stream.cum[seg + 1] - stream.cum[seg] || 1;
              const t = (s - stream.cum[seg]) / denom;
              const p0 = stream.pts[seg];
              const p1 = stream.pts[seg + 1];
              arr[i * 3] = p0[0] + (p1[0] - p0[0]) * t;
              arr[i * 3 + 1] = p0[1] + (p1[1] - p0[1]) * t;
              arr[i * 3 + 2] = stream.zOffset;
            }
          } else if (stream.mode === 'proton') {
            const latticeLen = stream.pts.length;
            for (let i = 0; i < stream.count; i++) {
              const p = stream.pts[i % latticeLen];
              const frac = ((i / stream.count) + elapsed * stream.speed) % 1;
              arr[i * 3] = p[0];
              arr[i * 3 + 1] = p[1];
              arr[i * 3 + 2] = stream.zOffset + frac * stream.totalLen;
            }
          } else {
            // externalCircuit: 5-segment closed loop from anode collector (-2.66,0.55,zA) -> (-3.25,0.55,zA) -> (-3.25,1.55,zA) -> (-3.25,1.55,zC) -> (-3.25,0.55,zC) -> (-2.66,0.55,zC)
            const l1 = 0.59;
            const l2 = 1.0;
            const l3 = Math.max(0.4, zC - zA);
            const total = l1 + l2 + l3 + l2 + l1;
            for (let i = 0; i < stream.count; i++) {
              const dist = (((i / stream.count) + elapsed * stream.speed) % 1) * total;
              let px = -2.66;
              let py = 0.55;
              let pz = zA;
              if (dist < l1) {
                const u = dist / l1;
                px = -2.66 - u * l1;
                py = 0.55;
                pz = zA;
              } else if (dist < l1 + l2) {
                const u = (dist - l1) / l2;
                px = -3.25;
                py = 0.55 + u * l2;
                pz = zA;
              } else if (dist < l1 + l2 + l3) {
                const u = (dist - l1 - l2) / l3;
                px = -3.25;
                py = 1.55;
                pz = zA + u * l3;
              } else if (dist < l1 + l2 + l3 + l2) {
                const u = (dist - l1 - l2 - l3) / l2;
                px = -3.25;
                py = 1.55 - u * l2;
                pz = zC;
              } else {
                const u = (dist - l1 - l2 - l3 - l2) / l1;
                px = -3.25 + u * l1;
                py = 0.55;
                pz = zC;
              }
              arr[i * 3] = px;
              arr[i * 3 + 1] = py;
              arr[i * 3 + 2] = pz;
            }
          }
          posAttr.needsUpdate = true;
        }

        controls.update();
        assembly.root.updateMatrixWorld(true);
        camera.updateMatrixWorld();
        updateCallouts(assembly);
      } else {
        controls.update();
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', stopCamLerp);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      if (sceneRefs.current?.assembly) {
        disposeAssembly(sceneRefs.current.assembly);
      }
      sceneRefs.current?.thermalMaterials.forEach((m) => m.dispose());
      mats.weaveTexture.dispose();
      Object.values(mats).forEach((m) => {
        if (m instanceof THREE.Material) m.dispose();
      });
      envTex.dispose();
      shadowTex.dispose();
      (contactPlane.material as THREE.Material).dispose();
      contactPlane.geometry.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      for (const nodes of labelNodes.values()) {
        nodes.el.remove();
        nodes.path.remove();
        nodes.dot.remove();
      }
      labelNodes.clear();
      sceneRefs.current = null;
    };
  }, []);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    if (refs.assembly) {
      refs.scene.remove(refs.assembly.root);
      disposeAssembly(refs.assembly);
      refs.thermalMaterials.forEach((m) => m.dispose());
      refs.thermalMaterials.clear();
    }

    const next = buildAssemblyForSystem(system, refs.mats, pemCellCount);
    applyImpellerMaterialColor(next, impellerMaterial, refs.mats);
    applyFlywheelMaterialColor(next, flyMaterialId, refs.mats);
    applyPemBipolarColor(next, pemBipolarMaterial, refs.mats);

    refs.scene.add(next.root);
    refs.assembly = next;
    refs.explodeCurrent = stateRef.current.explodeTarget;
    refs.prevMidOffset = refs.explodeCurrent * next.midOffset;

    const midY = next.explodeAxis === 'y' ? refs.prevMidOffset : 0;
    refs.camTargetPos.set(next.camPos[0], next.camPos[1] + midY, next.camPos[2]);
    refs.controlsTargetPos.set(0, midY, 0);
    refs.camera.position.copy(refs.camTargetPos);
    refs.controls.target.copy(refs.controlsTargetPos);
    refs.camLerpActive = false;

    callbacksRef.current.onPartsLoaded(
      next.parts.map((p) => p.userData as PartMeta),
      next.subtitle,
    );
  }, [system, pemCellCount]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs?.assembly) return;
    applyImpellerMaterialColor(refs.assembly, impellerMaterial, refs.mats);
  }, [impellerMaterial]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs?.assembly) return;
    applyFlywheelMaterialColor(refs.assembly, flyMaterialId, refs.mats);
  }, [flyMaterialId]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs?.assembly) return;
    applyPemBipolarColor(refs.assembly, pemBipolarMaterial, refs.mats);
  }, [pemBipolarMaterial]);

  useEffect(() => {
    if (resetCameraNonce === 0) return;
    const refs = sceneRefs.current;
    if (!refs?.assembly) return;
    const midY = refs.assembly.explodeAxis === 'y' ? refs.explodeCurrent * refs.assembly.midOffset : 0;
    refs.camTargetPos.set(refs.assembly.camPos[0], refs.assembly.camPos[1] + midY, refs.assembly.camPos[2]);
    refs.controlsTargetPos.set(0, midY, 0);
    refs.camLerpActive = true;
  }, [resetCameraNonce]);

  useEffect(() => {
    if (exportPngNonce === 0) return;
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.renderer.render(refs.scene, refs.camera);
    const link = document.createElement('a');
    link.download = `${system === 'pem' ? 'HydroGuard-3D' : system === 'fly' ? 'Grid-KineticGuard-3D' : 'OCP-TwinGuard-3D'}-view.png`;
    link.href = refs.renderer.domElement.toDataURL('image/png');
    link.click();
  }, [exportPngNonce, system]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="h-full w-full" aria-label="Interactive 3D CAD Viewport" />
      <svg
        ref={svgRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      />
      <div ref={labelsRef} className="pointer-events-none absolute inset-0" />
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#071a33]/95 p-6 text-center">
          <div className="max-w-md border border-[#2b6cb0] bg-[#091f3d] p-6">
            <h2 className="font-display text-xl font-semibold text-white">
              3D WebGL Context Interrupted
            </h2>
            <p className="mt-2 text-sm text-[#8fb4de]">
              Hardware graphics context was suspended. Engineering telemetry and validation agents
              remain active in the panel.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
