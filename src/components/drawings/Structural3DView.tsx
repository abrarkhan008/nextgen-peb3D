import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Camera, Eye, EyeOff, Layers, RotateCcw, Sparkles } from 'lucide-react';
import { isCurveRoofFrame, isMonoSlopeFrame } from '../../engine/pebCalculator';
import { PURLIN_PROFILES } from '../../engine/presets';
import type { DesignCheckSummary, EstimationResult, MemberCheckResult, ProjectInputs } from '../../types/peb';
import {
  createBasePlateAssembly,
  createBoltedConnectionPlate,
  createBracingGussetPlate,
  createMemberMesh,
  createOpeningMesh,
  createStaircaseMesh,
  createTaperedIGirder,
  createTurboVentMesh,
} from './structural3dHelpers';

export interface Structural3DHandle {
  captureDataUrl: () => string | null;
}

interface Props {
  inputs: ProjectInputs;
  res: EstimationResult;
  analysis?: DesignCheckSummary;
  colorMode?: 'material' | 'stress';
  onColorModeChange?: (mode: 'material' | 'stress') => void;
}

type ViewSheetMode = 'frame' | 'roof_only' | 'cutaway' | 'complete';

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

function disposeGroupResources(group: THREE.Group) {
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && mesh.geometry.userData?.disposable) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mList) {
        mats.add(m);
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) texs.add(std.map);
      }
    }
  });
  texs.forEach((t) => t.dispose());
  mats.forEach((m) => m.dispose());
  group.clear();
}

export const Structural3DView = forwardRef<Structural3DHandle, Props>(
  ({ inputs, res, analysis, colorMode: propColorMode, onColorModeChange }, ref) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const prevBuildingTypeRef = useRef<string>(inputs.buildingType);

  const [sheetMode, setSheetMode] = useState<ViewSheetMode>(
    inputs.buildingType === 'multistorey' || inputs.buildingType === 'decking' ? 'cutaway' : 'complete'
  );
  const [internalColorMode, setInternalColorMode] = useState<'material' | 'stress'>('material');
  const activeColorMode = propColorMode ?? internalColorMode;
  const setActiveColorMode = (m: 'material' | 'stress') => {
    setInternalColorMode(m);
    onColorModeChange?.(m);
  };
  const [showPurlins, setShowPurlins] = useState(true);
  const [showBracing, setShowBracing] = useState(true);
  const [showDecking, setShowDecking] = useState(true);
  const [showBoltsBase, setShowBoltsBase] = useState(true);
  const [showSagFlange, setShowSagFlange] = useState(true);

  // Automatically switch to Cutaway when user switches into Multi-Storey or Decking mode so floors/decking are clearly visible!
  useEffect(() => {
    if (prevBuildingTypeRef.current !== inputs.buildingType) {
      prevBuildingTypeRef.current = inputs.buildingType;
      if (inputs.buildingType === 'multistorey' || inputs.buildingType === 'decking') {
        setSheetMode('cutaway');
        setShowDecking(true);
      } else {
        setSheetMode('complete');
      }
    }
  }, [inputs.buildingType]);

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

    if (preset === 'iso') cam.position.set(maxDim * 0.68, maxDim * 0.38, maxDim * 0.72);
    else if (preset === 'top') cam.position.set(0, maxDim * 1.15, 0.01);
    else if (preset === 'front') cam.position.set(0, res.ridgeHeightM * 0.55, maxDim * 0.92);
    else cam.position.set(-maxDim * 0.92, res.ridgeHeightM * 0.55, 0);
    ctrl.update();
  };

  // 1. INITIALIZE PERSISTENT WEBGL RENDERER & SCENE ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1424');
    sceneRef.current = scene;

    const widthPx = Math.max(300, container.clientWidth || 900);
    const heightPx = Math.max(300, container.clientHeight || 520);

    const camera = new THREE.PerspectiveCamera(44, widthPx / heightPx, 0.2, 950);
    const maxDim = Math.max(res.effectiveTotalWidthM, inputs.length, res.ridgeHeightM);
    camera.position.set(maxDim * 0.68, maxDim * 0.38, maxDim * 0.72);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(widthPx, heightPx);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, res.totalBuildingHeightM * 0.35, 0);
    controls.update();
    controlsRef.current = controls;

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.1));
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.3);
    sun.position.set(55, 85, 60);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rim.position.set(-48, 30, -48);
    scene.add(rim);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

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
      if (w > 10 && h > 10) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderer.render(scene, camera);
      }
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      disposeGroupResources(modelGroup);
      controls.dispose();
      renderer.dispose();
      rendererRef.current = null;
      modelGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. REBUILD ONLY MODEL GEOMETRY WHEN INPUTS OR VISIBILITY CHANGE (ZERO WEBGL RECREATION)
  useEffect(() => {
    const scene = sceneRef.current;
    const modelGroup = modelGroupRef.current;
    if (!scene || !modelGroup) return;

    scene.background = new THREE.Color(sheetMode === 'frame' ? '#070d18' : '#0b1424');
    disposeGroupResources(modelGroup);

    const W = inputs.width;
    const totalW = res.effectiveTotalWidthM;
    const L = inputs.length;
    const bays = Math.max(1, Math.round(inputs.bayCount));
    const bayLen = L / bays;
    const H = res.totalBuildingHeightM;
    const ridgeH = res.ridgeHeightM;
    const ft = inputs.frameType;
    const isMultiStorey = inputs.buildingType === 'multistorey';
    const isDeckingMode = inputs.buildingType === 'decking';
    const hasPitchedRoof = !isDeckingMode || inputs.includeRoofCladding;
    const isMono = isMonoSlopeFrame(ft) && hasPitchedRoof && !isMultiStorey && !isDeckingMode;
    const isCurve = isCurveRoofFrame(ft) && hasPitchedRoof && !isMultiStorey && !isDeckingMode;
    const isMultiGable = ft === 'multi_gable' && hasPitchedRoof && !isMultiStorey && !isDeckingMode;
    const isLeanTo = ft === 'lean_to' && hasPitchedRoof && !isMultiStorey && !isDeckingMode;
    const isEotCrane = ft === 'eot_crane' && !isMultiStorey && !isDeckingMode;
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

    const plinthGeom = new THREE.BoxGeometry(totalW + 2.4, 0.22, L + 2.4);
    plinthGeom.userData.disposable = true;
    const plinth = new THREE.Mesh(
      plinthGeom,
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88, metalness: 0.05 })
    );
    plinth.position.set(0, -0.11, 0);
    modelGroup.add(plinth);

    const gridSize = Math.ceil(Math.max(totalW, L) * 1.45);
    const gridHelper = new THREE.GridHelper(gridSize, Math.min(48, Math.round(gridSize / 2)), 0x1e293b, 0x111a2c);
    gridHelper.position.y = -0.22;
    modelGroup.add(gridHelper);

    const getRatioColorHex = (groups: MemberCheckResult['groupKey'][], fallbackHex: number | string) => {
      if (activeColorMode !== 'stress' || !analysis) return fallbackHex;
      const matched = analysis.checks.filter((c) => groups.includes(c.groupKey));
      if (matched.length === 0) return '#10b981';
      const maxR = matched.reduce((m, c) => Math.max(m, c.ratio), 0);
      if (maxR > 1.0) return '#ef4444';
      if (maxR > 0.85) return '#f59e0b';
      return '#10b981';
    };

    const primarySteelMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(
        getRatioColorHex(['main_column', 'rafter_r1', 'curve_rafter', 'floor_beam'], inputs.steelColor || '#0284c7')
      ),
      metalness: activeColorMode === 'stress' ? 0.35 : 0.58,
      roughness: 0.3,
    });
    const centerRafterMat = new THREE.MeshStandardMaterial({
      color:
        activeColorMode === 'stress'
          ? new THREE.Color(getRatioColorHex(['rafter_r3', 'rafter_r2', 'rafter_r1'], '#10b981'))
          : new THREE.Color(inputs.steelColor || '#0284c7').lerp(new THREE.Color('#38bdf8'), 0.28),
      metalness: activeColorMode === 'stress' ? 0.35 : 0.6,
      roughness: 0.28,
    });
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(getRatioColorHex(['purlin', 'eave_strut', 'tie_beam'], 0xcbd5e1)),
      metalness: activeColorMode === 'stress' ? 0.35 : 0.58,
      roughness: 0.35,
    });
    const lapMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.65, roughness: 0.3 });
    const girtMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(getRatioColorHex(['girt'], 0x94a3b8)),
      metalness: activeColorMode === 'stress' ? 0.35 : 0.5,
      roughness: 0.42,
    });
    const braceMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(getRatioColorHex(['bracing'], 0xef4444)),
      metalness: 0.45,
      roughness: 0.38,
    });
    const sagRodMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.72, roughness: 0.25 });
    const flangeBraceMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(getRatioColorHex(['flange_brace'], 0xc084fc)),
      metalness: 0.55,
      roughness: 0.32,
    });
    const boltMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.22 });
    const connPlateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(getRatioColorHex(['connection_plate'], 0xf97316)),
      metalness: 0.68,
      roughness: 0.28,
    });
    const stiffenerMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.62, roughness: 0.3 });
    const cleatMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.3 });
    const basePlateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(getRatioColorHex(['base_plate'], 0xf59e0b)),
      metalness: 0.68,
      roughness: 0.28,
    });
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

    const deckSheetTex = createCorrugatedTexture('#94a3b8', Math.max(4, W / 1.4), 2);
    const deckSheetMat = new THREE.MeshStandardMaterial({
      map: deckSheetTex,
      metalness: 0.68,
      roughness: 0.32,
      side: THREE.DoubleSide,
    });
    const slabConcreteMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.72,
      roughness: 0.82,
      metalness: 0.08,
    });

    const roofTex = createCorrugatedTexture(inputs.roofSheetColor || '#1d4ed8', L / 2.2, 2);
    const wallTex = createCorrugatedTexture(inputs.wallSheetColor || '#e2e8f0', L / 2.2, 2);
    const gableTex = createCorrugatedTexture(inputs.wallSheetColor || '#e2e8f0', W / 2.2, 2);

    const roofOpacity = sheetMode === 'frame' ? 0.07 : sheetMode === 'cutaway' ? 0.42 : 0.97;
    const wallOpacity = sheetMode === 'complete' ? 0.95 : sheetMode === 'cutaway' ? 0.16 : 0.05;

    const roofCladMat = new THREE.MeshStandardMaterial({
      map: roofTex,
      metalness: 0.38,
      roughness: 0.38,
      side: THREE.DoubleSide,
      transparent: roofOpacity < 0.95,
      opacity: roofOpacity,
    });
    const wallCladMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      metalness: 0.3,
      roughness: 0.45,
      side: THREE.DoubleSide,
      transparent: wallOpacity < 0.95,
      opacity: wallOpacity,
      depthWrite: wallOpacity > 0.8,
    });
    const gableCladMat = new THREE.MeshStandardMaterial({
      map: gableTex,
      metalness: 0.3,
      roughness: 0.45,
      side: THREE.DoubleSide,
      transparent: wallOpacity < 0.95,
      opacity: wallOpacity,
      depthWrite: wallOpacity > 0.8,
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
    const colD2 = isMultiStorey ? colD1 : Math.max(0.45, inputs.colWebDepthEndMm / 1000);
    const colFlW = Math.max(0.16, inputs.colFlangeWidthMm / 1000);
    const colFlT = Math.max(0.025, inputs.colFlangeThkMm / 1000);
    const colWebT = Math.max(0.018, inputs.colWebThkMm / 1000);

    const rafD1 = Math.max(0.36, inputs.rafWebDepthStartMm / 1000);
    const rafD2 = isMultiStorey ? rafD1 : Math.max(0.3, inputs.rafWebDepthEndMm / 1000);
    const rafFlW = Math.max(0.15, inputs.rafFlangeWidthMm / 1000);
    const rafFlT = Math.max(0.025, inputs.rafFlangeThkMm / 1000);
    const rafWebT = Math.max(0.018, inputs.rafWebThkMm / 1000);

    const r2D1 = Math.max(0.25, (inputs.raf2WebDepthStartMm ?? inputs.rafWebDepthEndMm) / 1000);
    const r2D2 =
      (inputs.raf2ProfileType ?? 'equal') === 'equal'
        ? r2D1
        : Math.max(0.25, (inputs.raf2WebDepthEndMm ?? inputs.rafWebDepthEndMm) / 1000);
    const r2FlW = Math.max(0.14, (inputs.raf2FlangeWidthMm ?? inputs.rafFlangeWidthMm) / 1000);
    const r2FlT = Math.max(0.022, (inputs.raf2FlangeThkMm ?? inputs.rafFlangeThkMm) / 1000);
    const r2WebT = Math.max(0.016, (inputs.raf2WebThkMm ?? inputs.rafWebThkMm) / 1000);
    const crEndD = Math.max(0.25, (inputs.centerRafterWebDepthEndMm ?? inputs.rafWebDepthEndMm) / 1000);

    const includeStiffeners = Boolean(inputs.includeWebStiffeners ?? true);
    const colStfCount = includeStiffeners ? Math.max(1, inputs.colStiffenersPerCol ?? 3) : 0;
    const rafStfCount = includeStiffeners ? Math.max(1, inputs.rafStiffenersPerSide ?? 4) : 0;
    const stfThkM = Math.max(0.016, (inputs.stiffenerThkMm ?? 10) / 1000);

    const kneeType = res.rafterChain.kneeJointType;
    const roofTopLiftY =
      hasPitchedRoof && !isMono && !isCurve && !isMultiGable && kneeType === 'top_mount' ? rafD1 * 0.95 : 0;
    const purlinDepthM = Math.max(0.12, (PURLIN_PROFILES[inputs.purlinProfile]?.depthMm ?? 200) / 1000);
    const purlinSitOffsetY = rafFlT * 0.5 + purlinDepthM * 0.5 + 0.025;
    const tieBeamMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(getRatioColorHex(['tie_beam'], 0x38bdf8)),
      metalness: 0.65,
      roughness: 0.3,
    });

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

    const partsPerSide = res.rafterChain.partsPerSide;
    const hasCenterRafter = res.rafterChain.includeCenterRafter;
    const centerHalfSpan = hasCenterRafter ? res.rafterChain.centerRafterSpanM / 2 : 0;

    // 1. PORTAL FRAMES + MULTI-STOREY COLUMN GRID + STIFFENERS + CONNECTION PLATES
    for (let i = 0; i <= bays; i++) {
      const z = -L / 2 + i * bayLen;
      const isEndFrame = i === 0 || i === bays;
      const useEndCol = Boolean(inputs.customEndFrameCols && isEndFrame && !isMultiStorey);
      const useEndRaf = Boolean(inputs.customEndFrameRafters && isEndFrame && !isMultiStorey);

      const fColD1 = useEndCol ? Math.max(0.2, (inputs.endColWebDepthStartMm ?? inputs.colWebDepthStartMm) / 1000) : colD1;
      const fColD2 = useEndCol ? Math.max(0.25, (inputs.endColWebDepthEndMm ?? inputs.colWebDepthEndMm) / 1000) : colD2;
      const fColFlW = useEndCol ? Math.max(0.12, (inputs.endColFlangeWidthMm ?? inputs.colFlangeWidthMm) / 1000) : colFlW;
      const fColFlT = useEndCol ? Math.max(0.018, (inputs.endColFlangeThkMm ?? inputs.colFlangeThkMm) / 1000) : colFlT;
      const fColWebT = useEndCol ? Math.max(0.014, (inputs.endColWebThkMm ?? inputs.colWebThkMm) / 1000) : colWebT;

      const fRafD1 = useEndRaf ? Math.max(0.24, (inputs.endRafWebDepthStartMm ?? inputs.rafWebDepthStartMm) / 1000) : rafD1;
      const fRafD2 = useEndRaf ? Math.max(0.22, (inputs.endRafWebDepthEndMm ?? inputs.rafWebDepthEndMm) / 1000) : rafD2;
      const fRafFlW = useEndRaf ? Math.max(0.12, (inputs.endRafFlangeWidthMm ?? inputs.rafFlangeWidthMm) / 1000) : rafFlW;
      const fRafFlT = useEndRaf ? Math.max(0.018, (inputs.endRafFlangeThkMm ?? inputs.rafFlangeThkMm) / 1000) : rafFlT;
      const fRafWebT = useEndRaf ? Math.max(0.014, (inputs.endRafWebThkMm ?? inputs.rafWebThkMm) / 1000) : rafWebT;

      const leftBase = new THREE.Vector3(xLeft, 0, z);
      const leftTop = new THREE.Vector3(xLeft, H, z);
      const rightBase = new THREE.Vector3(xRight, 0, z);
      const rightTop = new THREE.Vector3(xRight, isMono ? ridgeH : H, z);

      modelGroup.add(
        createTaperedIGirder(
          leftBase, leftTop, fColD1, fColD2, fColFlW, fColFlT, fColWebT,
          new THREE.Vector3(1, 0, 0), primarySteelMat, colStfCount, stiffenerMat, stfThkM
        )
      );
      modelGroup.add(
        createTaperedIGirder(
          rightBase, rightTop, fColD1, fColD2, fColFlW, fColFlT, fColWebT,
          new THREE.Vector3(-1, 0, 0), primarySteelMat, colStfCount, stiffenerMat, stfThkM
        )
      );

      for (let ic = 1; ic <= res.interiorColumnLines; ic++) {
        const frac = ic / (res.interiorColumnLines + 1);
        const ix = xLeft + frac * W;
        const iy = roofYAtX(ix) + roofTopLiftY;
        modelGroup.add(createMemberMesh(new THREE.Vector3(ix, 0, z), new THREE.Vector3(ix, iy, z), 0.34, 0.34, primarySteelMat));
        if (showBoltsBase) {
          modelGroup.add(
            createBasePlateAssembly(ix - 0.15, z, 1, 0.3, inputs, footingMat, groutMat, basePlateMat, stiffenerMat, boltMat)
          );
        }
      }

      if (!hasPitchedRoof) {
        // Decking Sheet Mode without pitched roof: Flat top deck girders across width (no PEB rafters)
        modelGroup.add(
          createMemberMesh(new THREE.Vector3(xLeft, H - 0.18, z), new THREE.Vector3(xRight, H - 0.18, z), 0.22, 0.36, primarySteelMat)
        );
      } else if (isCurve) {
        const segs = 12;
        for (let s = 0; s < segs; s++) {
          const x1 = xLeft + (s / segs) * W;
          const x2 = xLeft + ((s + 1) / segs) * W;
          modelGroup.add(createMemberMesh(new THREE.Vector3(x1, roofYAtX(x1), z), new THREE.Vector3(x2, roofYAtX(x2), z), fRafD2 * 0.9, fRafFlW, primarySteelMat));
        }
      } else if (isMultiGable) {
        const subW = W / gableCount;
        for (let g = 0; g < gableCount; g++) {
          const gx1 = xLeft + g * subW;
          const gxMid = gx1 + subW / 2;
          const gx2 = gx1 + subW;
          const dirL = new THREE.Vector3(subW / 2, ridgeH - H, 0).normalize();
          const normL = new THREE.Vector3(dirL.y, -dirL.x, 0).normalize();
          const dirR = new THREE.Vector3(-subW / 2, ridgeH - H, 0).normalize();
          const normR = new THREE.Vector3(-dirR.y, dirR.x, 0).normalize();
          modelGroup.add(createTaperedIGirder(new THREE.Vector3(gx1, H, z), new THREE.Vector3(gxMid, ridgeH, z), fRafD1, fRafD2, fRafFlW, fRafFlT, fRafWebT, normL, primarySteelMat, rafStfCount, stiffenerMat, stfThkM));
          modelGroup.add(createTaperedIGirder(new THREE.Vector3(gx2, H, z), new THREE.Vector3(gxMid, ridgeH, z), fRafD1, fRafD2, fRafFlW, fRafFlT, fRafWebT, normR, primarySteelMat, rafStfCount, stiffenerMat, stfThkM));
        }
      } else if (isMono) {
        const slopeDir = new THREE.Vector3().subVectors(rightTop, leftTop).normalize();
        const inNorm = new THREE.Vector3(slopeDir.y, -slopeDir.x, 0).normalize();
        for (let p = 0; p < partsPerSide; p++) {
          const t1 = p / partsPerSide;
          const t2 = (p + 1) / partsPerSide;
          const sp1 = leftTop.clone().lerp(rightTop, t1);
          const sp2 = leftTop.clone().lerp(rightTop, t2);
          const isR2 = !useEndRaf && p === 1;
          const d1 = isR2 ? r2D1 : fRafD1;
          const d2 = isR2 ? r2D2 : fRafD2;
          const segStf = includeStiffeners ? Math.max(1, Math.round(rafStfCount / partsPerSide)) : 0;
          modelGroup.add(createTaperedIGirder(sp1, sp2, d1, d2, isR2 ? r2FlW : fRafFlW, isR2 ? r2FlT : fRafFlT, isR2 ? r2WebT : fRafWebT, inNorm, primarySteelMat, segStf, stiffenerMat, stfThkM));
          if (showBoltsBase && p > 0 && inputs.connRaf1ToRaf2) {
            modelGroup.add(createBoltedConnectionPlate(sp1, slopeDir, inNorm, inputs.connRaf1ToRaf2, connPlateMat, boltMat, d1, 'splice', stiffenerMat, includeStiffeners));
          }
        }
      } else {
        const ridgePt = new THREE.Vector3(mainCenterX, ridgeH, z);
        const crLeftX = mainCenterX - centerHalfSpan;
        const crRightX = mainCenterX + centerHalfSpan;
        const crLeftPt = new THREE.Vector3(crLeftX, roofYAtX(crLeftX), z);
        const crRightPt = new THREE.Vector3(crRightX, roofYAtX(crRightX), z);
        const topLiftY = roofTopLiftY;

        const buildSlopeChain = (eavePt: THREE.Vector3, innerEndPt: THREE.Vector3, xDirSign: number) => {
          const eaveStart = eavePt.clone().add(new THREE.Vector3(0, topLiftY, 0));
          const innerTarget = innerEndPt.clone().add(new THREE.Vector3(0, topLiftY, 0));
          const slopeDir = new THREE.Vector3().subVectors(innerTarget, eaveStart).normalize();
          const inNorm = (xDirSign > 0
            ? new THREE.Vector3(slopeDir.y, -slopeDir.x, 0)
            : new THREE.Vector3(-slopeDir.y, slopeDir.x, 0)
          ).normalize();

          if (showBoltsBase && inputs.connColToRaf1) {
            const cp1Pos = kneeType === 'top_mount'
              ? eavePt.clone().add(new THREE.Vector3(xDirSign * (fColD2 * 0.5), 0.0, 0))
              : eaveStart.clone().addScaledVector(slopeDir, 0.02);
            modelGroup.add(createBoltedConnectionPlate(cp1Pos, slopeDir, inNorm, inputs.connColToRaf1, connPlateMat, boltMat, fRafD1, kneeType, stiffenerMat, includeStiffeners));
          }

          const totalSideLen = Math.max(0.1, res.rafterChain.sidePartLengthsM.reduce((a, b) => a + b, 0));
          let accFrac = 0;
          for (let p = 0; p < partsPerSide; p++) {
            const segLen = res.rafterChain.sidePartLengthsM[p] ?? totalSideLen / partsPerSide;
            const segFrac = segLen / totalSideLen;
            const t1 = accFrac;
            const t2 = Math.min(1, accFrac + segFrac);
            accFrac = t2;
            const sp1 = eaveStart.clone().lerp(innerTarget, t1);
            const sp2 = eaveStart.clone().lerp(innerTarget, t2);
            const isR2 = !useEndRaf && p === 1;
            const d1 = isR2 ? r2D1 : fRafD1;
            const d2 = isR2 ? r2D2 : fRafD2;
            const segStf = includeStiffeners ? Math.max(1, Math.round(rafStfCount / partsPerSide)) : 0;
            modelGroup.add(
              createTaperedIGirder(
                sp1, sp2, d1, d2, isR2 ? r2FlW : fRafFlW, isR2 ? r2FlT : fRafFlT, isR2 ? r2WebT : fRafWebT, inNorm,
                primarySteelMat, segStf, stiffenerMat, stfThkM
              )
            );
            if (showBoltsBase && p > 0 && inputs.connRaf1ToRaf2) {
              modelGroup.add(createBoltedConnectionPlate(sp1, slopeDir, inNorm, inputs.connRaf1ToRaf2, connPlateMat, boltMat, d1, 'splice', stiffenerMat, includeStiffeners));
            }
          }

          if (showBoltsBase && inputs.connRaf2ToCenter) {
            modelGroup.add(createBoltedConnectionPlate(innerTarget, slopeDir, inNorm, inputs.connRaf2ToCenter, connPlateMat, boltMat, useEndRaf ? fRafD2 : r2D2, 'splice', stiffenerMat, includeStiffeners));
          }
        };

        buildSlopeChain(leftTop, hasCenterRafter ? crLeftPt : ridgePt, 1);
        buildSlopeChain(rightTop, hasCenterRafter ? crRightPt : ridgePt, -1);

        if (hasCenterRafter) {
          const crL = crLeftPt.clone().add(new THREE.Vector3(0, topLiftY, 0));
          const crR = crRightPt.clone().add(new THREE.Vector3(0, topLiftY, 0));
          const crPeak = ridgePt.clone().add(new THREE.Vector3(0, topLiftY, 0));
          const crDirL = new THREE.Vector3().subVectors(crPeak, crL).normalize();
          const crNormL = new THREE.Vector3(crDirL.y, -crDirL.x, 0).normalize();
          const crDirR = new THREE.Vector3().subVectors(crPeak, crR).normalize();
          const crNormR = new THREE.Vector3(-crDirR.y, crDirR.x, 0).normalize();
          const crStf = includeStiffeners ? 1 : 0;
          modelGroup.add(createTaperedIGirder(crL, crPeak, useEndRaf ? fRafD2 : r2D2, crEndD, fRafFlW, fRafFlT, fRafWebT, crNormL, centerRafterMat, crStf, stiffenerMat, stfThkM));
          modelGroup.add(createTaperedIGirder(crR, crPeak, useEndRaf ? fRafD2 : r2D2, crEndD, fRafFlW, fRafFlT, fRafWebT, crNormR, centerRafterMat, crStf, stiffenerMat, stfThkM));
        }
      }

      // Flange Bracing (End Wall Side = 1 Side Only when endWallOneSideFlangeBrace is enabled!)
      const oneSideEnd = Boolean(inputs.endWallOneSideFlangeBrace ?? true);
      if (showSagFlange && hasPitchedRoof && !isCurve) {
        const fbStep = inputs.flangeBraceRafterInterval ?? 2;
        const purlinLines = Math.max(4, Math.ceil(totalW / Math.max(0.8, inputs.purlinSpacingM)));
        for (let p = 1; p < purlinLines; p += fbStep) {
          const px = xLeft + (p / purlinLines) * W;
          if (px <= xLeft + 0.4 || px >= xRight - 0.4) continue;
          const pyTop = roofYAtX(px) + roofTopLiftY + purlinSitOffsetY;
          const pyBot = roofYAtX(px) + roofTopLiftY - fRafD1 * 0.65;
          const drawNegZ = !isEndFrame || !oneSideEnd || i === bays;
          const drawPosZ = !isEndFrame || !oneSideEnd || i === 0;
          if (drawNegZ) {
            modelGroup.add(createMemberMesh(new THREE.Vector3(px, pyTop, z - 0.28), new THREE.Vector3(px, pyBot, z), 0.04, 0.04, flangeBraceMat));
          }
          if (drawPosZ) {
            modelGroup.add(createMemberMesh(new THREE.Vector3(px, pyTop, z + 0.28), new THREE.Vector3(px, pyBot, z), 0.04, 0.04, flangeBraceMat));
          }
        }
      }

      if (isLeanTo) {
        modelGroup.add(createMemberMesh(new THREE.Vector3(xOuterRight, 0, z), new THREE.Vector3(xOuterRight, ltEaveH, z), 0.28, 0.28, primarySteelMat));
        modelGroup.add(createMemberMesh(new THREE.Vector3(xRight, ltTopH, z), new THREE.Vector3(xOuterRight, ltEaveH, z), 0.34, 0.16, primarySteelMat));
        if (showBoltsBase) {
          modelGroup.add(createBasePlateAssembly(xOuterRight, z, -1, 0.28, inputs, footingMat, groutMat, basePlateMat, stiffenerMat, boltMat));
        }
      }

      if (isEotCrane) {
        const crH = Math.min(H - 1.0, Math.max(3.0, inputs.craneRailHeightM || 5.0));
        const brkGeom = new THREE.BoxGeometry(0.9, 0.45, 0.28);
        brkGeom.userData.disposable = true;
        const brkL = new THREE.Mesh(brkGeom, craneMat);
        brkL.position.set(xLeft + 0.55, crH - 0.25, z);
        modelGroup.add(brkL);
        const brkR = new THREE.Mesh(brkGeom, craneMat);
        brkR.position.set(xRight - 0.55, crH - 0.25, z);
        modelGroup.add(brkR);
      }

      if (showBoltsBase) {
        modelGroup.add(createBasePlateAssembly(xLeft, z, 1, colD1, inputs, footingMat, groutMat, basePlateMat, stiffenerMat, boltMat));
        modelGroup.add(createBasePlateAssembly(xRight, z, -1, colD1, inputs, footingMat, groutMat, basePlateMat, stiffenerMat, boltMat));
      }
    }

    if (isEotCrane) {
      const crH = Math.min(H - 1.0, Math.max(3.0, inputs.craneRailHeightM || 5.0));
      modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft + 0.8, crH + 0.22, -L / 2), new THREE.Vector3(xLeft + 0.8, crH + 0.22, L / 2), 0.28, 0.5, craneMat));
      modelGroup.add(createMemberMesh(new THREE.Vector3(xRight - 0.8, crH + 0.22, -L / 2), new THREE.Vector3(xRight - 0.8, crH + 0.22, L / 2), 0.28, 0.5, craneMat));
      modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft + 0.8, crH + 0.65, 0), new THREE.Vector3(xRight - 0.8, crH + 0.65, 0), 0.45, 0.55, craneMat));
    }

    // 1B. GABLE END WIND COLUMNS + TOP RAFTER CAP CONNECTIONS + FOOTINGS (Both Front & Rear Gables)
    if (res.windColumnSummary.enabled && res.windColumnSummary.perGableCount > 0) {
      const wcCount = res.windColumnSummary.perGableCount;
      const wcDepthM = Math.max(0.16, (res.windColumnSummary.depthMm || 250) / 1000);
      const wcWidthM = Math.max(0.11, (res.windColumnSummary.flangeWidthMm || 125) / 1000);
      for (const gz of [-L / 2, L / 2]) {
        for (let wIdx = 1; wIdx <= wcCount; wIdx++) {
          const wx = xLeft + (wIdx / (wcCount + 1)) * W;
          const wcTopY = roofYAtX(wx) + roofTopLiftY - Math.min(rafD1, rafD2) * 0.35;
          modelGroup.add(createMemberMesh(new THREE.Vector3(wx, 0, gz), new THREE.Vector3(wx, wcTopY, gz), wcWidthM, wcDepthM, centerRafterMat));
          if (showBoltsBase) {
            // Top cap & bolted clip plate connecting Wind Column firmly to End Frame Rafter
            const wcCap = new THREE.Mesh(new THREE.BoxGeometry(wcWidthM + 0.12, 0.024, wcDepthM + 0.12), connPlateMat);
            wcCap.geometry.userData.disposable = true;
            wcCap.position.set(wx, wcTopY, gz);
            modelGroup.add(wcCap);

            modelGroup.add(
              createBasePlateAssembly(wx, gz, 1, wcDepthM, inputs, footingMat, groutMat, basePlateMat, stiffenerMat, boltMat, {
                isWindCol: true,
                includeFooting: Boolean(inputs.includeFoundations && (inputs.includeWindColFootings ?? true)),
              })
            );
          }
        }
      }
    }

    // 2. PURLINS (ON TOP OF RAFTER), SEPARATE EAVE STRUTS & PIPE TIE BEAMS, CLEATS, LAPS, GIRTS & SAG RODS
    const purlinLines = hasPitchedRoof ? Math.max(4, Math.ceil(totalW / Math.max(0.8, inputs.purlinSpacingM))) : 0;
    const includeEaveStruts = Boolean(inputs.includeEaveStruts ?? true) && !isDeckingMode;
    const includeTieBeams = Boolean(inputs.includeTieBeams ?? true);
    if (showPurlins) {
      if (includeEaveStruts) {
        modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft - 0.06, H + roofTopLiftY + 0.06, -L / 2), new THREE.Vector3(xLeft - 0.06, H + roofTopLiftY + 0.06, L / 2), 0.10, 0.16, secondaryMat));
        modelGroup.add(createMemberMesh(new THREE.Vector3(xRight + 0.06, (isMono ? ridgeH : H) + roofTopLiftY + 0.06, -L / 2), new THREE.Vector3(xRight + 0.06, (isMono ? ridgeH : H) + roofTopLiftY + 0.06, L / 2), 0.10, 0.16, secondaryMat));
      }
      if (includeTieBeams) {
        const tieR = 0.065;
        const makePipeTie = (tx: number, ty: number) => {
          const pipeG = new THREE.CylinderGeometry(tieR, tieR, L, 10);
          pipeG.rotateX(Math.PI / 2);
          pipeG.userData.disposable = true;
          const m = new THREE.Mesh(pipeG, tieBeamMat);
          m.position.set(tx, ty, 0);
          return m;
        };
        modelGroup.add(makePipeTie(xLeft + 0.08, H - 0.12));
        modelGroup.add(makePipeTie(xRight - 0.08, (isMono ? ridgeH : H) - 0.12));
        const interTie = Math.max(0, Math.min(6, Math.round(inputs.intermediateTieBeamLines ?? 2)));
        for (let t = 1; t <= interTie; t++) {
          const tx = xLeft + (t / (interTie + 1)) * W;
          const ty = (hasPitchedRoof ? roofYAtX(tx) + roofTopLiftY : H) - Math.max(0.18, rafD2 * 0.45);
          modelGroup.add(makePipeTie(tx, ty));
        }
      }

      if (hasPitchedRoof && purlinLines > 1) {
        const includeLaps = Boolean(inputs.includePurlinLapping ?? true);
        const lapLenM = Math.max(0.3, (inputs.purlinLapLengthMm ?? 600) / 1000);

        const cleatTotal = (purlinLines - 1) * (bays + 1);
        const cleatInstGeom = new THREE.BoxGeometry(0.11, purlinDepthM * 0.72, 0.08);
        cleatInstGeom.userData.disposable = true;
        const cleatInst = new THREE.InstancedMesh(cleatInstGeom, cleatMat, Math.max(1, cleatTotal));
        const lapInstGeom = new THREE.BoxGeometry(0.085, purlinDepthM, lapLenM);
        lapInstGeom.userData.disposable = true;
        const lapTotal = includeLaps && bays > 1 ? (purlinLines - 1) * (bays - 1) : 0;
        const lapInst = lapTotal > 0 ? new THREE.InstancedMesh(lapInstGeom, lapMat, lapTotal) : null;

        const dummy = new THREE.Object3D();
        let cIdx = 0;
        let lIdx = 0;

        for (let p = 1; p < purlinLines; p++) {
          const px = xLeft + (p / purlinLines) * totalW;
          const py = roofYAtX(px) + roofTopLiftY + purlinSitOffsetY;
          modelGroup.add(createMemberMesh(new THREE.Vector3(px, py, -L / 2), new THREE.Vector3(px, py, L / 2), 0.065, purlinDepthM, secondaryMat));

          for (let f = 0; f <= bays; f++) {
            const fz = -L / 2 + f * bayLen;
            dummy.position.set(px, py - purlinDepthM * 0.28, fz);
            dummy.updateMatrix();
            cleatInst.setMatrixAt(cIdx++, dummy.matrix);

            if (lapInst && f > 0 && f < bays) {
              dummy.position.set(px, py, fz);
              dummy.updateMatrix();
              lapInst.setMatrixAt(lIdx++, dummy.matrix);
            }
          }
        }
        modelGroup.add(cleatInst);
        if (lapInst) modelGroup.add(lapInst);
      }

      // Side Wall Girts (visible independently of cladding toggle + works on Mono/Lean-to)
      const showWallGirts = Boolean(inputs.includeWallGirts ?? inputs.includeWallCladding) && !isDeckingMode;
      if (showWallGirts) {
        const sheetStartH = dadoH;
        const sheetSpanH = Math.max(0.5, H - sheetStartH);
        const rightTargetH = isLeanTo ? ltEaveH : isMono ? ridgeH : H;
        const rightSpanH = Math.max(0.5, rightTargetH - sheetStartH);
        for (let g = 1; g <= inputs.girtLinesPerWall; g++) {
          const frac = g / (inputs.girtLinesPerWall + 1);
          const gyL = sheetStartH + frac * sheetSpanH;
          const gyR = sheetStartH + frac * rightSpanH;
          modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft - 0.07, gyL, -L / 2), new THREE.Vector3(xLeft - 0.07, gyL, L / 2), 0.07, 0.14, girtMat));
          modelGroup.add(createMemberMesh(new THREE.Vector3(xOuterRight + 0.07, gyR, -L / 2), new THREE.Vector3(xOuterRight + 0.07, gyR, L / 2), 0.07, 0.14, girtMat));
        }
      }

      // Gable End Wall Girts (Front & Rear Gables)
      const showGableGirts = Boolean(inputs.includeGableGirts ?? inputs.includeWallCladding) && !isDeckingMode;
      if (showGableGirts) {
        const sheetStartH = inputs.dadoWallSides === 'all_walls' ? dadoH : 0;
        const sheetSpanH = Math.max(0.5, H - sheetStartH);
        for (let g = 1; g <= inputs.girtLinesPerWall; g++) {
          const gy = sheetStartH + (g / (inputs.girtLinesPerWall + 1)) * sheetSpanH;
          modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft, gy, L / 2 + 0.07), new THREE.Vector3(xRight, gy, L / 2 + 0.07), 0.14, 0.07, girtMat));
          modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft, gy, -L / 2 - 0.07), new THREE.Vector3(xRight, gy, -L / 2 - 0.07), 0.14, 0.07, girtMat));
        }
      }
    }

    // Sag Rods (Roof & Wall)
    if (showSagFlange && (inputs.includeSagRods ?? true) && hasPitchedRoof) {
      const sagRows = inputs.sagRodRowsPerBay ?? 2;
      const rodThick = Math.max(0.025, ((inputs.sagRodDiaMm ?? 12) / 1000) * 1.8);
      for (let b = 0; b < bays; b++) {
        for (let r = 1; r <= sagRows; r++) {
          const sz = -L / 2 + (b + r / (sagRows + 1)) * bayLen;
          const sagSegs = isCurve || isMultiGable ? 12 : 2;
          for (let s = 0; s < sagSegs; s++) {
            const sx1 = xLeft + (s / sagSegs) * totalW;
            const sx2 = xLeft + ((s + 1) / sagSegs) * totalW;
            modelGroup.add(
              createMemberMesh(
                new THREE.Vector3(sx1, roofYAtX(sx1) + roofTopLiftY + purlinSitOffsetY, sz),
                new THREE.Vector3(sx2, roofYAtX(sx2) + roofTopLiftY + purlinSitOffsetY, sz),
                rodThick,
                rodThick,
                sagRodMat
              )
            );
          }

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

    // 3. USER-CONFIGURED X-BRACING (With Multi-Tier Wall Height X-Bracing + Intermediate Struts)
    if (showBracing) {
      const segs = Math.max(2, Math.round(W / 6));
      const wallTiers = Math.max(1, res.wallBracingTierCount || 1);
      for (const br of res.resolvedBracings) {
        const bi = Math.min(bays, Math.max(1, br.bayIndex)) - 1;
        const z1 = -L / 2 + bi * bayLen;
        const z2 = -L / 2 + (bi + 1) * bayLen;
        const hasRoof = br.location === 'roof_and_walls' || br.location === 'roof_only';
        const hasLeft = br.location === 'roof_and_walls' || br.location === 'both_walls' || br.location === 'left_wall';
        const hasRight = br.location === 'roof_and_walls' || br.location === 'both_walls' || br.location === 'right_wall';

        if (hasLeft) {
          for (let tr = 0; tr < wallTiers; tr++) {
            const y0 = (tr / wallTiers) * H;
            const y1 = ((tr + 1) / wallTiers) * H;
            modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft, y0, z1), new THREE.Vector3(xLeft, y1, z2), 0.06, 0.06, braceMat));
            modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft, y1, z1), new THREE.Vector3(xLeft, y0, z2), 0.06, 0.06, braceMat));
            if (tr > 0) {
              modelGroup.add(createMemberMesh(new THREE.Vector3(xLeft, y0, z1), new THREE.Vector3(xLeft, y0, z2), 0.08, 0.08, tieBeamMat));
            }
            if (showBoltsBase) {
              for (const gp of [
                new THREE.Vector3(xLeft, y0 + 0.14, z1),
                new THREE.Vector3(xLeft, y1 - 0.14, z1),
                new THREE.Vector3(xLeft, y0 + 0.14, z2),
                new THREE.Vector3(xLeft, y1 - 0.14, z2),
              ]) {
                modelGroup.add(createBracingGussetPlate(gp, connPlateMat, boltMat, 'x'));
              }
            }
          }
        }
        if (hasRight) {
          const rX = isLeanTo ? xOuterRight : xRight;
          const rH = isLeanTo ? ltEaveH : isMono ? ridgeH : H;
          for (let tr = 0; tr < wallTiers; tr++) {
            const y0 = (tr / wallTiers) * rH;
            const y1 = ((tr + 1) / wallTiers) * rH;
            modelGroup.add(createMemberMesh(new THREE.Vector3(rX, y0, z1), new THREE.Vector3(rX, y1, z2), 0.06, 0.06, braceMat));
            modelGroup.add(createMemberMesh(new THREE.Vector3(rX, y1, z1), new THREE.Vector3(rX, y0, z2), 0.06, 0.06, braceMat));
            if (tr > 0) {
              modelGroup.add(createMemberMesh(new THREE.Vector3(rX, y0, z1), new THREE.Vector3(rX, y0, z2), 0.08, 0.08, tieBeamMat));
            }
            if (showBoltsBase) {
              for (const gp of [
                new THREE.Vector3(rX, y0 + 0.14, z1),
                new THREE.Vector3(rX, y1 - 0.14, z1),
                new THREE.Vector3(rX, y0 + 0.14, z2),
                new THREE.Vector3(rX, y1 - 0.14, z2),
              ]) {
                modelGroup.add(createBracingGussetPlate(gp, connPlateMat, boltMat, 'x'));
              }
            }
          }
        }
        if (hasRoof) {
          for (let s = 0; s < segs; s++) {
            const bx1 = xLeft + (s / segs) * W;
            const bx2 = xLeft + ((s + 1) / segs) * W;
            modelGroup.add(createMemberMesh(new THREE.Vector3(bx1, roofYAtX(bx1) + roofTopLiftY, z1), new THREE.Vector3(bx2, roofYAtX(bx2) + roofTopLiftY, z2), 0.05, 0.05, braceMat));
            modelGroup.add(createMemberMesh(new THREE.Vector3(bx1, roofYAtX(bx1) + roofTopLiftY, z2), new THREE.Vector3(bx2, roofYAtX(bx2) + roofTopLiftY, z1), 0.05, 0.05, braceMat));
          }
        }
      }
    }

    // 4. COMPOSITE DECKING SHEET & MULTI-STOREY FLOORS (Corrugated Deck + Concrete Slab + Primary Beams + Secondary Joists + Support Columns)
    const isMez = ft === 'mezzanine' || ft === 'multilevel_mezzanine';
    const hasDeck = inputs.includeDecking || isMultiStorey || isDeckingMode || isMez;
    if (showDecking && hasDeck) {
      const levels = isMultiStorey
        ? Math.max(1, inputs.floorCount - 1)
        : ft === 'multilevel_mezzanine'
        ? Math.max(2, Math.min(5, Math.round(inputs.mezzanineLevels || 3)))
        : isDeckingMode
        ? Math.max(1, Math.min(5, Math.round(inputs.mezzanineLevels || 1)))
        : 1;
      const dW = isMultiStorey ? W : Math.min(W, Math.max(3, inputs.deckingWidth));
      const dL = isMultiStorey ? L : Math.min(L, Math.max(3, inputs.deckingLength));
      const dXCenter = xLeft + dW / 2;
      const dZCenter = -L / 2 + dL / 2;
      const spacingH = isDeckingMode && levels === 1
        ? Math.min(H - 1.0, Math.max(2.4, inputs.deckingElevationM ?? 3.6))
        : Math.min((H - 1.2) / (levels + 0.4), 3.3);

      const joistSpacing = Math.max(1.2, inputs.deckingJoistSpacingM ?? 2.2);
      const joistCount = Math.max(2, Math.floor(dW / joistSpacing) + 1);
      const dBays = Math.max(1, Math.round(dL / bayLen));
      const slabThkM = Math.max(0.08, (inputs.slabThicknessMm || 125) / 1000);

      // Supporting mezzanine / interior deck columns when not full width or when decking mode
      const topLevelY = isMultiStorey ? levels * inputs.eaveHeight : levels * spacingH;
      if (!isMultiStorey && (dW < W - 0.5 || dL < L - 0.5 || res.interiorColumnLines === 0)) {
        const mezColsX = Math.max(2, Math.min(5, Math.round(dW / 7) + 1));
        for (let b = 0; b <= dBays; b++) {
          const cz = -L / 2 + b * bayLen;
          for (let mc = 0; mc < mezColsX; mc++) {
            const cx = xLeft + (mc / (mezColsX - 1)) * dW;
            if (Math.abs(cx - xLeft) < 0.2 && Math.abs(cz) <= L / 2) continue;
            modelGroup.add(createMemberMesh(new THREE.Vector3(cx, 0, cz), new THREE.Vector3(cx, topLevelY - 0.15, cz), 0.24, 0.24, primarySteelMat));
          }
        }
      }

      for (let lvl = 1; lvl <= levels; lvl++) {
        const fy = isMultiStorey ? lvl * inputs.eaveHeight : lvl * spacingH;

        // Corrugated Metal Decking Sheet (Visible Metallic Ribbed Sheet Layer)
        const deckSheetGeom = new THREE.BoxGeometry(dW, 0.055, dL);
        deckSheetGeom.userData.disposable = true;
        const deckSheetMesh = new THREE.Mesh(deckSheetGeom, deckSheetMat);
        deckSheetMesh.position.set(dXCenter, fy - 0.03, dZCenter);
        modelGroup.add(deckSheetMesh);

        // Concrete RCC Topping Slab above Decking Sheet
        const slabGeom = new THREE.BoxGeometry(dW, slabThkM, dL);
        slabGeom.userData.disposable = true;
        const slabMesh = new THREE.Mesh(slabGeom, slabConcreteMat);
        slabMesh.position.set(dXCenter, fy + slabThkM / 2, dZCenter);
        modelGroup.add(slabMesh);

        // Primary Floor Girders across Width (X)
        for (let b = 0; b <= dBays; b++) {
          const bz = -L / 2 + b * bayLen;
          modelGroup.add(
            createMemberMesh(
              new THREE.Vector3(xLeft, fy - 0.22, bz),
              new THREE.Vector3(xLeft + dW, fy - 0.22, bz),
              0.18,
              0.32,
              primarySteelMat
            )
          );
        }

        // Secondary Floor Joists along Length (Z) supporting the Decking Sheet
        for (let j = 0; j < joistCount; j++) {
          const jx = xLeft + (j / Math.max(1, joistCount - 1)) * dW;
          modelGroup.add(
            createMemberMesh(
              new THREE.Vector3(jx, fy - 0.13, -L / 2),
              new THREE.Vector3(jx, fy - 0.13, -L / 2 + dL),
              0.12,
              0.18,
              secondaryMat
            )
          );
        }
      }

      // 4B. STEEL STAIRCASES & STEPS (Zig-zag Switchback Flights between Floors, matching Photo 2!)
      if (res.staircaseSummary.enabled) {
        const floorHeightAtLvl = (lvl: number) => (isMultiStorey ? lvl * inputs.eaveHeight : lvl * spacingH);
        for (const st of inputs.staircases ?? []) {
          const bayIdx = Math.min(bays, Math.max(1, st.bayIndex)) - 1;
          const bz = -L / 2 + (bayIdx + 0.5) * bayLen;
          const sx =
            st.position === 'left_bay' || st.position === 'front_left'
              ? xLeft + 2.2
              : st.position === 'right_bay' || st.position === 'rear_right'
              ? xLeft + dW - 3.6
              : dXCenter - st.stairWidthM * 0.55;
          const sz =
            st.position === 'front_left'
              ? -L / 2 + bayLen * 0.5
              : st.position === 'rear_right'
              ? L / 2 - bayLen * 0.5
              : bz;
          modelGroup.add(
            createStaircaseMesh(
              st,
              levels,
              floorHeightAtLvl,
              new THREE.Vector3(sx, 0, sz),
              primarySteelMat,
              basePlateMat,
              secondaryMat
            )
          );
        }
      }
    }

    // 5. LOWER MASONRY DADO WALL
    if (inputs.includeDadoWall && dadoH > 0) {
      const wallThk = Math.max(0.18, inputs.dadoWallThkMm / 1000);
      const sideDadoGeom = new THREE.BoxGeometry(wallThk, dadoH, L);
      sideDadoGeom.userData.disposable = true;
      const sideCopingGeom = new THREE.BoxGeometry(wallThk + 0.06, 0.08, L + 0.1);
      sideCopingGeom.userData.disposable = true;

      const leftWall = new THREE.Mesh(sideDadoGeom, dadoMat);
      leftWall.position.set(xLeft - 0.04, dadoH / 2, 0);
      modelGroup.add(leftWall);
      const leftCoping = new THREE.Mesh(sideCopingGeom, copingMat);
      leftCoping.position.set(xLeft - 0.04, dadoH + 0.04, 0);
      modelGroup.add(leftCoping);

      const rightWall = new THREE.Mesh(sideDadoGeom, dadoMat);
      rightWall.position.set(xOuterRight + 0.04, dadoH / 2, 0);
      modelGroup.add(rightWall);
      const rightCoping = new THREE.Mesh(sideCopingGeom, copingMat);
      rightCoping.position.set(xOuterRight + 0.04, dadoH + 0.04, 0);
      modelGroup.add(rightCoping);

      if (inputs.dadoWallSides === 'all_walls') {
        const endDadoGeom = new THREE.BoxGeometry(totalW, dadoH, wallThk);
        endDadoGeom.userData.disposable = true;
        const frontDado = new THREE.Mesh(endDadoGeom, dadoMat);
        frontDado.position.set(0, dadoH / 2, L / 2 + 0.04);
        modelGroup.add(frontDado);
        const rearDado = new THREE.Mesh(endDadoGeom, dadoMat);
        rearDado.position.set(0, dadoH / 2, -L / 2 - 0.04);
        modelGroup.add(rearDado);
      }
    }

    // 6. ROOF SHEETS, MONITOR, SKYLIGHTS, TURBO FANS & GUTTERS
    if (hasPitchedRoof && inputs.includeRoofCladding && sheetMode !== 'frame') {
      const makeRoofPanel = (panelW: number) => {
        const g = new THREE.PlaneGeometry(panelW, L);
        g.rotateX(-Math.PI / 2);
        g.userData.disposable = true;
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
        const roofSheetLiftY = roofTopLiftY + rafFlT * 0.5 + purlinDepthM + 0.04;
        const leftRoof = makeRoofPanel(slopeLen);
        leftRoof.position.set(mainCenterX - W / 4, (H + ridgeH) / 2 + roofSheetLiftY, 0);
        leftRoof.rotation.z = slopeAngle;
        modelGroup.add(leftRoof);

        const rightRoof = makeRoofPanel(slopeLen);
        rightRoof.position.set(mainCenterX + W / 4, (H + ridgeH) / 2 + roofSheetLiftY, 0);
        rightRoof.rotation.z = -slopeAngle;
        modelGroup.add(rightRoof);

        const rcGeom = new THREE.BoxGeometry(0.45, 0.08, L + 0.1);
        rcGeom.userData.disposable = true;
        const ridgeCap = new THREE.Mesh(rcGeom, shutterFrameMat);
        ridgeCap.position.set(mainCenterX, ridgeH + roofSheetLiftY + 0.03, 0);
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

      if (inputs.includeRoofCladding && (inputs.includeSkylights ?? true) && inputs.skylightCount > 0 && !isCurve && !isMultiGable) {
        const skyMat = new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          emissive: 0x0284c7,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
        });
        const skyW = Math.max(0.6, inputs.skylightWidthM ?? 1.1);
        const skyL = Math.max(1.0, inputs.skylightLengthM ?? 2.4);
        const skyGeom = new THREE.PlaneGeometry(skyL, skyW);
        skyGeom.rotateX(-Math.PI / 2);
        skyGeom.userData.disposable = true;
        const skyCount = Math.min(36, inputs.skylightCount);
        const align = inputs.skylightAlignment ?? 'staggered';
        const skySide = inputs.skylightSide ?? 'both_slopes';
        for (let s = 0; s < skyCount; s++) {
          const zPos =
            align === 'continuous_strip'
              ? -L / 2 + ((s + 0.5) / skyCount) * (L * 0.9)
              : -L / 2 + ((s + 0.5) / skyCount) * L;
          const lateralDist =
            align === 'eave_line'
              ? W * 0.36
              : align === 'ridge_line'
              ? W * 0.14
              : W * 0.25;
          const sideSign =
            skySide === 'left_slope'
              ? -1
              : skySide === 'right_slope'
              ? 1
              : align === 'staggered'
              ? (s % 2 === 0 ? -1 : 1)
              : (s % 2 === 0 ? -1 : 1);
          const xSide = mainCenterX + sideSign * lateralDist;
          const sy = roofYAtX(xSide) + roofTopLiftY + rafFlT * 0.5 + purlinDepthM + 0.06;
          const sky = new THREE.Mesh(skyGeom, skyMat);
          sky.position.set(xSide, sy, zPos);
          sky.rotation.z = isMono
            ? Math.atan((ridgeH - H) / W)
            : (xSide < mainCenterX ? 1 : -1) * Math.atan((ridgeH - H) / (W / 2));
          modelGroup.add(sky);
        }
      }
    }

    // Turbo Fans (Using Exact Resolved Positions)
    if (hasPitchedRoof && res.resolvedTurboVents.length > 0) {
      const ventMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.18 });
      const curbMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 });
      const diaInch = inputs.turboVentDiaInch ?? 24;

      for (const tv of res.resolvedTurboVents.slice(0, 32)) {
        const bi = Math.min(bays, Math.max(1, tv.bayIndex)) - 1;
        const bayFrac = Math.min(0.9, Math.max(0.1, (tv.bayOffsetPct ?? 50) / 100));
        const zPos = -L / 2 + (bi + bayFrac) * bayLen;
        const slopeFrac = Math.min(0.92, Math.max(0.15, (tv.slopeOffsetPct ?? 55) / 100));
        let vx = mainCenterX;
        if (tv.placement === 'left_slope') vx = mainCenterX - (W / 2) * (1 - slopeFrac * 0.85);
        else if (tv.placement === 'right_slope') vx = mainCenterX + (W / 2) * (1 - slopeFrac * 0.85);

        const vy = roofYAtX(vx) + roofTopLiftY + rafFlT * 0.5 + purlinDepthM + 0.06;
        const tvMesh = createTurboVentMesh(diaInch, ventMat, curbMat);
        tvMesh.position.set(vx, vy, zPos);
        modelGroup.add(tvMesh);
      }
    }

    // Roof Monitor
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
        const mrGeom = new THREE.BoxGeometry(mSlopeLen, 0.06, mL + 0.3);
        mrGeom.userData.disposable = true;
        const mRoofL = new THREE.Mesh(mrGeom, roofCladMat);
        mRoofL.position.set(mainCenterX - mW / 4, (mEaveY + mPeakY) / 2 + 0.05, 0);
        mRoofL.rotation.z = mSlope;
        modelGroup.add(mRoofL);

        const mRoofR = new THREE.Mesh(mrGeom, roofCladMat);
        mRoofR.position.set(mainCenterX + mW / 4, (mEaveY + mPeakY) / 2 + 0.05, 0);
        mRoofR.rotation.z = -mSlope;
        modelGroup.add(mRoofR);
      }
    }

    // Gutters & Down-take Pipes
    const addGutterAndPipes = (xSide: number, yEave: number, outwardSign: number) => {
      const gW = Math.max(0.2, inputs.gutterWidthMm / 1000);
      const gD = Math.max(0.14, inputs.gutterDepthMm / 1000);
      const gx = xSide + outwardSign * (gW / 2 + 0.05);

      const gbGeom = new THREE.BoxGeometry(gW, 0.03, L + 0.1);
      gbGeom.userData.disposable = true;
      const gBottom = new THREE.Mesh(gbGeom, gutterMat);
      gBottom.position.set(gx, yEave - gD / 2 + 0.06, 0);
      modelGroup.add(gBottom);

      const goGeom = new THREE.BoxGeometry(0.03, gD, L + 0.1);
      goGeom.userData.disposable = true;
      const gOuter = new THREE.Mesh(goGeom, gutterMat);
      gOuter.position.set(gx + outwardSign * (gW / 2), yEave + 0.06, 0);
      modelGroup.add(gOuter);

      const spacing = Math.max(6, inputs.downPipeSpacingM || 14);
      const pipesCount = Math.ceil(L / spacing) + 1;
      const pGeom = new THREE.CylinderGeometry(0.055, 0.055, yEave, 8);
      pGeom.userData.disposable = true;
      for (let p = 0; p < pipesCount; p++) {
        const pz = -L / 2 + (p / Math.max(1, pipesCount - 1)) * (L - 0.6) + 0.3;
        const pipe = new THREE.Mesh(pGeom, pipeMat);
        pipe.position.set(gx + outwardSign * 0.03, yEave / 2, pz);
        modelGroup.add(pipe);
      }
    };

    if (hasPitchedRoof && inputs.includeRoofCladding) {
      if (inputs.gutterLeft) addGutterAndPipes(xLeft, H, -1);
      if (inputs.gutterRight) addGutterAndPipes(xOuterRight, isLeanTo ? ltEaveH : isMono ? ridgeH : H, 1);
    }

    // 7. WALL CLADDING SHEETS (Rendered translucent in Cutaway so Multi-Storey & Decking floors shine through!)
    if (inputs.includeWallCladding && (sheetMode === 'complete' || sheetMode === 'cutaway')) {
      const sheetBaseH = dadoH;
      const sheetHLeft = Math.max(0.2, H - sheetBaseH);
      const rightTargetH = isLeanTo ? ltEaveH : isMono ? ridgeH : H;
      const sheetHRight = Math.max(0.2, rightTargetH - sheetBaseH);

      const sideLGeom = new THREE.PlaneGeometry(L, sheetHLeft);
      sideLGeom.userData.disposable = true;
      const sideL = new THREE.Mesh(sideLGeom, wallCladMat);
      sideL.position.set(xLeft - 0.11, sheetBaseH + sheetHLeft / 2, 0);
      sideL.rotation.y = Math.PI / 2;
      modelGroup.add(sideL);

      const sideRGeom = new THREE.PlaneGeometry(L, sheetHRight);
      sideRGeom.userData.disposable = true;
      const sideR = new THREE.Mesh(sideRGeom, wallCladMat);
      sideR.position.set(xOuterRight + 0.11, sheetBaseH + sheetHRight / 2, 0);
      sideR.rotation.y = Math.PI / 2;
      modelGroup.add(sideR);

      const gableBaseH = inputs.includeDadoWall && inputs.dadoWallSides === 'all_walls' ? dadoH : 0;
      const gableShape = new THREE.Shape();
      gableShape.moveTo(xLeft, gableBaseH);
      gableShape.lineTo(xOuterRight, gableBaseH);
      const steps = 14;
      for (let s = steps; s >= 0; s--) {
        const gx = xLeft + (s / steps) * totalW;
        gableShape.lineTo(gx, roofYAtX(gx));
      }
      gableShape.closePath();

      const gableGeom = new THREE.ShapeGeometry(gableShape);
      gableGeom.userData.disposable = true;
      const frontWall = new THREE.Mesh(gableGeom, gableCladMat);
      frontWall.position.set(0, 0, L / 2 + 0.08);
      modelGroup.add(frontWall);

      const rearWall = new THREE.Mesh(gableGeom, gableCladMat);
      rearWall.position.set(0, 0, -L / 2 - 0.08);
      modelGroup.add(rearWall);
    }

    // 8. SHUTTERS, DOORS, WINDOWS & CANOPIES
    for (const sh of inputs.shutters) {
      modelGroup.add(
        createOpeningMesh(sh, inputs, res, bayLen, shutterFrameMat, shutterSlatMat, canopyMat, glassMat, mainCenterX)
      );
    }
  }, [inputs, res, sheetMode, showPurlins, showBracing, showDecking, showBoltsBase, showSagFlange, activeColorMode, analysis]);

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
    <div className="flex flex-col h-full min-h-[360px] bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 px-2.5 sm:px-4 py-2 bg-slate-900/95 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 no-scrollbar">
          <div className="inline-flex rounded-lg bg-slate-950 p-0.5 border border-slate-800 shrink-0">
            {[
              { id: 'frame' as const, label: 'Steel', activeCls: 'bg-sky-600 text-white' },
              { id: 'roof_only' as const, label: '+ Roof', activeCls: 'bg-amber-600 text-white' },
              { id: 'cutaway' as const, label: 'Cutaway', activeCls: 'bg-purple-600 text-white' },
              { id: 'complete' as const, label: 'Complete', activeCls: 'bg-emerald-600 text-white' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setSheetMode(m.id)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition whitespace-nowrap ${
                  sheetMode === m.id ? m.activeCls : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.id === 'roof_only' && <Layers className="w-3 h-3 inline mr-0.5" />}
                {m.id === 'complete' && <Sparkles className="w-3 h-3 inline mr-0.5" />}
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {(['iso', 'top', 'front', 'side'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setCameraPreset(p)}
                className="px-2 py-1 text-[11px] rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 whitespace-nowrap"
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

        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
          <div className="inline-flex rounded-lg bg-slate-950 p-0.5 border border-slate-800 shrink-0 mr-1">
            <button
              onClick={() => setActiveColorMode('material')}
              className={`px-2 py-1 text-[10.5px] font-semibold rounded transition ${
                activeColorMode === 'material' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Material
            </button>
            <button
              onClick={() => setActiveColorMode('stress')}
              className={`px-2 py-1 text-[10.5px] font-semibold rounded transition ${
                activeColorMode === 'stress'
                  ? analysis?.overallStatus === 'FAIL'
                    ? 'bg-rose-600 text-white'
                    : 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Color frame members by IS 800 PASS / FAIL Utilization Ratio"
            >
              PASS/FAIL
            </button>
          </div>
          {[
            { label: 'Joints', active: showBoltsBase, toggle: () => setShowBoltsBase((v) => !v), color: 'text-amber-300' },
            { label: 'Sag/FB', active: showSagFlange, toggle: () => setShowSagFlange((v) => !v), color: 'text-purple-300' },
            { label: 'Purlin', active: showPurlins, toggle: () => setShowPurlins((v) => !v), color: 'text-slate-200' },
            { label: 'Bracing', active: showBracing, toggle: () => setShowBracing((v) => !v), color: 'text-rose-300' },
            { label: 'Deck', active: showDecking, toggle: () => setShowDecking((v) => !v), color: 'text-yellow-300' },
          ].map((item) => (
            <button
              key={item.label}
              onClick={item.toggle}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[10.5px] rounded border transition whitespace-nowrap shrink-0 ${
                item.active ? 'bg-slate-800 border-sky-500/50 text-slate-100' : 'bg-slate-900 border-slate-800 text-slate-500'
              }`}
            >
              {item.active ? <Eye className={`w-3 h-3 ${item.color}`} /> : <EyeOff className="w-3 h-3" />}
              {item.label}
            </button>
          ))}

          <button
            onClick={handleSaveSnapshot}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded bg-sky-600 hover:bg-sky-500 text-white transition shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">3D PNG</span>
          </button>
        </div>
      </div>

      <div className="relative flex-1 min-h-[300px] sm:min-h-[440px]">
        <div ref={mountRef} className="w-full h-full touch-none" />
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 bg-slate-950/85 backdrop-blur px-2.5 py-1 rounded-lg border border-slate-800 text-[10px] sm:text-[11px] text-slate-300 max-w-[92%] truncate">
          {activeColorMode === 'stress' && analysis ? (
            <span className="inline-flex items-center gap-2.5">
              <span className="font-bold text-slate-100">IS 800 Ratio:</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> PASS &le;0.85</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> 0.85-1.0</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> FAIL &gt;1.0</span>
              <span className="font-mono text-sky-300">Max: {analysis.maxRatio.toFixed(3)} ({analysis.overallStatus})</span>
            </span>
          ) : inputs.buildingType === 'multistorey'
            ? `Multi-Storey G+${Math.max(1, inputs.floorCount - 1)} · ${res.deckingAreaSqm} m² Composite Deck`
            : inputs.buildingType === 'decking'
            ? `Composite Decking ${inputs.deckingWidth}×${inputs.deckingLength}m (${inputs.deckingThicknessMm}mm GI + ${inputs.slabThicknessMm}mm RCC)`
            : `Drag: Rotate · Pinch/Scroll: Zoom · Chain: ${res.rafterChain.sequenceLabel}`}
        </div>
        <div className="pointer-events-none absolute top-2.5 right-2.5 bg-slate-950/85 backdrop-blur px-2.5 py-1 rounded-lg border border-slate-800 text-[10px] sm:text-[11px] font-mono text-sky-300">
          {res.effectiveTotalWidthM}×{inputs.length}×{res.totalBuildingHeightM}m
          {res.roofMonitor.enabled ? ` · Mon ${res.roofMonitor.widthM}×${res.roofMonitor.heightM}m` : ''}
          {inputs.includeDadoWall ? ` · ${inputs.dadoWallHeightM}m Brick` : ''}
          {inputs.turboVentCount > 0 ? ` · ${inputs.turboVentCount} Fans` : ''}
        </div>
      </div>
    </div>
  );
});

Structural3DView.displayName = 'Structural3DView';
