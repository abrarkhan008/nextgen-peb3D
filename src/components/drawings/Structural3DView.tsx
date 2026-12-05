import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Camera, Eye, EyeOff, Layers, RotateCcw, Sparkles } from 'lucide-react';
import { isCurveRoofFrame, isMonoSlopeFrame } from '../../engine/pebCalculator';
import type { EstimationResult, ProjectInputs } from '../../types/peb';
import {
  createBasePlateAssembly,
  createBoltedConnectionPlate,
  createMemberMesh,
  createOpeningMesh,
  createTaperedIGirder,
  createTurboVentMesh,
} from './structural3dHelpers';

export interface Structural3DHandle {
  captureDataUrl: () => string | null;
}

interface Props {
  inputs: ProjectInputs;
  res: EstimationResult;
}

type ViewSheetMode = 'frame' | 'roof_only' | 'complete';

function createCorrugatedTexture(hexColor: string, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const base = new THREE.Color(hexColor);
  const dark = base.clone().multiplyScalar(0.76);
  const light = base.clone().lerp(new THREE.Color('#ffffff'), 0.16);

  const stripeW = 16;
  for (let x = 0; x < 128; x += stripeW) {
    const grad = ctx.createLinearGradient(x, 0, x + stripeW, 0);
    grad.addColorStop(0, `#${dark.getHexString()}`);
    grad.addColorStop(0.25, `#${light.getHexString()}`);
    grad.addColorStop(0.55, `#${base.getHexString()}`);
    grad.addColorStop(0.85, `#${dark.getHexString()}`);
    grad.addColorStop(1, `#${base.getHexString()}`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, stripeW, 128);
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(128, 64);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(1, repeatX), Math.max(1, repeatY));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMasonryTexture(hexColor: string, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 1.5;
  const rows = 8;
  const rowH = 128 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
    const offset = r % 2 === 0 ? 0 : 16;
    for (let x = offset; x < 128; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(1, repeatX), Math.max(1, repeatY));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Structural3DView = forwardRef<Structural3DHandle, Props>(({ inputs, res }, ref) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  const [sheetMode, setSheetMode] = useState<ViewSheetMode>('complete');
  const [showPurlins, setShowPurlins] = useState(true);
  const [showBracing, setShowBracing] = useState(true);
  const [showDecking, setShowDecking] = useState(true);
  const [showBoltsBase, setShowBoltsBase] = useState(true);
  const [showSagFlange, setShowSagFlange] = useState(true);

  useImperativeHandle(ref, () => ({
    captureDataUrl: () => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const cam = cameraRef.current;
      if (!renderer || !scene || !cam) return null;
      renderer.render(scene, cam);
      return renderer.domElement.toDataURL('image/png');
    },
  }));

  const setCameraPreset = (preset: 'iso' | 'top' | 'front' | 'side') => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const maxDim = Math.max(res.effectiveTotalWidthM, inputs.length, res.ridgeHeightM);
    ctrl.target.set(0, res.totalBuildingHeightM * 0.38, 0);

    if (preset === 'iso') cam.position.set(maxDim * 0.68, maxDim * 0.36, maxDim * 0.72);
    else if (preset === 'top') cam.position.set(0, maxDim * 1.15, 0.01);
    else if (preset === 'front') cam.position.set(0, res.ridgeHeightM * 0.6, maxDim * 0.92);
    else cam.position.set(-maxDim * 0.92, res.ridgeHeightM * 0.6, 0);
    ctrl.update();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sheetMode === 'frame' ? '#070d18' : '#0b1424');
    scene.fog = new THREE.FogExp2(sheetMode === 'frame' ? '#070d18' : '#0b1424', 0.0022);
    sceneRef.current = scene;

    const widthPx = container.clientWidth || 900;
    const heightPx = container.clientHeight || 520;

    const camera = new THREE.PerspectiveCamera(44, widthPx / heightPx, 0.2, 900);
    const maxDim = Math.max(res.effectiveTotalWidthM, inputs.length, res.ridgeHeightM);
    camera.position.set(maxDim * 0.68, maxDim * 0.36, maxDim * 0.72);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(widthPx, heightPx);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0, res.totalBuildingHeightM * 0.35, 0);
    controls.update();
    controlsRef.current = controls;

    // Realistic 3-Point Industrial Studio Lighting
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.05));
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.35);
    sun.position.set(55, 85, 60);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.52);
    rim.position.set(-48, 30, -48);
    scene.add(rim);

    const W = inputs.width;
    const totalW = res.effectiveTotalWidthM;
    const L = inputs.length;
    const bays = Math.max(1, Math.round(inputs.bayCount));
    const bayLen = L / bays;
    const H = res.totalBuildingHeightM;
    const ridgeH = res.ridgeHeightM;
    const ft = inputs.frameType;
    const isMono = isMonoSlopeFrame(ft);
    const isCurve = isCurveRoofFrame(ft);
    const isMultiGable = ft === 'multi_gable';
    const isLeanTo = ft === 'lean_to';
    const isEotCrane = ft === 'eot_crane';
    const gableCount = isMultiGable ? Math.max(2, Math.min(4, Math.round(inputs.gableCount || 2))) : 1;
    const ltW = isLeanTo ? Math.max(3, inputs.leanToWidthM || 8) : 0;
    const ltEaveH = isLeanTo ? Math.max(2.6, Math.min(H - 0.5, inputs.leanToEaveHeightM || 4.2)) : 0;
    const ltTopH = isLeanTo
      ? Math.min(H - 0.1, ltEaveH + ltW / Math.max(4, inputs.leanToSlopeRatio || 10))
      : 0;
    const mainCenterX = isLeanTo ? -ltW / 2 : 0;
    const xLeft = mainCenterX - W / 2;
    const xRight = mainCenterX + W / 2;
    const xOuterRight = xRight + ltW;

    // Concrete Industrial Plinth Slab + Control Joint Lines
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(totalW + 2.4, 0.22, L + 2.4),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88, metalness: 0.05 })
    );
    plinth.position.set(0, -0.11, 0);
    scene.add(plinth);

    const gridSize = Math.ceil(Math.max(totalW, L) * 1.45);
    const gridHelper = new THREE.GridHelper(gridSize, Math.min(60, Math.round(gridSize / 2)), 0x1e293b, 0x111a2c);
    gridHelper.position.y = -0.22;
    scene.add(gridHelper);

    const primarySteelMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(inputs.steelColor || '#0284c7'),
      metalness: 0.58,
      roughness: 0.30,
    });
    const centerRafterMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(inputs.steelColor || '#0284c7').lerp(new THREE.Color('#38bdf8'), 0.28),
      metalness: 0.60,
      roughness: 0.28,
    });
    const secondaryMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.58, roughness: 0.35 });
    const lapMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.65, roughness: 0.3 });
    const girtMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.42 });
    const braceMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.45, roughness: 0.38 });
    const sagRodMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.72, roughness: 0.25 });
    const flangeBraceMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, metalness: 0.55, roughness: 0.32 });
    const boltMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.22 });
    const connPlateMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.68, roughness: 0.28 });
    const stiffenerMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.62, roughness: 0.3 });
    const cleatMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.3 });
    const basePlateMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.68, roughness: 0.28 });
    const footingMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
    const groutMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
    const gutterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6, roughness: 0.3 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.4 });
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.32 });
    const monitorMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, metalness: 0.45, roughness: 0.38 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      metalness: 0.25,
      roughness: 0.12,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
    });
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.55,
      metalness: 0.45,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });

    const roofTex = createCorrugatedTexture(inputs.roofSheetColor || '#1d4ed8', L / 2.2, 2);
    const wallTex = createCorrugatedTexture(inputs.wallSheetColor || '#e2e8f0', L / 2.2, 2);
    const gableTex = createCorrugatedTexture(inputs.wallSheetColor || '#e2e8f0', W / 2.2, 2);

    const roofCladMat = new THREE.MeshStandardMaterial({
      map: roofTex,
      metalness: 0.38,
      roughness: 0.38,
      side: THREE.DoubleSide,
      transparent: sheetMode === 'frame',
      opacity: sheetMode === 'frame' ? 0.08 : 0.97,
    });
    const wallCladMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      metalness: 0.30,
      roughness: 0.45,
      side: THREE.DoubleSide,
      transparent: sheetMode !== 'complete',
      opacity: sheetMode === 'complete' ? 0.96 : 0.06,
    });
    const gableCladMat = new THREE.MeshStandardMaterial({
      map: gableTex,
      metalness: 0.30,
      roughness: 0.45,
      side: THREE.DoubleSide,
      transparent: sheetMode !== 'complete',
      opacity: sheetMode === 'complete' ? 0.96 : 0.06,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(inputs.roofSheetColor || '#1d4ed8'),
      metalness: 0.4,
      roughness: 0.38,
    });

    const dadoH = inputs.includeDadoWall ? Math.min(H - 0.3, Math.max(0.5, inputs.dadoWallHeightM)) : 0;
    const dadoTex = createMasonryTexture(inputs.dadoWallColor || '#94a3b8', L / 4, Math.max(1, dadoH));
    const dadoMat = new THREE.MeshStandardMaterial({ map: dadoTex, roughness: 0.88, metalness: 0.05 });
    const copingMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });

    const shutterFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.35 });
    const shutterSlatMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.45, roughness: 0.4 });

    const colD1 = Math.max(0.28, inputs.colWebDepthStartMm / 1000);
    const colD2 = Math.max(0.45, inputs.colWebDepthEndMm / 1000);
    const colFlW = Math.max(0.16, inputs.colFlangeWidthMm / 1000);
    const colFlT = Math.max(0.025, inputs.colFlangeThkMm / 1000);
    const colWebT = Math.max(0.018, inputs.colWebThkMm / 1000);

    const rafD1 = Math.max(0.4, inputs.rafWebDepthStartMm / 1000);
    const rafD2 = Math.max(0.3, inputs.rafWebDepthEndMm / 1000);
    const rafFlW = Math.max(0.15, inputs.rafFlangeWidthMm / 1000);
    const rafFlT = Math.max(0.025, inputs.rafFlangeThkMm / 1000);
    const rafWebT = Math.max(0.018, inputs.rafWebThkMm / 1000);

    const includeStiffeners = Boolean(inputs.includeWebStiffeners ?? true);
    const colStfCount = includeStiffeners ? Math.max(1, inputs.colStiffenersPerCol ?? 3) : 0;
    const rafStfCount = includeStiffeners ? Math.max(1, inputs.rafStiffenersPerSide ?? 4) : 0;
    const stfThkM = Math.max(0.016, (inputs.stiffenerThkMm ?? 10) / 1000);

    const roofYAtX = (xWorld: number) => {
      const xm = xWorld - xLeft;
      if (xm > W && isLeanTo) {
        const frac = Math.min(1, (xm - W) / ltW);
        return ltTopH - frac * (ltTopH - ltEaveH);
      }
      if (isMono) {
        const frac = Math.max(0, Math.min(1, xm / W));
        return H + frac * (ridgeH - H);
      }
      if (isCurve) {
        const u = (xm - W / 2) / (W / 2);
        return H + (ridgeH - H) * (1 - u * u);
      }
      if (isMultiGable) {
        const subW = W / gableCount;
        const localX = ((xm % subW) + subW) % subW;
        const u = Math.abs(localX - subW / 2) / (subW / 2);
        return H + (ridgeH - H) * (1 - u);
      }
      const u = Math.abs(xm - W / 2) / (W / 2);
      return H + (ridgeH - H) * (1 - u);
    };

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const partsPerSide = res.rafterChain.partsPerSide;
    const hasCenterRafter = res.rafterChain.includeCenterRafter;
    const centerHalfSpan = hasCenterRafter ? res.rafterChain.centerRafterSpanM / 2 : 0;

    // 1. PORTAL FRAMES + STIFFENERS + CONNECTION PLATES + BOLTS + BASE PLATES
    for (let i = 0; i <= bays; i++) {
      const z = -L / 2 + i * bayLen;
      const leftBase = new THREE.Vector3(xLeft, 0, z);
      const leftTop = new THREE.Vector3(xLeft, H, z);
      const rightBase = new THREE.Vector3(xRight, 0, z);
      const rightTop = new THREE.Vector3(xRight, isMono ? ridgeH : H, z);

      // Tapered Columns with Web Stiffeners
      modelGroup.add(
        createTaperedIGirder(
          leftBase, leftTop, colD1, colD2, colFlW, colFlT, colWebT,
          new THREE.Vector3(1, 0, 0), primarySteelMat, colStfCount, stiffenerMat, stfThkM
        )
      );
      modelGroup.add(
        createTaperedIGirder(
          rightBase, rightTop, colD1, colD2, colFlW, colFlT, colWebT,
          new THREE.Vector3(-1, 0, 0), primarySteelMat, colStfCount, stiffenerMat, stfThkM
        )
      );

      // Interior Columns + Base Plates
      for (let ic = 1; ic <= res.interiorColumnLines; ic++) {
        const frac = ic / (res.interiorColumnLines + 1);
        const ix = xLeft + frac * W;
        const iy = roofYAtX(ix);
        modelGroup.add(createMemberMesh(new THREE.Vector3(ix, 0, z), new THREE.Vector3(ix, iy, z), 0.3, 0.3, primarySteelMat));
        if (showBoltsBase) {
          modelGroup.add(
            createBasePlateAssembly(ix - 0.15, z, 1, 0.3, inputs, footingMat, groutMat, basePlateMat, stiffenerMat, boltMat)
          );
        }
      }

      // Rafters + Rafter Dividing (R1 -> R2 -> CR -> R2 -> R1) + Bolted Connection Plates
      if (isCurve) {
        const segs = 12;
        for (let s = 0; s < segs; s++) {
          const x1 = xLeft + (s / segs) * W;
          const x2 = xLeft + ((s + 1) / segs) * W;
          modelGroup.add(createMemberMesh(new THREE.Vector3(x1, roofYAtX(x1), z), new THREE.Vector3(x2, roofYAtX(x2), z), rafD2 * 0.9, rafFlW, primarySteelMat));
        }
      } else if (isMultiGable) {
        const subW = W / gableCount;
        for (let g = 0; g < gableCount; g++) {
          const gx1 = xLeft + g * subW;
          const gxMid = gx1 + subW / 2;
          const gx2 = gx1 + subW;
          modelGroup.add(createTaperedIGirder(new THREE.Vector3(gx1, H, z), new THREE.Vector3(gxMid, ridgeH, z), rafD1, rafD2, rafFlW, rafFlT, rafWebT, new THREE.Vector3(0.1, -1, 0), primarySteelMat, rafStfCount, stiffenerMat, stfThkM));
          modelGroup.add(createTaperedIGirder(new THREE.Vector3(gx2, H, z), new THREE.Vector3(gxMid, ridgeH, z), rafD1, rafD2, rafFlW, rafFlT, rafWebT, new THREE.Vector3(-0.1, -1, 0), primarySteelMat, rafStfCount, stiffenerMat, stfThkM));
          if (showBoltsBase && inputs.connRaf2ToCenter) {
            modelGroup.add(createBoltedConnectionPlate(new THREE.Vector3(gxMid, ridgeH, z), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0), inputs.connRaf2ToCenter, connPlateMat, boltMat));
          }
        }
      } else if (isMono) {
        const slopeDir = new THREE.Vector3().subVectors(rightTop, leftTop).normalize();
        const inNorm = new THREE.Vector3(slopeDir.y, -slopeDir.x, 0).normalize();
        for (let p = 0; p < partsPerSide; p++) {
          const t1 = p / partsPerSide;
          const t2 = (p + 1) / partsPerSide;
          const sp1 = leftTop.clone().lerp(rightTop, t1);
          const sp2 = leftTop.clone().lerp(rightTop, t2);
          const d1 = rafD1 + (rafD2 - rafD1) * t1;
          const d2 = rafD1 + (rafD2 - rafD1) * t2;
          modelGroup.add(createTaperedIGirder(sp1, sp2, d1, d2, rafFlW, rafFlT, rafWebT, inNorm, primarySteelMat, Math.max(1, Math.round(rafStfCount / partsPerSide)), stiffenerMat, stfThkM));
          if (showBoltsBase && p > 0 && inputs.connRaf1ToRaf2) {
            modelGroup.add(createBoltedConnectionPlate(sp1, slopeDir, inNorm, inputs.connRaf1ToRaf2, connPlateMat, boltMat));
          }
        }
      } else {
        // Double Slope with R1 - R2 - (Optional Center Rafter CR) - R2 - R1
        const ridgePt = new THREE.Vector3(mainCenterX, ridgeH, z);
        const crLeftX = mainCenterX - centerHalfSpan;
        const crRightX = mainCenterX + centerHalfSpan;
        const crLeftPt = new THREE.Vector3(crLeftX, roofYAtX(crLeftX), z);
        const crRightPt = new THREE.Vector3(crRightX, roofYAtX(crRightX), z);

        const buildSlopeChain = (eavePt: THREE.Vector3, innerEndPt: THREE.Vector3, xDirSign: number) => {
          const slopeDir = new THREE.Vector3().subVectors(innerEndPt, eavePt).normalize();
          const inNorm = new THREE.Vector3(xDirSign * 0.1, -1, 0).normalize();

          // Knee Connection Plate CP-1 (Column to Rafter 1)
          if (showBoltsBase && inputs.connColToRaf1) {
            const cp1Pos = eavePt.clone().addScaledVector(slopeDir, 0.04);
            modelGroup.add(createBoltedConnectionPlate(cp1Pos, slopeDir, inNorm, inputs.connColToRaf1, connPlateMat, boltMat));
          }

          for (let p = 0; p < partsPerSide; p++) {
            const t1 = p / partsPerSide;
            const t2 = (p + 1) / partsPerSide;
            const sp1 = eavePt.clone().lerp(innerEndPt, t1);
            const sp2 = eavePt.clone().lerp(innerEndPt, t2);
            const d1 = rafD1 + (rafD2 - rafD1) * t1;
            const d2 = rafD1 + (rafD2 - rafD1) * t2;
            modelGroup.add(
              createTaperedIGirder(
                sp1, sp2, d1, d2, rafFlW, rafFlT, rafWebT, inNorm,
                primarySteelMat, Math.max(1, Math.round(rafStfCount / partsPerSide)), stiffenerMat, stfThkM
              )
            );
            // Splice Plate SP-1 (R1 to R2, or R2 to R3)
            if (showBoltsBase && p > 0 && inputs.connRaf1ToRaf2) {
              modelGroup.add(createBoltedConnectionPlate(sp1, slopeDir, inNorm, inputs.connRaf1ToRaf2, connPlateMat, boltMat));
            }
          }

          // Connection to Center Rafter (SP-2) or Ridge (CP-2)
          if (showBoltsBase && inputs.connRaf2ToCenter) {
            modelGroup.add(createBoltedConnectionPlate(innerEndPt, slopeDir, inNorm, inputs.connRaf2ToCenter, connPlateMat, boltMat));
          }
        };

        buildSlopeChain(leftTop, hasCenterRafter ? crLeftPt : ridgePt, 1);
        buildSlopeChain(rightTop, hasCenterRafter ? crRightPt : ridgePt, -1);

        // Center / Crown Rafter (CR) across ridge
        if (hasCenterRafter) {
          modelGroup.add(createTaperedIGirder(crLeftPt, ridgePt, rafD2, rafD2, rafFlW, rafFlT, rafWebT, new THREE.Vector3(0.08, -1, 0), centerRafterMat, 1, stiffenerMat, stfThkM));
          modelGroup.add(createTaperedIGirder(crRightPt, ridgePt, rafD2, rafD2, rafFlW, rafFlT, rafWebT, new THREE.Vector3(-0.08, -1, 0), centerRafterMat, 1, stiffenerMat, stfThkM));
        }
      }

      // Flange Bracing (Raker Angles) in 3D on both sides of web!
      if (showSagFlange && !isCurve) {
        const fbStep = inputs.flangeBraceRafterInterval ?? 2;
        const purlinLines = Math.max(4, Math.ceil(totalW / Math.max(0.8, inputs.purlinSpacingM)));
        for (let p = 1; p < purlinLines; p += fbStep) {
          const px = xLeft + (p / purlinLines) * W;
          if (px <= xLeft + 0.4 || px >= xRight - 0.4) continue;
          const py = roofYAtX(px);
          const dAtP = rafD1 - (rafD1 - rafD2) * Math.min(1, Math.abs(px - mainCenterX) < W * 0.15 ? 1 : 0.4);
          modelGroup.add(createMemberMesh(new THREE.Vector3(px, py + 0.05, z - 0.28), new THREE.Vector3(px, py - dAtP * 0.9, z), 0.04, 0.04, flangeBraceMat));
          modelGroup.add(createMemberMesh(new THREE.Vector3(px, py + 0.05, z + 0.28), new THREE.Vector3(px, py - dAtP * 0.9, z), 0.04, 0.04, flangeBraceMat));
        }
        const colFbCount = Math.max(1, inputs.flangeBraceColPerSide ?? inputs.girtLinesPerWall);
        const sheetSpanH = Math.max(0.6, H - dadoH);
        for (let g = 1; g <= colFbCount; g++) {
          const gy = dadoH + (g / (colFbCount + 1)) * sheetSpanH;
          modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft - 0.05, gy, z - 0.28), new THREE.Vector3(xLeft + colD1 * 0.9, gy - 0.2, z), 0.04, 0.04, flangeBraceMat));
          modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft - 0.05, gy, z + 0.28), new THREE.Vector3(xLeft + colD1 * 0.9, gy - 0.2, z), 0.04, 0.04, flangeBraceMat));
          modelGroup.add(createMemberMesh(new THREE.Vector3(xRight + 0.05, gy, z - 0.28), new THREE.Vector3(xRight - colD1 * 0.9, gy - 0.2, z), 0.04, 0.04, flangeBraceMat));
          modelGroup.add(createMemberMesh(new THREE.Vector3(xRight + 0.05, gy, z + 0.28), new THREE.Vector3(xRight - colD1 * 0.9, gy - 0.2, z), 0.04, 0.04, flangeBraceMat));
        }
      }

      if (isLeanTo) {
        modelGroup.add(createMemberMesh(new THREE.Vector3(xOuterRight, 0, z), new THREE.Vector3(xOuterRight, ltEaveH, z), 0.28, 0.28, primarySteelMat));
        modelGroup.add(createMemberMesh(new THREE.Vector3(xRight, ltTopH, z), new THREE.Vector3(xOuterRight, ltEaveH, z), 0.34, 0.16, primarySteelMat));
        if (showBoltsBase) {
          modelGroup.add(createBasePlateAssembly(xOuterRight, z, -1, 0.28, inputs, footingMat, groutMat, basePlateMat, stiffenerMat, boltMat));
        }
      }

      // EOT Crane Brackets
      if (isEotCrane) {
        const crH = Math.min(H - 1.0, Math.max(3.0, inputs.craneRailHeightM || 5.0));
        const brkL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.28), craneMat);
        brkL.position.set(xLeft + 0.55, crH - 0.25, z);
        modelGroup.add(brkL);
        const brkR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.28), craneMat);
        brkR.position.set(xRight - 0.55, crH - 0.25, z);
        modelGroup.add(brkR);
      }

      if (showBoltsBase) {
        modelGroup.add(createBasePlateAssembly(xLeft, z, 1, colD1, inputs, footingMat, groutMat, basePlateMat, stiffenerMat, boltMat));
        modelGroup.add(createBasePlateAssembly(xRight, z, -1, colD1, inputs, footingMat, groutMat, basePlateMat, stiffenerMat, boltMat));
      }
    }

    // EOT Crane Longitudinal Runway Girders + Bridge Girder
    if (isEotCrane) {
      const crH = Math.min(H - 1.0, Math.max(3.0, inputs.craneRailHeightM || 5.0));
      modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft + 0.8, crH + 0.22, -L / 2), new THREE.Vector3(xLeft + 0.8, crH + 0.22, L / 2), 0.28, 0.5, craneMat));
      modelGroup.add(createMemberMesh(new THREE.Vector3(xRight - 0.8, crH + 0.22, -L / 2), new THREE.Vector3(xRight - 0.8, crH + 0.22, L / 2), 0.28, 0.5, craneMat));
      modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft + 0.8, crH + 0.65, 0), new THREE.Vector3(xRight - 0.8, crH + 0.65, 0), 0.45, 0.55, craneMat));
    }

    // 2. PURLINS, PURLIN LAPPING, PURLIN CLEATS, GIRTS & SAG RODS
    const purlinLines = Math.max(4, Math.ceil(totalW / Math.max(0.8, inputs.purlinSpacingM)));
    if (showPurlins) {
      modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft, H, -L / 2), new THREE.Vector3(xLeft, H, L / 2), 0.14, 0.14, secondaryMat));
      modelGroup.add(createMemberMesh(new THREE.Vector3(xRight, isMono ? ridgeH : H, -L / 2), new THREE.Vector3(xRight, isMono ? ridgeH : H, L / 2), 0.14, 0.14, secondaryMat));

      const includeLaps = Boolean(inputs.includePurlinLapping ?? true);
      const lapLenM = Math.max(0.3, (inputs.purlinLapLengthMm ?? 600) / 1000);

      for (let p = 1; p < purlinLines; p++) {
        const px = xLeft + (p / purlinLines) * totalW;
        const py = roofYAtX(px) + 0.09;
        modelGroup.add(createMemberMesh(new THREE.Vector3(px, py, -L / 2), new THREE.Vector3(px, py, L / 2), 0.07, 0.13, secondaryMat));

        // Purlin Cleats & Purlin Lapping Sleeves at Frame Intersections
        for (let f = 0; f <= bays; f++) {
          const fz = -L / 2 + f * bayLen;
          const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.08), cleatMat);
          cleat.position.set(px, py - 0.04, fz);
          modelGroup.add(cleat);

          if (includeLaps && f > 0 && f < bays) {
            const lapSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.145, lapLenM), lapMat);
            lapSleeve.position.set(px, py, fz);
            modelGroup.add(lapSleeve);
          }
        }
      }

      if (inputs.includeWallCladding) {
        const sheetStartH = dadoH;
        const sheetSpanH = Math.max(0.5, H - sheetStartH);
        for (let g = 1; g <= inputs.girtLinesPerWall; g++) {
          const gy = sheetStartH + (g / (inputs.girtLinesPerWall + 1)) * sheetSpanH;
          modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft - 0.07, gy, -L / 2), new THREE.Vector3(xLeft - 0.07, gy, L / 2), 0.07, 0.13, girtMat));
          if (!isMono && !isLeanTo) {
            modelGroup.add(createMemberMesh(new THREE.Vector3(xRight + 0.07, gy, -L / 2), new THREE.Vector3(xRight + 0.07, gy, L / 2), 0.07, 0.13, girtMat));
          }
        }
      }
    }

    // Sag Rods (Roof & Wall)
    if (showSagFlange && (inputs.includeSagRods ?? true)) {
      const sagRows = inputs.sagRodRowsPerBay ?? 2;
      const rodThick = Math.max(0.025, ((inputs.sagRodDiaMm ?? 12) / 1000) * 1.8);
      for (let b = 0; b < bays; b++) {
        for (let r = 1; r <= sagRows; r++) {
          const sz = -L / 2 + (b + r / (sagRows + 1)) * bayLen;
          // Roof sag rod following roof slope
          const sagSegs = isCurve || isMultiGable ? 12 : 2;
          for (let s = 0; s < sagSegs; s++) {
            const sx1 = xLeft + (s / sagSegs) * totalW;
            const sx2 = xLeft + ((s + 1) / sagSegs) * totalW;
            modelGroup.add(
              createMemberMesh(
                new THREE.Vector3(sx1, roofYAtX(sx1) + 0.09, sz),
                new THREE.Vector3(sx2, roofYAtX(sx2) + 0.09, sz),
                rodThick,
                rodThick,
                sagRodMat
              )
            );
          }

          // Wall sag rods
          if (inputs.includeWallCladding && (inputs.includeWallSagRods ?? true)) {
            const topY = H;
            const botY = dadoH + 0.2;
            if (topY - botY > 0.5) {
              modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft - 0.07, botY, sz), new THREE.Vector3(xLeft - 0.07, topY, sz), rodThick, rodThick, sagRodMat));
              if (!isMono && !isLeanTo) {
                modelGroup.add(createMemberMesh(new THREE.Vector3(xRight + 0.07, botY, sz), new THREE.Vector3(xRight + 0.07, topY, sz), rodThick, rodThick, sagRodMat));
              }
            }
          }
        }
      }
    }

    // 3. USER-CONFIGURED X-BRACING
    if (showBracing) {
      const segs = Math.max(2, Math.round(W / 6));
      for (const br of res.resolvedBracings) {
        const bi = Math.min(bays, Math.max(1, br.bayIndex)) - 1;
        const z1 = -L / 2 + bi * bayLen;
        const z2 = -L / 2 + (bi + 1) * bayLen;
        const hasRoof = br.location === 'roof_and_walls' || br.location === 'roof_only';
        const hasLeft = br.location === 'roof_and_walls' || br.location === 'both_walls' || br.location === 'left_wall';
        const hasRight = br.location === 'roof_and_walls' || br.location === 'both_walls' || br.location === 'right_wall';

        if (hasLeft) {
          modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft, 0, z1), new THREE.Vector3(xLeft, H, z2), 0.06, 0.06, braceMat));
          modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft, H, z1), new THREE.Vector3(xLeft, 0, z2), 0.06, 0.06, braceMat));
        }
        if (hasRight) {
          const rX = isLeanTo ? xOuterRight : xRight;
          const rH = isLeanTo ? ltEaveH : isMono ? ridgeH : H;
          modelGroup.add(createMemberMesh(new THREE.Vector3(rX, 0, z1), new THREE.Vector3(rX, rH, z2), 0.06, 0.06, braceMat));
          modelGroup.add(createMemberMesh(new THREE.Vector3(rX, rH, z1), new THREE.Vector3(rX, 0, z2), 0.06, 0.06, braceMat));
        }
        if (hasRoof) {
          for (let s = 0; s < segs; s++) {
            const bx1 = xLeft + (s / segs) * W;
            const bx2 = xLeft + ((s + 1) / segs) * W;
            modelGroup.add(createMemberMesh(new THREE.Vector3(bx1, roofYAtX(bx1), z1), new THREE.Vector3(bx2, roofYAtX(bx2), z2), 0.05, 0.05, braceMat));
            modelGroup.add(createMemberMesh(new THREE.Vector3(bx1, roofYAtX(bx1), z2), new THREE.Vector3(bx2, roofYAtX(bx2), z1), 0.05, 0.05, braceMat));
          }
        }
      }
    }

    // 4. DECKING & MULTILEVEL MEZZANINE FLOORS
    const isMez = ft === 'mezzanine' || ft === 'multilevel_mezzanine';
    const hasDeck = inputs.includeDecking || inputs.buildingType === 'multistorey' || inputs.buildingType === 'decking' || isMez;
    if (showDecking && hasDeck) {
      const levels =
        inputs.buildingType === 'multistorey'
          ? Math.max(1, inputs.floorCount - 1)
          : ft === 'multilevel_mezzanine'
          ? Math.max(2, Math.min(5, Math.round(inputs.mezzanineLevels || 3)))
          : 1;
      const dW = inputs.buildingType === 'multistorey' ? W : Math.min(W, Math.max(3, inputs.deckingWidth));
      const dL = inputs.buildingType === 'multistorey' ? L : Math.min(L, Math.max(3, inputs.deckingLength));
      const dXCenter = xLeft + dW / 2;
      const dZCenter = -L / 2 + dL / 2;
      const spacingH = Math.min((H - 1.2) / (levels + 0.4), 3.3);

      for (let lvl = 1; lvl <= levels; lvl++) {
        const fy = inputs.buildingType === 'multistorey' ? lvl * inputs.eaveHeight : lvl * spacingH;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(dW, 0.14, dL), deckMat);
        slab.position.set(dXCenter, fy, dZCenter);
        modelGroup.add(slab);

        const dBays = Math.max(1, Math.round(dL / bayLen));
        for (let b = 0; b <= dBays; b++) {
          const bz = -L / 2 + b * bayLen;
          modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft, fy - 0.22, bz), new THREE.Vector3(xLeft + dW, fy - 0.22, bz), 0.16, 0.28, primarySteelMat));
        }
      }
    }

    // 5. LOWER MASONRY DADO WALL (Bricks — removable in Input!)
    if (inputs.includeDadoWall && dadoH > 0) {
      const wallThk = Math.max(0.18, inputs.dadoWallThkMm / 1000);
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThk, dadoH, L), dadoMat);
      leftWall.position.set(xLeft - 0.04, dadoH / 2, 0);
      modelGroup.add(leftWall);
      const leftCoping = new THREE.Mesh(new THREE.BoxGeometry(wallThk + 0.06, 0.08, L + 0.1), copingMat);
      leftCoping.position.set(xLeft - 0.04, dadoH + 0.04, 0);
      modelGroup.add(leftCoping);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallThk, dadoH, L), dadoMat);
      rightWall.position.set(xOuterRight + 0.04, dadoH / 2, 0);
      modelGroup.add(rightWall);
      const rightCoping = new THREE.Mesh(new THREE.BoxGeometry(wallThk + 0.06, 0.08, L + 0.1), copingMat);
      rightCoping.position.set(xOuterRight + 0.04, dadoH + 0.04, 0);
      modelGroup.add(rightCoping);

      if (inputs.dadoWallSides === 'all_walls') {
        const frontDado = new THREE.Mesh(new THREE.BoxGeometry(totalW, dadoH, wallThk), dadoMat);
        frontDado.position.set(0, dadoH / 2, L / 2 + 0.04);
        modelGroup.add(frontDado);
        const rearDado = new THREE.Mesh(new THREE.BoxGeometry(totalW, dadoH, wallThk), dadoMat);
        rearDado.position.set(0, dadoH / 2, -L / 2 - 0.04);
        modelGroup.add(rearDado);
      }
    }

    // 6. ROOF SHEETS, ROOF MONITOR, SKYLIGHTS, TURBO FANS & GUTTERS
    if (inputs.includeRoofCladding && sheetMode !== 'frame') {
      const makeRoofPanel = (panelW: number) => {
        const g = new THREE.PlaneGeometry(panelW, L);
        g.rotateX(-Math.PI / 2);
        return new THREE.Mesh(g, roofCladMat);
      };

      if (isCurve) {
        const segs = 14;
        for (let s = 0; s < segs; s++) {
          const x1 = xLeft + (s / segs) * W;
          const x2 = xLeft + ((s + 1) / segs) * W;
          const y1 = roofYAtX(x1) + 0.18;
          const y2 = roofYAtX(x2) + 0.18;
          const segLen = Math.hypot(x2 - x1, y2 - y1);
          const panel = makeRoofPanel(segLen + 0.04);
          panel.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0);
          panel.rotation.z = Math.atan2(y2 - y1, x2 - x1);
          modelGroup.add(panel);
        }
      } else if (isMultiGable) {
        const subW = W / gableCount;
        const slopeRise = ridgeH - H;
        const slopeAngle = Math.atan(slopeRise / (subW / 2));
        const slopeLen = Math.hypot(subW / 2, slopeRise);
        for (let g = 0; g < gableCount; g++) {
          const gx = xLeft + g * subW;
          const lp = makeRoofPanel(slopeLen);
          lp.position.set(gx + subW / 4, (H + ridgeH) / 2 + 0.18, 0);
          lp.rotation.z = slopeAngle;
          modelGroup.add(lp);

          const rp = makeRoofPanel(slopeLen);
          rp.position.set(gx + (3 * subW) / 4, (H + ridgeH) / 2 + 0.18, 0);
          rp.rotation.z = -slopeAngle;
          modelGroup.add(rp);
        }
      } else if (isMono) {
        const slopeRise = ridgeH - H;
        const slopeAngle = Math.atan(slopeRise / W);
        const slopeLen = Math.hypot(W, slopeRise);
        const roofPanel = makeRoofPanel(slopeLen);
        roofPanel.position.set(mainCenterX, (H + ridgeH) / 2 + 0.18, 0);
        roofPanel.rotation.z = slopeAngle;
        modelGroup.add(roofPanel);
      } else {
        const slopeRise = ridgeH - H;
        const slopeAngle = Math.atan(slopeRise / (W / 2));
        const slopeLen = Math.hypot(W / 2, slopeRise);
        const leftRoof = makeRoofPanel(slopeLen);
        leftRoof.position.set(mainCenterX - W / 4, (H + ridgeH) / 2 + 0.18, 0);
        leftRoof.rotation.z = slopeAngle;
        modelGroup.add(leftRoof);

        const rightRoof = makeRoofPanel(slopeLen);
        rightRoof.position.set(mainCenterX + W / 4, (H + ridgeH) / 2 + 0.18, 0);
        rightRoof.rotation.z = -slopeAngle;
        modelGroup.add(rightRoof);

        const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, L + 0.1), shutterFrameMat);
        ridgeCap.position.set(mainCenterX, ridgeH + 0.21, 0);
        modelGroup.add(ridgeCap);
      }

      if (isLeanTo) {
        const ltRise = ltTopH - ltEaveH;
        const ltAngle = Math.atan(ltRise / ltW);
        const ltLen = Math.hypot(ltW, ltRise);
        const ltPanel = makeRoofPanel(ltLen);
        ltPanel.position.set(xRight + ltW / 2, (ltTopH + ltEaveH) / 2 + 0.18, 0);
        ltPanel.rotation.z = -ltAngle;
        modelGroup.add(ltPanel);
      }

      // Skylights
      if (inputs.skylightCount > 0 && !isCurve && !isMultiGable) {
        const skyMat = new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          emissive: 0x0284c7,
          emissiveIntensity: 0.3,
          transparent: true,
          opacity: 0.8,
          side: THREE.DoubleSide,
        });
        const skyCount = Math.min(24, inputs.skylightCount);
        for (let s = 0; s < skyCount; s++) {
          const zPos = -L / 2 + ((s + 0.5) / skyCount) * L;
          const xSide = mainCenterX + (s % 2 === 0 ? -W * 0.24 : W * 0.24);
          const sy = roofYAtX(xSide) + 0.22;
          const skyGeom = new THREE.PlaneGeometry(2.4, 1.1);
          skyGeom.rotateX(-Math.PI / 2);
          const sky = new THREE.Mesh(skyGeom, skyMat);
          sky.position.set(xSide, sy, zPos);
          sky.rotation.z = isMono
            ? Math.atan((ridgeH - H) / W)
            : (xSide < mainCenterX ? 1 : -1) * Math.atan((ridgeH - H) / (W / 2));
          modelGroup.add(sky);
        }
      }
    }

    // Turbo Fans (Turbo Ventilators) — visible whenever count > 0
    if (inputs.turboVentCount > 0) {
      const ventMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.18 });
      const curbMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 });
      const ventCount = Math.min(24, inputs.turboVentCount);
      const diaInch = inputs.turboVentDiaInch ?? 24;
      const placement = inputs.turboVentPlacement ?? 'ridge';
      const bStart = Math.max(1, Math.min(bays, inputs.turboVentStartBay ?? 1));
      const bEnd = Math.max(bStart, Math.min(bays, inputs.turboVentEndBay ?? bays));
      const zMin = -L / 2 + (bStart - 1) * bayLen;
      const zMax = -L / 2 + bEnd * bayLen;

      for (let v = 0; v < ventCount; v++) {
        const zPos = zMin + ((v + 0.5) / ventCount) * Math.max(1, zMax - zMin);
        let vx = mainCenterX;
        if (placement === 'left_slope') vx = mainCenterX - W * 0.2;
        else if (placement === 'right_slope') vx = mainCenterX + W * 0.2;
        else if (placement === 'both_slopes') vx = mainCenterX + (v % 2 === 0 ? -W * 0.2 : W * 0.2);

        const vy = roofYAtX(vx) + 0.2;
        const tvMesh = createTurboVentMesh(diaInch, ventMat, curbMat);
        tvMesh.position.set(vx, vy, zPos);
        modelGroup.add(tvMesh);
      }
    }

    // PEB ROOF MONITOR
    if (res.roofMonitor.enabled) {
      const mW = res.roofMonitor.widthM;
      const mH = res.roofMonitor.heightM;
      const mL = res.roofMonitor.lengthM;
      const mBaseY = roofYAtX(mainCenterX) + 0.08;
      const mEaveY = mBaseY + mH;
      const mPeakY = mEaveY + mW * 0.1;

      const mFrames = Math.max(2, Math.round(mL / bayLen) + 1);
      for (let mf = 0; mf < mFrames; mf++) {
        const mz = -mL / 2 + (mf / (mFrames - 1)) * mL;
        modelGroup.add(createMemberMesh(new THREE.Vector3(mainCenterX - mW / 2, mBaseY, mz), new THREE.Vector3(mainCenterX - mW / 2, mEaveY, mz), 0.14, 0.14, monitorMat));
        modelGroup.add(createMemberMesh(new THREE.Vector3(mainCenterX + mW / 2, mBaseY, mz), new THREE.Vector3(mainCenterX + mW / 2, mEaveY, mz), 0.14, 0.14, monitorMat));
        modelGroup.add(createMemberMesh(new THREE.Vector3(mainCenterX - mW / 2, mEaveY, mz), new THREE.Vector3(mainCenterX, mPeakY, mz), 0.12, 0.12, monitorMat));
        modelGroup.add(createMemberMesh(new THREE.Vector3(mainCenterX + mW / 2, mEaveY, mz), new THREE.Vector3(mainCenterX, mPeakY, mz), 0.12, 0.12, monitorMat));
      }

      if (sheetMode !== 'frame') {
        const mSlope = Math.atan((mPeakY - mEaveY) / (mW / 2));
        const mSlopeLen = Math.hypot(mW / 2 + 0.25, mPeakY - mEaveY);
        const mRoofL = new THREE.Mesh(new THREE.BoxGeometry(mSlopeLen, 0.06, mL + 0.3), roofCladMat);
        mRoofL.position.set(mainCenterX - mW / 4, (mEaveY + mPeakY) / 2 + 0.05, 0);
        mRoofL.rotation.z = mSlope;
        modelGroup.add(mRoofL);

        const mRoofR = new THREE.Mesh(new THREE.BoxGeometry(mSlopeLen, 0.06, mL + 0.3), roofCladMat);
        mRoofR.position.set(mainCenterX + mW / 4, (mEaveY + mPeakY) / 2 + 0.05, 0);
        mRoofR.rotation.z = -mSlope;
        modelGroup.add(mRoofR);

        if (res.roofMonitor.louvered) {
          const louverMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
          const lSideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, mH * 0.75, mL), louverMat);
          lSideL.position.set(mainCenterX - mW / 2, mBaseY + mH * 0.5, 0);
          modelGroup.add(lSideL);
          const lSideR = new THREE.Mesh(new THREE.BoxGeometry(0.06, mH * 0.75, mL), louverMat);
          lSideR.position.set(mainCenterX + mW / 2, mBaseY + mH * 0.5, 0);
          modelGroup.add(lSideR);
        }
      }
    }

    // GUTTERS & DOWN-TAKE PIPES
    const addGutterAndPipes = (xSide: number, yEave: number, outwardSign: number) => {
      const gW = Math.max(0.2, inputs.gutterWidthMm / 1000);
      const gD = Math.max(0.14, inputs.gutterDepthMm / 1000);
      const gx = xSide + outwardSign * (gW / 2 + 0.05);

      const gBottom = new THREE.Mesh(new THREE.BoxGeometry(gW, 0.03, L + 0.1), gutterMat);
      gBottom.position.set(gx, yEave - gD / 2 + 0.06, 0);
      modelGroup.add(gBottom);

      const gOuter = new THREE.Mesh(new THREE.BoxGeometry(0.03, gD, L + 0.1), gutterMat);
      gOuter.position.set(gx + outwardSign * (gW / 2), yEave + 0.06, 0);
      modelGroup.add(gOuter);

      const spacing = Math.max(6, inputs.downPipeSpacingM || 14);
      const pipesCount = Math.ceil(L / spacing) + 1;
      for (let p = 0; p < pipesCount; p++) {
        const pz = -L / 2 + (p / Math.max(1, pipesCount - 1)) * (L - 0.6) + 0.3;
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, yEave, 10), pipeMat);
        pipe.position.set(gx + outwardSign * 0.03, yEave / 2, pz);
        modelGroup.add(pipe);
      }
    };

    if (inputs.includeRoofCladding) {
      if (inputs.gutterLeft) addGutterAndPipes(xLeft, H, -1);
      if (inputs.gutterRight) addGutterAndPipes(xOuterRight, isLeanTo ? ltEaveH : isMono ? ridgeH : H, 1);
    }

    // 7. WALL CLADDING SHEETS
    if (inputs.includeWallCladding && sheetMode === 'complete') {
      const sheetBaseH = dadoH;
      const sheetHLeft = Math.max(0.2, H - sheetBaseH);
      const rightTargetH = isLeanTo ? ltEaveH : isMono ? ridgeH : H;
      const sheetHRight = Math.max(0.2, rightTargetH - sheetBaseH);

      const sideL = new THREE.Mesh(new THREE.PlaneGeometry(L, sheetHLeft), wallCladMat);
      sideL.position.set(xLeft - 0.11, sheetBaseH + sheetHLeft / 2, 0);
      sideL.rotation.y = Math.PI / 2;
      modelGroup.add(sideL);

      const sideR = new THREE.Mesh(new THREE.PlaneGeometry(L, sheetHRight), wallCladMat);
      sideR.position.set(xOuterRight + 0.11, sheetBaseH + sheetHRight / 2, 0);
      sideR.rotation.y = Math.PI / 2;
      modelGroup.add(sideR);

      const gableBaseH = inputs.includeDadoWall && inputs.dadoWallSides === 'all_walls' ? dadoH : 0;
      const gableShape = new THREE.Shape();
      gableShape.moveTo(xLeft, gableBaseH);
      gableShape.lineTo(xOuterRight, gableBaseH);
      const steps = 16;
      for (let s = steps; s >= 0; s--) {
        const gx = xLeft + (s / steps) * totalW;
        gableShape.lineTo(gx, roofYAtX(gx));
      }
      gableShape.closePath();

      const gableGeom = new THREE.ShapeGeometry(gableShape);
      const frontWall = new THREE.Mesh(gableGeom, gableCladMat);
      frontWall.position.set(0, 0, L / 2 + 0.08);
      modelGroup.add(frontWall);

      const rearWall = new THREE.Mesh(gableGeom, gableCladMat);
      rearWall.position.set(0, 0, -L / 2 - 0.08);
      modelGroup.add(rearWall);
    }

    // 8. ROLLING SHUTTERS, DOORS, WINDOWS & CANOPIES
    for (const sh of inputs.shutters) {
      modelGroup.add(
        createOpeningMesh(sh, inputs, res, bayLen, shutterFrameMat, shutterSlatMat, canopyMat, glassMat, mainCenterX)
      );
    }

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
    };
  }, [inputs, res, sheetMode, showPurlins, showBracing, showDecking, showBoltsBase, showSagFlange]);

  const handleSaveSnapshot = () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const cam = cameraRef.current;
    if (!renderer || !scene || !cam) return;
    renderer.render(scene, cam);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${inputs.projectCode || 'NextGen-Prefab'}_3D_Model.png`;
    a.click();
  };

  return (
    <div className="flex flex-col h-full min-h-[400px] bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 sm:px-4 py-2 bg-slate-900/95 border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg bg-slate-950 p-0.5 border border-slate-800">
            <button
              onClick={() => setSheetMode('frame')}
              className={`px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition ${
                sheetMode === 'frame' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Steel + Joints
            </button>
            <button
              onClick={() => setSheetMode('roof_only')}
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition ${
                sheetMode === 'roof_only' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3 h-3" />
              + Roof
            </button>
            <button
              onClick={() => setSheetMode('complete')}
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition ${
                sheetMode === 'complete' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              Complete
            </button>
          </div>

          <div className="flex items-center gap-1">
            {(['iso', 'top', 'front', 'side'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setCameraPreset(p)}
                className="px-2 py-1 text-[11px] sm:text-xs rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              >
                {p === 'iso' ? 'Iso' : p === 'top' ? 'Plan' : p === 'front' ? 'Front' : 'Side'}
              </button>
            ))}
            <button
              onClick={() => setCameraPreset('iso')}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              title="Reset Camera"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: 'Plates & Bolts', active: showBoltsBase, toggle: () => setShowBoltsBase((v) => !v), color: 'text-amber-300' },
            { label: 'Sag/Flange', active: showSagFlange, toggle: () => setShowSagFlange((v) => !v), color: 'text-purple-300' },
            { label: 'Purlin/Cleat', active: showPurlins, toggle: () => setShowPurlins((v) => !v), color: 'text-slate-200' },
            { label: 'X-Bracing', active: showBracing, toggle: () => setShowBracing((v) => !v), color: 'text-rose-300' },
            { label: 'Decking', active: showDecking, toggle: () => setShowDecking((v) => !v), color: 'text-yellow-300' },
          ].map((item) => (
            <button
              key={item.label}
              onClick={item.toggle}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border transition ${
                item.active ? 'bg-slate-800 border-sky-500/50 text-slate-100' : 'bg-slate-900 border-slate-800 text-slate-500'
              }`}
            >
              {item.active ? <Eye className={`w-3 h-3 ${item.color}`} /> : <EyeOff className="w-3 h-3" />}
              {item.label}
            </button>
          ))}

          <button
            onClick={handleSaveSnapshot}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-sky-600 hover:bg-sky-500 text-white transition"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">3D PNG</span>
          </button>
        </div>
      </div>

      <div className="relative flex-1 min-h-[340px] sm:min-h-[440px]">
        <div ref={mountRef} className="w-full h-full touch-none" />
        <div className="pointer-events-none absolute bottom-3 left-3 bg-slate-950/85 backdrop-blur px-2.5 py-1 rounded-lg border border-slate-800 text-[10px] sm:text-[11px] text-slate-300">
          Drag: Rotate · Scroll: Zoom · Right-Drag: Pan · Chain: <span className="text-sky-300 font-mono">{res.rafterChain.sequenceLabel}</span>
        </div>
        <div className="pointer-events-none absolute top-3 right-3 bg-slate-950/85 backdrop-blur px-2.5 py-1 rounded-lg border border-slate-800 text-[10px] sm:text-[11px] font-mono text-sky-300">
          {res.effectiveTotalWidthM}×{inputs.length}×{res.totalBuildingHeightM}m
          {res.roofMonitor.enabled ? ` · Monitor ${res.roofMonitor.widthM}×${res.roofMonitor.heightM}m` : ''}
          {inputs.includeDadoWall ? ` · ${inputs.dadoWallHeightM}m Brick` : ''}
          {inputs.turboVentCount > 0 ? ` · ${inputs.turboVentCount} TurboFans` : ''}
        </div>
      </div>
    </div>
  );
});

Structural3DView.displayName = 'Structural3DView';
