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
  mountMode: KneeJointType | 'splice' = 'splice',
  stiffenerMat?: THREE.Material,
  includeEndStiffeners = true
): THREE.Group {
  const grp = new THREE.Group();
  const uAxis = axisDir.clone().normalize();
  const n = inwardNormal.clone().normalize();
  const side = new THREE.Vector3().crossVectors(uAxis, n).normalize();

  const pW = Math.max(0.22, spec.plateWidthMm / 1000);
  const pH = Math.max(depthM ? depthM + 0.16 : 0.38, spec.plateHeightMm / 1000);
  const singlePT = Math.max(0.018, spec.plateThkMm / 1000);
  const pT = singlePT * 2 + 0.004;
  const stfM = stiffenerMat ?? plateMat;

  const addHexBoltAssembly = (center: THREE.Vector3, boltAxisQuat: THREE.Quaternion, r: number, totalT: number) => {
    // Shank
    const shank = new THREE.Mesh(UNIT_CYL_8, boltMat);
    shank.scale.set(r * 0.72, totalT + 0.055, r * 0.72);
    shank.quaternion.copy(boltAxisQuat);
    shank.position.copy(center);
    grp.add(shank);

    const boltAxisDir = new THREE.Vector3(0, 1, 0).applyQuaternion(boltAxisQuat);
    const headDist = totalT * 0.5 + 0.014;
    const washerDist = totalT * 0.5 + 0.004;

    // Washers (both sides)
    for (const sgn of [-1, 1]) {
      const washer = new THREE.Mesh(UNIT_CYL_14, plateMat);
      washer.scale.set(r * 1.65, 0.006, r * 1.65);
      washer.quaternion.copy(boltAxisQuat);
      washer.position.copy(center).addScaledVector(boltAxisDir, sgn * washerDist);
      grp.add(washer);

      // Hex head / Hex nut
      const hex = new THREE.Mesh(UNIT_CYL_6, boltMat);
      hex.scale.set(r * 1.45, 0.018, r * 1.45);
      hex.quaternion.copy(boltAxisQuat);
      hex.position.copy(center).addScaledVector(boltAxisDir, sgn * headDist);
      grp.add(hex);
    }
  };

  if (mountMode === 'top_mount') {
    // Double mating horizontal plates (Column Top Cap + Rafter Heel Plate)
    const capMesh = new THREE.Mesh(UNIT_BOX, plateMat);
    capMesh.scale.set(pH, singlePT, pW);
    capMesh.position.copy(pos).add(new THREE.Vector3(0, singlePT * 0.5, 0));
    grp.add(capMesh);

    const heelMesh = new THREE.Mesh(UNIT_BOX, plateMat);
    heelMesh.scale.set(pH, singlePT, pW);
    heelMesh.position.copy(pos).add(new THREE.Vector3(0, singlePT * 1.5 + 0.004, 0));
    grp.add(heelMesh);

    // Dual triangular/rib knee stiffeners under cap plate & on rafter heel extension (only when stiffeners ON)
    if (includeEndStiffeners) {
      for (const sx of [-pH * 0.42, pH * 0.42]) {
        const rib = new THREE.Mesh(UNIT_BOX, stfM);
        rib.scale.set(0.08, 0.13, 0.014);
        rib.position.set(pos.x + sx, pos.y + pT + 0.065, pos.z);
        grp.add(rib);
      }
    }

    const cols = Math.max(2, Math.min(6, Math.ceil(spec.boltCount / 2)));
    const boltR = Math.max(0.014, (spec.boltDiaMm / 1000) * 0.92);
    const idQuat = new THREE.Quaternion();
    const midY = pos.y + singlePT + 0.002;
    for (let r = 0; r < cols; r++) {
      const frac = cols === 1 ? 0.5 : r / (cols - 1);
      const lx = (frac - 0.5) * (pH * 0.78);
      for (const lz of [-pW * 0.34, pW * 0.34]) {
        addHexBoltAssembly(new THREE.Vector3(pos.x + lx, midY, pos.z + lz), idQuat, boltR, pT);
      }
    }
    return grp;
  }

  const basis = new THREE.Matrix4().makeBasis(n, uAxis, side);
  const quat = new THREE.Quaternion().setFromRotationMatrix(basis);
  const centerPos = pos.clone().addScaledVector(n, (depthM ?? pH * 0.85) * 0.5);

  // Double mating end-plates (left & right shop-welded plates bolted together with seam)
  const plateA = new THREE.Mesh(UNIT_BOX, plateMat);
  plateA.scale.set(pH, singlePT, pW);
  plateA.quaternion.copy(quat);
  plateA.position.copy(centerPos).addScaledVector(uAxis, -(singlePT * 0.5 + 0.002));
  grp.add(plateA);

  const plateB = new THREE.Mesh(UNIT_BOX, plateMat);
  plateB.scale.set(pH, singlePT, pW);
  plateB.quaternion.copy(quat);
  plateB.position.copy(centerPos).addScaledVector(uAxis, singlePT * 0.5 + 0.002);
  grp.add(plateB);

  // Extended end-plate tension flange stiffener ribs on both mating faces (strictly conditional on includeEndStiffeners)
  if (includeEndStiffeners) {
    for (const sgnN of [-1, 1]) {
      for (const sgnU of [-1, 1]) {
        const stf = new THREE.Mesh(UNIT_BOX, stfM);
        stf.scale.set(0.095, 0.11, 0.014);
        stf.quaternion.copy(quat);
        stf.position
          .copy(centerPos)
          .addScaledVector(n, sgnN * (pH * 0.43))
          .addScaledVector(uAxis, sgnU * (singlePT + 0.056));
        grp.add(stf);
      }
    }

    // Extra diagonal knee haunch gusset rib when connecting Column to Rafter (side_mount)
    if (mountMode === 'side_mount') {
      const haunchStf = new THREE.Mesh(UNIT_BOX, stfM);
      haunchStf.scale.set(0.16, 0.014, pW * 0.78);
      haunchStf.quaternion.copy(quat);
      haunchStf.position.copy(centerPos).addScaledVector(n, pH * 0.36).addScaledVector(uAxis, singlePT + 0.09);
      grp.add(haunchStf);
    }
  }

  const rows = Math.max(2, Math.min(10, Math.ceil(spec.boltCount / 2)));
  const boltR = Math.max(0.014, (spec.boltDiaMm / 1000) * 0.92);
  const zOff = pW * 0.34;

  for (let r = 0; r < rows; r++) {
    const frac = rows === 1 ? 0.5 : r / (rows - 1);
    const localY = (frac - 0.5) * (pH * 0.84);
    for (const sz of [-zOff, zOff]) {
      const bPos = centerPos.clone().addScaledVector(n, localY).addScaledVector(side, sz);
      addHexBoltAssembly(bPos, quat, boltR, pT);
    }
  }

  return grp;
}

export function createBracingGussetPlate(
  pos: THREE.Vector3,
  plateMat: THREE.Material,
  boltMat: THREE.Material,
  normalAxis: 'x' | 'y' | 'z' = 'x'
): THREE.Group {
  const grp = new THREE.Group();
  const gus = new THREE.Mesh(UNIT_BOX, plateMat);
  if (normalAxis === 'x') gus.scale.set(0.014, 0.24, 0.24);
  else if (normalAxis === 'y') gus.scale.set(0.24, 0.014, 0.24);
  else gus.scale.set(0.24, 0.24, 0.014);
  gus.position.copy(pos);
  grp.add(gus);

  const pin = new THREE.Mesh(UNIT_CYL_8, boltMat);
  pin.scale.set(0.022, 0.055, 0.022);
  if (normalAxis === 'x') pin.rotation.z = Math.PI / 2;
  else if (normalAxis === 'z') pin.rotation.x = Math.PI / 2;
  pin.position.copy(pos);
  grp.add(pin);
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
    const stfH = 0.24;
    const stepH = 0.12;
    for (const sx of [-colD1 * 0.5 - 0.065, colD1 * 0.5 + 0.065]) {
      for (const szFlange of [-bpW * 0.16, bpW * 0.16]) {
        const gus = new THREE.Mesh(UNIT_BOX, stiffenerMat);
        gus.scale.set(0.11, stfH, 0.018);
        gus.position.set(centerX + sx, bpT + stfH / 2, z + szFlange);
        grp.add(gus);
      }
      // Outer stepped wing stiffener rib
      const wing = new THREE.Mesh(UNIT_BOX, stiffenerMat);
      wing.scale.set(0.08, stepH, 0.016);
      wing.position.set(centerX + sx * 1.14, bpT + stepH / 2, z);
      grp.add(wing);
    }
    for (const sz of [-bpW * 0.28, bpW * 0.28]) {
      const gusW = new THREE.Mesh(UNIT_BOX, stiffenerMat);
      gusW.scale.set(0.018, stfH * 0.85, 0.095);
      gusW.position.set(centerX, bpT + stfH * 0.425, z + sz);
      grp.add(gusW);
    }
  }

  const boltCount = isWc
    ? Math.max(4, Math.min(12, inputs.windColAnchorBoltsPerCol ?? 4))
    : Math.max(4, Math.min(24, inputs.anchorBoltsPerColumn || 4));
  const boltR = Math.max(0.016, (((isWc ? inputs.windColAnchorBoltDiaMm : inputs.anchorBoltDiaMm) ?? 20) / 1000) * 0.9);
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
      rod.scale.set(boltR * 0.82, 0.19, boltR * 0.82);
      rod.position.set(bxPos, bpT + 0.075, bzPos);
      grp.add(rod);

      // Heavy square anchor washer plate under locking nuts
      const sqWasher = new THREE.Mesh(UNIT_BOX, basePlateMat);
      sqWasher.scale.set(boltR * 4.2, 0.012, boltR * 4.2);
      sqWasher.position.set(bxPos, bpT + 0.012, bzPos);
      grp.add(sqWasher);

      // Double hex lock nuts
      const nut1 = new THREE.Mesh(UNIT_CYL_6, boltMat);
      nut1.scale.set(boltR * 1.85, 0.026, boltR * 1.85);
      nut1.position.set(bxPos, bpT + 0.032, bzPos);
      grp.add(nut1);

      const nut2 = new THREE.Mesh(UNIT_CYL_6, boltMat);
      nut2.scale.set(boltR * 1.85, 0.024, boltR * 1.85);
      nut2.position.set(bxPos, bpT + 0.059, bzPos);
      grp.add(nut2);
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
