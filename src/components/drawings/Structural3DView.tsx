import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Camera, Eye, EyeOff, Layers, RotateCcw, Sparkles } from 'lucide-react';
import { isCurveRoofFrame, isMonoSlopeFrame } from '../../engine/pebCalculator';
import type { EstimationResult, ProjectInputs, ShutterItem } from '../../types/peb';

export interface Structural3DHandle {
  captureDataUrl: () => string | null;
}

interface Props {
  inputs: ProjectInputs;
  res: EstimationResult;
}

type ViewSheetMode = 'frame' | 'roof_only' | 'complete';

function createMemberMesh(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  thicknessX: number,
  thicknessZ: number,
  material: THREE.Material
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = Math.max(0.01, dir.length());
  const geom = new THREE.BoxGeometry(thicknessX, len, thicknessZ);
  const mesh = new THREE.Mesh(geom, material);
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  mesh.position.copy(mid);
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
  mesh.quaternion.copy(quat);
  return mesh;
}

function createTaperedIGirder(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  depthStartM: number,
  depthEndM: number,
  flangeWidthM: number,
  flangeThkM: number,
  webThkM: number,
  inwardNormal: THREE.Vector3,
  steelMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = Math.max(0.05, dir.length());
  const uDir = dir.clone().normalize();
  const n = inwardNormal.clone().normalize();
  const side = new THREE.Vector3().crossVectors(uDir, n).normalize();
  const basis = new THREE.Matrix4().makeBasis(n, uDir, side);

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(depthStartM, 0);
  shape.lineTo(depthEndM, len);
  shape.lineTo(0, len);
  shape.closePath();

  const webGeom = new THREE.ExtrudeGeometry(shape, { depth: webThkM, bevelEnabled: false, steps: 1 });
  webGeom.translate(0, 0, -webThkM / 2);
  const webMesh = new THREE.Mesh(webGeom, steelMat);
  webMesh.applyMatrix4(basis);
  webMesh.position.copy(p1);
  grp.add(webMesh);

  grp.add(createMemberMesh(p1, p2, flangeThkM, flangeWidthM, steelMat));
  const ip1 = p1.clone().addScaledVector(n, depthStartM);
  const ip2 = p2.clone().addScaledVector(n, depthEndM);
  grp.add(createMemberMesh(ip1, ip2, flangeThkM, flangeWidthM, steelMat));

  return grp;
}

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

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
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

function createShutterMesh(
  sh: ShutterItem,
  inputs: ProjectInputs,
  res: EstimationResult,
  bayLen: number,
  frameMat: THREE.Material,
  slatMat: THREE.Material,
  canopyMat: THREE.Material,
  centerOffsetX: number
): THREE.Group {
  const grp = new THREE.Group();
  const W = inputs.width;
  const L = inputs.length;
  const bays = Math.max(1, Math.round(inputs.bayCount));
  const H = res.totalBuildingHeightM;
  const isLeanTo = inputs.frameType === 'lean_to';
  const ltW = isLeanTo ? Math.max(3, inputs.leanToWidthM || 8) : 0;

  const shW = Math.min(bayLen - 0.3, sh.widthM);
  const shH = Math.min(H - 0.35, sh.heightM);
  const isPersonnel = sh.type === 'personnel_door';

  const jambLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, shH, 0.22), frameMat);
  jambLeft.position.set(-shW / 2 - 0.05, shH / 2, 0);
  grp.add(jambLeft);

  const jambRight = new THREE.Mesh(new THREE.BoxGeometry(0.14, shH, 0.22), frameMat);
  jambRight.position.set(shW / 2 + 0.05, shH / 2, 0);
  grp.add(jambRight);

  const hoodH = isPersonnel ? 0.14 : 0.38;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(shW + 0.26, hoodH, 0.32), frameMat);
  hood.position.set(0, shH + hoodH / 2 - 0.04, 0);
  grp.add(hood);

  const curtain = new THREE.Mesh(new THREE.BoxGeometry(shW, shH, 0.08), slatMat);
  curtain.position.set(0, shH / 2, 0);
  grp.add(curtain);

  if (!isPersonnel) {
    const slatCount = Math.max(6, Math.round(shH * 3.5));
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.5 });
    for (let s = 1; s < slatCount; s++) {
      const sy = (s / slatCount) * shH;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(shW - 0.04, 0.025, 0.11), ribMat);
      rib.position.set(0, sy, 0);
      grp.add(rib);
    }
  }

  // Rolling Shutter Canopy
  if (sh.hasCanopy) {
    const proj = Math.max(0.6, sh.canopyProjectionM ?? 1.2);
    const cWidth = shW + 0.6;
    const canopyY = shH + hoodH + 0.08;

    const canopySheet = new THREE.Mesh(new THREE.BoxGeometry(cWidth, 0.06, proj), canopyMat);
    canopySheet.position.set(0, canopyY - 0.08, proj / 2 + 0.05);
    canopySheet.rotation.x = 0.14;
    grp.add(canopySheet);

    for (const bx of [-cWidth / 2 + 0.15, cWidth / 2 - 0.15]) {
      grp.add(
        createMemberMesh(
          new THREE.Vector3(bx, canopyY - 0.38, 0.06),
          new THREE.Vector3(bx, canopyY - 0.12, proj),
          0.07,
          0.09,
          frameMat
        )
      );
    }
  }

  if (sh.wall === 'left') {
    const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
    const zPos = -L / 2 + (bayIdx + 0.5) * bayLen;
    grp.position.set(centerOffsetX - W / 2 - 0.12, 0, zPos);
    grp.rotation.y = -Math.PI / 2;
  } else if (sh.wall === 'right') {
    const bayIdx = Math.min(bays, Math.max(1, sh.bayIndex)) - 1;
    const zPos = -L / 2 + (bayIdx + 0.5) * bayLen;
    grp.position.set(centerOffsetX + W / 2 + ltW + 0.12, 0, zPos);
    grp.rotation.y = Math.PI / 2;
  } else if (sh.wall === 'front') {
    const posFrac = Math.min(3, Math.max(1, sh.bayIndex)) / 4;
    const xPos = centerOffsetX - W / 2 + posFrac * W;
    grp.position.set(xPos, 0, L / 2 + 0.12);
  } else {
    const posFrac = Math.min(3, Math.max(1, sh.bayIndex)) / 4;
    const xPos = centerOffsetX - W / 2 + posFrac * W;
    grp.position.set(xPos, 0, -L / 2 - 0.12);
    grp.rotation.y = Math.PI;
  }

  return grp;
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
    scene.background = new THREE.Color(sheetMode === 'frame' ? '#080e1a' : '#0c1628');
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
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0, res.totalBuildingHeightM * 0.35, 0);
    controls.update();
    controlsRef.current = controls;

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.95));
    const sun = new THREE.DirectionalLight(0xffffff, 1.15);
    sun.position.set(50, 80, 55);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.4);
    rim.position.set(-45, 25, -45);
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
    // Center main building + lean-to around X=0
    const mainCenterX = isLeanTo ? -ltW / 2 : 0;
    const xLeft = mainCenterX - W / 2;
    const xRight = mainCenterX + W / 2;
    const xOuterRight = xRight + ltW;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(totalW + 2.2, 0.22, L + 2.2),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })
    );
    plinth.position.set(0, -0.11, 0);
    scene.add(plinth);

    const gridSize = Math.ceil(Math.max(totalW, L) * 1.45);
    const gridHelper = new THREE.GridHelper(gridSize, Math.min(60, Math.round(gridSize / 2)), 0x1e293b, 0x111a2c);
    gridHelper.position.y = -0.22;
    scene.add(gridHelper);

    const primarySteelMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(inputs.steelColor || '#0284c7'),
      metalness: 0.55,
      roughness: 0.32,
    });
    const secondaryMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.55, roughness: 0.38 });
    const girtMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.42 });
    const braceMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.4, roughness: 0.4 });
    const boltMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.25 });
    const basePlateMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.3 });
    const footingMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
    const gutterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6, roughness: 0.3 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.4 });
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.32 });
    const monitorMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, metalness: 0.45, roughness: 0.38 });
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
      metalness: 0.35,
      roughness: 0.42,
      side: THREE.DoubleSide,
      transparent: sheetMode === 'frame',
      opacity: sheetMode === 'frame' ? 0.12 : 0.97,
    });
    const wallCladMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      metalness: 0.28,
      roughness: 0.48,
      side: THREE.DoubleSide,
      transparent: sheetMode !== 'complete',
      opacity: sheetMode === 'complete' ? 0.96 : 0.08,
    });
    const gableCladMat = new THREE.MeshStandardMaterial({
      map: gableTex,
      metalness: 0.28,
      roughness: 0.48,
      side: THREE.DoubleSide,
      transparent: sheetMode !== 'complete',
      opacity: sheetMode === 'complete' ? 0.96 : 0.08,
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

    const shutterFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.4 });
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

    // 1. PORTAL FRAMES
    for (let i = 0; i <= bays; i++) {
      const z = -L / 2 + i * bayLen;
      const leftBase = new THREE.Vector3(xLeft, 0, z);
      const leftTop = new THREE.Vector3(xLeft, H, z);
      const rightBase = new THREE.Vector3(xRight, 0, z);
      const rightTop = new THREE.Vector3(xRight, isMono ? ridgeH : H, z);

      modelGroup.add(createTaperedIGirder(leftBase, leftTop, colD1, colD2, colFlW, colFlT, colWebT, new THREE.Vector3(1, 0, 0), primarySteelMat));
      modelGroup.add(createTaperedIGirder(rightBase, rightTop, colD1, colD2, colFlW, colFlT, colWebT, new THREE.Vector3(-1, 0, 0), primarySteelMat));

      for (let ic = 1; ic <= res.interiorColumnLines; ic++) {
        const frac = ic / (res.interiorColumnLines + 1);
        const ix = xLeft + frac * W;
        const iy = roofYAtX(ix);
        modelGroup.add(createMemberMesh(new THREE.Vector3(ix, 0, z), new THREE.Vector3(ix, iy, z), 0.3, 0.3, primarySteelMat));
      }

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
          modelGroup.add(createTaperedIGirder(new THREE.Vector3(gx1, H, z), new THREE.Vector3(gxMid, ridgeH, z), rafD1, rafD2, rafFlW, rafFlT, rafWebT, new THREE.Vector3(0.1, -1, 0), primarySteelMat));
          modelGroup.add(createTaperedIGirder(new THREE.Vector3(gx2, H, z), new THREE.Vector3(gxMid, ridgeH, z), rafD1, rafD2, rafFlW, rafFlT, rafWebT, new THREE.Vector3(-0.1, -1, 0), primarySteelMat));
        }
      } else if (isMono) {
        modelGroup.add(createTaperedIGirder(leftTop, rightTop, rafD1, rafD2, rafFlW, rafFlT, rafWebT, new THREE.Vector3(0, -1, 0), primarySteelMat));
      } else {
        const ridgePt = new THREE.Vector3(mainCenterX, ridgeH, z);
        modelGroup.add(createTaperedIGirder(leftTop, ridgePt, rafD1, rafD2, rafFlW, rafFlT, rafWebT, new THREE.Vector3(0.1, -1, 0), primarySteelMat));
        modelGroup.add(createTaperedIGirder(rightTop, ridgePt, rafD1, rafD2, rafFlW, rafFlT, rafWebT, new THREE.Vector3(-0.1, -1, 0), primarySteelMat));
      }

      if (isLeanTo) {
        modelGroup.add(createMemberMesh(new THREE.Vector3(xOuterRight, 0, z), new THREE.Vector3(xOuterRight, ltEaveH, z), 0.28, 0.28, primarySteelMat));
        modelGroup.add(createMemberMesh(new THREE.Vector3(xRight, ltTopH, z), new THREE.Vector3(xOuterRight, ltEaveH, z), 0.34, 0.16, primarySteelMat));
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
        const addBaseDetail = (bx: number, inwardSign: number) => {
          const pad = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.38, 1.75), footingMat);
          pad.position.set(bx + inwardSign * 0.2, -0.4, z);
          modelGroup.add(pad);

          const ped = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.25, 0.65), footingMat);
          ped.position.set(bx + inwardSign * 0.2, -0.09, z);
          modelGroup.add(ped);

          const bp = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.42), basePlateMat);
          bp.position.set(bx + inwardSign * (colD1 * 0.5), 0.025, z);
          modelGroup.add(bp);

          const zOffsets = [-0.15, 0.15];
          const xOffsets = inputs.anchorBoltsPerColumn === 6 ? [-0.25, 0, 0.25] : [-0.24, 0.24];
          for (const xo of xOffsets) {
            for (const zo of zOffsets) {
              const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 8), boltMat);
              bolt.position.set(bx + inwardSign * (colD1 * 0.5) + xo, 0.09, z + zo);
              modelGroup.add(bolt);
            }
          }
        };
        addBaseDetail(xLeft, 1);
        addBaseDetail(xRight, -1);
      }
    }

    // EOT Crane Longitudinal Runway Girders + Bridge Girder
    if (isEotCrane) {
      const crH = Math.min(H - 1.0, Math.max(3.0, inputs.craneRailHeightM || 5.0));
      modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft + 0.8, crH + 0.22, -L / 2), new THREE.Vector3(xLeft + 0.8, crH + 0.22, L / 2), 0.28, 0.5, craneMat));
      modelGroup.add(createMemberMesh(new THREE.Vector3(xRight - 0.8, crH + 0.22, -L / 2), new THREE.Vector3(xRight - 0.8, crH + 0.22, L / 2), 0.28, 0.5, craneMat));
      // Overhead Crane Bridge Beam at mid building
      modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft + 0.8, crH + 0.65, 0), new THREE.Vector3(xRight - 0.8, crH + 0.65, 0), 0.45, 0.55, craneMat));
    }

    // 2. PURLINS & GIRTS
    if (showPurlins) {
      modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft, H, -L / 2), new THREE.Vector3(xLeft, H, L / 2), 0.14, 0.14, secondaryMat));
      modelGroup.add(createMemberMesh(new THREE.Vector3(xRight, isMono ? ridgeH : H, -L / 2), new THREE.Vector3(xRight, isMono ? ridgeH : H, L / 2), 0.14, 0.14, secondaryMat));

      const purlinLines = Math.max(4, Math.ceil(totalW / Math.max(0.8, inputs.purlinSpacingM)));
      for (let p = 1; p < purlinLines; p++) {
        const px = xLeft + (p / purlinLines) * totalW;
        const py = roofYAtX(px) + 0.09;
        modelGroup.add(createMemberMesh(new THREE.Vector3(px, py, -L / 2), new THREE.Vector3(px, py, L / 2), 0.07, 0.13, secondaryMat));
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

    // 5. LOWER MASONRY DADO WALL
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

    // 6. ROOF SHEETS, ROOF MONITOR, SKYLIGHTS, TURBO VENTS, & GUTTERS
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

      // Turbo Vents
      if (inputs.turboVentCount > 0) {
        const ventMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 });
        const ventCount = Math.min(18, inputs.turboVentCount);
        for (let v = 0; v < ventCount; v++) {
          const zPos = -L / 2 + ((v + 0.5) / ventCount) * L;
          const baseVent = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.35, 12), ventMat);
          baseVent.position.set(mainCenterX, ridgeH + 0.35, zPos);
          modelGroup.add(baseVent);
          const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), ventMat);
          dome.position.set(mainCenterX, ridgeH + 0.58, zPos);
          modelGroup.add(dome);
        }
      }
    }

    // PEB ROOF MONITOR (3D Posts, Rafters, Louvers & Monitor Roof)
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

    // 8. ROLLING SHUTTERS & CANOPIES
    for (const sh of inputs.shutters) {
      modelGroup.add(createShutterMesh(sh, inputs, res, bayLen, shutterFrameMat, shutterSlatMat, canopyMat, mainCenterX));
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
  }, [inputs, res, sheetMode, showPurlins, showBracing, showDecking, showBoltsBase]);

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
              Steel + Bolts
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
            { label: 'Bolts/Base', active: showBoltsBase, toggle: () => setShowBoltsBase((v) => !v), color: 'text-amber-300' },
            { label: 'Purlins/Girts', active: showPurlins, toggle: () => setShowPurlins((v) => !v), color: 'text-slate-200' },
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
          Drag/Touch: Rotate · Pinch/Scroll: Zoom · Right-Drag: Pan
        </div>
        <div className="pointer-events-none absolute top-3 right-3 bg-slate-950/85 backdrop-blur px-2.5 py-1 rounded-lg border border-slate-800 text-[10px] sm:text-[11px] font-mono text-sky-300">
          {res.effectiveTotalWidthM}×{inputs.length}×{res.totalBuildingHeightM}m
          {res.roofMonitor.enabled ? ` · Monitor ${res.roofMonitor.widthM}×${res.roofMonitor.heightM}m` : ''}
          {inputs.includeDadoWall ? ` · ${inputs.dadoWallHeightM}m Wall` : ''}
        </div>
      </div>
    </div>
  );
});

Structural3DView.displayName = 'Structural3DView';
