import * as THREE from 'three';
import type { ConnectionPlateSpec, EstimationResult, KneeJointType, ProjectInputs, ShutterItem, StaircaseConfig } from '../../types/peb';

// Shared unit geometries to avoid thousands of duplicate GPU buffer allocations
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYL_6 = new THREE.CylinderGeometry(1, 1, 1, 6);
const UNIT_CYL_8 = new THREE.CylinderGeometry(1, 1, 1, 8);
const UNIT_CYL_14 = new THREE.CylinderGeometry(1, 1, 1, 14);
const UNIT_SPHERE_10 = new THREE.SphereGeometry(1, 10, 8);
const UNIT_UP = new THREE.Vector3(0, 1, 0);

export function createMemberMesh(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  thicknessX: number,
  thicknessZ: number,
  material: THREE.Material
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = Math.max(0.01, dir.length());
  const mesh = new THREE.Mesh(UNIT_BOX, material);
  mesh.scale.set(thicknessX, len, thicknessZ);
  mesh.position.addVectors(p1, p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UNIT_UP, dir.normalize());
  return mesh;
}

export function createTaperedIGirder(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  depthStartM: number,
  depthEndM: number,
  flangeWidthM: number,
  flangeThkM: number,
  webThkM: number,
  inwardNormal: THREE.Vector3,
  steelMat: THREE.Material,
  stiffenerCount = 0,
  stiffenerMat?: THREE.Material,
  stiffenerThkM = 0.012
): THREE.Group {
  const grp = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = Math.max(0.05, dir.length());
  const uDir = dir.clone().normalize();
  const n = inwardNormal.clone().normalize();
  const side = new THREE.Vector3().crossVectors(uDir, n).normalize();
  const basis = new THREE.Matrix4().makeBasis(n, uDir, side);

  // Tapered web using lightweight 2-triangle BufferGeometry (much faster than ExtrudeGeometry)
  const hw = webThkM / 2;
  const positions = new Float32Array([
    // Front face (+hw)
    0, 0, hw, depthStartM, 0, hw, depthEndM, len, hw,
    0, 0, hw, depthEndM, len, hw, 0, len, hw,
    // Back face (-hw)
    0, 0, -hw, depthEndM, len, -hw, depthStartM, 0, -hw,
    0, 0, -hw, 0, len, -hw, depthEndM, len, -hw,
  ]);
  const webGeom = new THREE.BufferGeometry();
  webGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  webGeom.computeVertexNormals();
  const webMesh = new THREE.Mesh(webGeom, steelMat);
  webMesh.applyMatrix4(basis);
  webMesh.position.copy(p1);
  grp.add(webMesh);

  grp.add(createMemberMesh(p1, p2, flangeThkM, flangeWidthM, steelMat));
  const ip1 = p1.clone().addScaledVector(n, depthStartM);
  const ip2 = p2.clone().addScaledVector(n, depthEndM);
  grp.add(createMemberMesh(ip1, ip2, flangeThkM, flangeWidthM, steelMat));

  // Web Stiffener Plates on both sides of web
  if (stiffenerCount > 0 && stiffenerMat) {
    const stfW = Math.max(0.04, flangeWidthM - 0.01);
    for (let s = 1; s <= stiffenerCount; s++) {
      const t = s / (stiffenerCount + 1);
      const depthAtT = depthStartM + (depthEndM - depthStartM) * t;
      const outerPt = p1.clone().lerp(p2, t);
      const innerPt = outerPt.clone().addScaledVector(n, depthAtT);
      grp.add(createMemberMesh(outerPt, innerPt, Math.max(0.018, stiffenerThkM), stfW, stiffenerMat));
    }
  }

  return grp;
}

export function createBoltedConnectionPlate(
  pos: THREE.Vector3,
  axisDir: THREE.Vector3,
  inwardNormal: THREE.Vector3,
  spec: ConnectionPlateSpec,
  plateMat: THREE.Material,
  boltMat: THREE.Material,
  depthM?: number,
  mountMode: KneeJointType | 'splice' = 'splice'
): THREE.Group {
  const grp = new THREE.Group();
  const uAxis = axisDir.clone().normalize();
  const n = inwardNormal.clone().normalize();
  const side = new THREE.Vector3().crossVectors(uAxis, n).normalize();

  const pW = Math.max(0.20, spec.plateWidthMm / 1000);
  const pH = Math.max(depthM ? depthM + 0.14 : 0.36, spec.plateHeightMm / 1000);
  const pT = Math.max(0.042, (spec.plateThkMm * 2) / 1000);

  if (mountMode === 'top_mount') {
    // Horizontal cap plate sitting on top of column + bolts along flange
    const capMesh = new THREE.Mesh(UNIT_BOX, plateMat);
    capMesh.scale.set(pH, pT, pW);
    capMesh.position.copy(pos).add(new THREE.Vector3(0, pT * 0.5, 0));
    grp.add(capMesh);

    const cols = Math.max(2, Math.min(6, Math.ceil(spec.boltCount / 2)));
    const boltR = Math.max(0.015, (spec.boltDiaMm / 1000) * 0.9);
    for (let r = 0; r < cols; r++) {
      const frac = cols === 1 ? 0.5 : r / (cols - 1);
      const lx = (frac - 0.5) * (pH * 0.78);
      for (const lz of [-pW * 0.32, pW * 0.32]) {
        const bMesh = new THREE.Mesh(UNIT_CYL_6, boltMat);
        bMesh.scale.set(boltR, pT + 0.06, boltR);
        bMesh.position.set(pos.x + lx, pos.y + pT * 0.5, pos.z + lz);
        grp.add(bMesh);
      }
    }
    return grp;
  }

  const basis = new THREE.Matrix4().makeBasis(n, uAxis, side);
  const quat = new THREE.Quaternion().setFromRotationMatrix(basis);

  const plateMesh = new THREE.Mesh(UNIT_BOX, plateMat);
  plateMesh.scale.set(pH, pT, pW);
  plateMesh.quaternion.copy(quat);
  const centerPos = pos.clone().addScaledVector(n, (depthM ?? pH * 0.85) * 0.5);
  plateMesh.position.copy(centerPos);
  grp.add(plateMesh);

  const rows = Math.max(2, Math.min(10, Math.ceil(spec.boltCount / 2)));
  const boltR = Math.max(0.015, (spec.boltDiaMm / 1000) * 0.9);
  const boltLen = pT + 0.055;
  const zOff = pW * 0.32;

  for (let r = 0; r < rows; r++) {
    const frac = rows === 1 ? 0.5 : r / (rows - 1);
    const localY = (frac - 0.5) * (pH * 0.84);
    for (const sz of [-zOff, zOff]) {
      const bMesh = new THREE.Mesh(UNIT_CYL_6, boltMat);
      bMesh.scale.set(boltR, boltLen, boltR);
      bMesh.quaternion.copy(quat);
      const worldOffset = n.clone().multiplyScalar(localY).addScaledVector(side, sz);
      bMesh.position.copy(centerPos).add(worldOffset);
      grp.add(bMesh);
    }
  }

  return grp;
}

export function createBasePlateAssembly(
  bx: number,
  z: number,
  inwardSign: number,
  colD1: number,
  inputs: ProjectInputs,
  footingMat: THREE.Material,
  groutMat: THREE.Material,
  basePlateMat: THREE.Material,
  stiffenerMat: THREE.Material,
  boltMat: THREE.Material,
  options?: { isWindCol?: boolean; includeFooting?: boolean }
): THREE.Group {
  const grp = new THREE.Group();
  const isWc = Boolean(options?.isWindCol);
  const drawFooting = options?.includeFooting ?? inputs.includeFoundations;
  const bpW = isWc
    ? Math.max(0.24, (inputs.windColBasePlateWidthMm ?? 260) / 1000)
    : Math.max(0.32, (inputs.basePlateWidthMm ?? inputs.colFlangeWidthMm + 140) / 1000);
  const bpL = isWc
    ? Math.max(0.34, (inputs.windColBasePlateLengthMm ?? 380) / 1000)
    : Math.max(0.48, (inputs.basePlateLengthMm ?? inputs.colWebDepthStartMm + 180) / 1000);
  const bpT = isWc
    ? Math.max(0.026, (inputs.windColBasePlateThkMm ?? 16) / 1000)
    : Math.max(0.032, (inputs.basePlateThkMm || 16) / 1000);
  const centerX = isWc ? bx : bx + inwardSign * (colD1 * 0.5);

  if (drawFooting) {
    const pad = new THREE.Mesh(UNIT_BOX, footingMat);
    const padSize = isWc ? Math.max(1.1, bpL + 0.65) : Math.max(1.6, bpL + 1.0);
    pad.scale.set(padSize, isWc ? 0.30 : 0.38, isWc ? Math.max(1.1, bpW + 0.65) : Math.max(1.6, bpW + 1.0));
    pad.position.set(centerX, isWc ? -0.38 : -0.44, z);
    grp.add(pad);

    const ped = new THREE.Mesh(UNIT_BOX, footingMat);
    ped.scale.set(bpL + 0.2, 0.24, bpW + 0.2);
    ped.position.set(centerX, -0.15, z);
    grp.add(ped);
  }

  const grout = new THREE.Mesh(UNIT_BOX, groutMat);
  grout.scale.set(bpL + 0.04, 0.04, bpW + 0.04);
  grout.position.set(centerX, -0.015, z);
  grp.add(grout);

  const bp = new THREE.Mesh(UNIT_BOX, basePlateMat);
  bp.scale.set(bpL, bpT, bpW);
  bp.position.set(centerX, bpT / 2 + 0.005, z);
  grp.add(bp);

  if (!isWc && (inputs.includeBaseStiffeners ?? true)) {
    const stfH = 0.22;
    for (const sx of [-colD1 * 0.5 - 0.06, colD1 * 0.5 + 0.06]) {
      const gus = new THREE.Mesh(UNIT_BOX, stiffenerMat);
      gus.scale.set(0.12, stfH, 0.025);
      gus.position.set(centerX + sx, bpT + stfH / 2, z);
      grp.add(gus);
    }
    for (const sz of [-bpW * 0.26, bpW * 0.26]) {
      const gusW = new THREE.Mesh(UNIT_BOX, stiffenerMat);
      gusW.scale.set(0.025, stfH, 0.1);
      gusW.position.set(centerX, bpT + stfH / 2, z + sz);
      grp.add(gusW);
    }
  }

  const boltCount = isWc
    ? Math.max(4, Math.min(12, inputs.windColAnchorBoltsPerCol ?? 4))
    : Math.max(4, Math.min(24, inputs.anchorBoltsPerColumn || 4));
  const boltR = Math.max(0.018, (((isWc ? inputs.windColAnchorBoltDiaMm : inputs.anchorBoltDiaMm) ?? 20) / 1000) * 0.9);
  const perSide = Math.ceil(boltCount / 2);
  const zRowOff = bpW * 0.36;
  const xStart = -bpL * 0.38;
  const xEnd = bpL * 0.38;

  let placed = 0;
  for (let i = 0; i < perSide; i++) {
    const xo = perSide === 1 ? 0 : xStart + (i / (perSide - 1)) * (xEnd - xStart);
    for (const zo of [-zRowOff, zRowOff]) {
      if (placed >= boltCount) break;
      placed++;
      const bxPos = centerX + xo;
      const bzPos = z + zo;

      const rod = new THREE.Mesh(UNIT_CYL_8, boltMat);
      rod.scale.set(boltR, 0.17, boltR);
      rod.position.set(bxPos, bpT + 0.065, bzPos);
      grp.add(rod);

      const nut = new THREE.Mesh(UNIT_CYL_6, boltMat);
      nut.scale.set(boltR * 1.9, 0.038, boltR * 1.9);
      nut.position.set(bxPos, bpT + 0.038, bzPos);
      grp.add(nut);
    }
  }

  return grp;
}

export function createStaircaseMesh(
  stair: StaircaseConfig,
  levels: number,
  floorHeightFn: (lvl: number) => number,
  originPos: THREE.Vector3,
  stringerMat: THREE.Material,
  treadMat: THREE.Material,
  railMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  const w = Math.max(0.85, stair.stairWidthM);
  const stepsPerFl = Math.max(4, Math.round(stair.stepsPerFloor));
  const halfSteps = Math.max(2, Math.floor(stepsPerFl / 2));
  const runLen = Math.max(2.2, halfSteps * ((stair.stepTreadMm || 275) / 1000));
  const landingDepth = 1.1;

  for (let lvl = 0; lvl < levels; lvl++) {
    const y0 = lvl === 0 ? 0 : floorHeightFn(lvl);
    const y1 = floorHeightFn(lvl + 1);
    const yMid = (y0 + y1) / 2;

    // Flight 1 (up to mid-landing)
    const f1Start = new THREE.Vector3(0, y0, -runLen / 2);
    const f1End = new THREE.Vector3(0, yMid, runLen / 2);
    for (const sx of [-w * 0.48, w * 0.48]) {
      grp.add(
        createMemberMesh(
          f1Start.clone().add(new THREE.Vector3(sx, 0, 0)),
          f1End.clone().add(new THREE.Vector3(sx, 0, 0)),
          0.07,
          0.18,
          stringerMat
        )
      );
      if (stair.includeHandrail) {
        grp.add(
          createMemberMesh(
            f1Start.clone().add(new THREE.Vector3(sx, 0.9, 0)),
            f1End.clone().add(new THREE.Vector3(sx, 0.9, 0)),
            0.035,
            0.035,
            railMat
          )
        );
      }
    }
    for (let s = 0; s < halfSteps; s++) {
      const frac = (s + 0.5) / halfSteps;
      const tread = new THREE.Mesh(UNIT_BOX, treadMat);
      tread.scale.set(w * 0.92, 0.04, 0.26);
      tread.position.set(0, y0 + frac * (yMid - y0), -runLen / 2 + frac * runLen);
      grp.add(tread);
    }

    // Mid-landing platform
    const landing = new THREE.Mesh(UNIT_BOX, stringerMat);
    landing.scale.set(w * 2.15, 0.14, landingDepth);
    landing.position.set(w * 0.55, yMid - 0.07, runLen / 2 + landingDepth / 2);
    grp.add(landing);

    // Flight 2 (mid-landing back up to next floor)
    const f2X = w * 1.1;
    const f2Start = new THREE.Vector3(f2X, yMid, runLen / 2);
    const f2End = new THREE.Vector3(f2X, y1, -runLen / 2);
    const remSteps = Math.max(2, stepsPerFl - halfSteps);
    for (const sx of [-w * 0.48, w * 0.48]) {
      grp.add(
        createMemberMesh(
          f2Start.clone().add(new THREE.Vector3(sx, 0, 0)),
          f2End.clone().add(new THREE.Vector3(sx, 0, 0)),
          0.07,
          0.18,
          stringerMat
        )
      );
      if (stair.includeHandrail) {
        grp.add(
          createMemberMesh(
            f2Start.clone().add(new THREE.Vector3(sx, 0.9, 0)),
            f2End.clone().add(new THREE.Vector3(sx, 0.9, 0)),
            0.035,
            0.035,
            railMat
          )
        );
      }
    }
    for (let s = 0; s < remSteps; s++) {
      const frac = (s + 0.5) / remSteps;
      const tread = new THREE.Mesh(UNIT_BOX, treadMat);
      tread.scale.set(w * 0.92, 0.04, 0.26);
      tread.position.set(f2X, yMid + frac * (y1 - yMid), runLen / 2 - frac * runLen);
      grp.add(tread);
    }
  }

  grp.position.copy(originPos);
  return grp;
}

export function createTurboVentMesh(diaInch: number, mat: THREE.Material, curbMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const r = Math.max(0.22, (diaInch * 0.0254) / 2);

  const curb = new THREE.Mesh(UNIT_BOX, curbMat);
  curb.scale.set(r * 2.6, 0.08, r * 2.6);
  curb.position.y = 0.04;
  grp.add(curb);

  const throat = new THREE.Mesh(UNIT_CYL_14, mat);
  throat.scale.set(r * 0.98, 0.28, r * 0.98);
  throat.position.y = 0.22;
  grp.add(throat);

  const turbine = new THREE.Mesh(UNIT_SPHERE_10, mat);
  turbine.scale.set(r * 1.18, r * 0.9, r * 1.18);
  turbine.position.y = 0.46;
  grp.add(turbine);

  return grp;
}

export function createOpeningMesh(
  sh: ShutterItem,
  inputs: ProjectInputs,
  res: EstimationResult,
  bayLen: number,
  frameMat: THREE.Material,
  slatMat: THREE.Material,
  canopyMat: THREE.Material,
  glassMat: THREE.Material,
  centerOffsetX: number
): THREE.Group {
  const grp = new THREE.Group();
  const W = inputs.width;
  const L = inputs.length;
  const bays = Math.max(1, Math.round(inputs.bayCount));
  const H = res.totalBuildingHeightM;
  const isLeanTo = inputs.frameType === 'lean_to';
  const ltW = isLeanTo ? Math.max(3, inputs.leanToWidthM || 8) : 0;

  const sill = Math.max(0, sh.sillHeightM ?? 0);
  const shW = Math.min(bayLen - 0.25, sh.widthM);
  const shH = Math.min(H - sill - 0.2, sh.heightM);
  const midY = sill + shH / 2;

  const isWindow = sh.type === 'window_sliding' || sh.type === 'window_fixed';
  const isLouver = sh.type === 'louver_vent';
  const isPersonnel = sh.type === 'personnel_door';
  const isSlidingDoor = sh.type === 'sliding_door';

  const jambLeft = new THREE.Mesh(UNIT_BOX, frameMat);
  jambLeft.scale.set(0.12, shH, 0.2);
  jambLeft.position.set(-shW / 2 - 0.04, midY, 0);
  grp.add(jambLeft);

  const jambRight = new THREE.Mesh(UNIT_BOX, frameMat);
  jambRight.scale.set(0.12, shH, 0.2);
  jambRight.position.set(shW / 2 + 0.04, midY, 0);
  grp.add(jambRight);

  if (isWindow || isLouver) {
    const sillBar = new THREE.Mesh(UNIT_BOX, frameMat);
    sillBar.scale.set(shW + 0.2, 0.09, 0.24);
    sillBar.position.set(0, sill, 0);
    grp.add(sillBar);

    const headBar = new THREE.Mesh(UNIT_BOX, frameMat);
    headBar.scale.set(shW + 0.2, 0.09, 0.24);
    headBar.position.set(0, sill + shH, 0);
    grp.add(headBar);

    if (isWindow) {
      const pane = new THREE.Mesh(UNIT_BOX, glassMat);
      pane.scale.set(shW, Math.max(0.1, shH - 0.08), 0.05);
      pane.position.set(0, midY, 0);
      grp.add(pane);

      const mullionCount = Math.max(2, Math.floor(shW / 0.9));
      for (let m = 1; m < mullionCount; m++) {
        const mx = -shW / 2 + (m / mullionCount) * shW;
        const mul = new THREE.Mesh(UNIT_BOX, frameMat);
        mul.scale.set(0.05, shH, 0.1);
        mul.position.set(mx, midY, 0);
        grp.add(mul);
      }
    } else {
      const slatCount = Math.max(4, Math.min(10, Math.round(shH * 5)));
      for (let s = 1; s < slatCount; s++) {
        const sy = sill + (s / slatCount) * shH;
        const blade = new THREE.Mesh(UNIT_BOX, slatMat);
        blade.scale.set(shW, 0.03, 0.14);
        blade.position.set(0, sy, 0);
        blade.rotation.x = 0.45;
        grp.add(blade);
      }
    }
  } else {
    const hoodH = isPersonnel ? 0.14 : isSlidingDoor ? 0.22 : 0.38;
    const hood = new THREE.Mesh(UNIT_BOX, frameMat);
    hood.scale.set(shW + 0.26, hoodH, 0.32);
    hood.position.set(0, sill + shH + hoodH / 2 - 0.04, 0);
    grp.add(hood);

    const curtain = new THREE.Mesh(UNIT_BOX, isPersonnel ? frameMat : slatMat);
    curtain.scale.set(shW, shH, 0.08);
    curtain.position.set(0, midY, 0);
    grp.add(curtain);

    if (isPersonnel) {
      const visionGlass = new THREE.Mesh(UNIT_BOX, glassMat);
      visionGlass.scale.set(shW * 0.42, shH * 0.25, 0.11);
      visionGlass.position.set(0, sill + shH * 0.68, 0);
      grp.add(visionGlass);
    } else if (isSlidingDoor) {
      const centerSplit = new THREE.Mesh(UNIT_BOX, frameMat);
      centerSplit.scale.set(0.06, shH, 0.12);
      centerSplit.position.set(0, midY, 0);
      grp.add(centerSplit);
    }
  }

  if (sh.hasCanopy) {
    const proj = Math.max(0.6, sh.canopyProjectionM ?? 1.2);
    const cWidth = shW + 0.6;
    const canopyY = sill + shH + 0.32;

    const canopySheet = new THREE.Mesh(UNIT_BOX, canopyMat);
    canopySheet.scale.set(cWidth, 0.06, proj);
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
