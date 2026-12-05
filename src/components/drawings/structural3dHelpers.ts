import * as THREE from 'three';
import type { ConnectionPlateSpec, EstimationResult, ProjectInputs, ShutterItem } from '../../types/peb';

export function createMemberMesh(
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

/**
 * Renders a bolted moment end-plate / splice plate assembly perpendicular to member axis
 * with 2 visible rows of hex bolts matching boltCount & boltDiaMm.
 */
export function createBoltedConnectionPlate(
  pos: THREE.Vector3,
  axisDir: THREE.Vector3,
  inwardNormal: THREE.Vector3,
  spec: ConnectionPlateSpec,
  plateMat: THREE.Material,
  boltMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  const uAxis = axisDir.clone().normalize();
  const n = inwardNormal.clone().normalize();
  const side = new THREE.Vector3().crossVectors(uAxis, n).normalize();

  const pW = Math.max(0.18, spec.plateWidthMm / 1000);
  const pH = Math.max(0.32, spec.plateHeightMm / 1000);
  const pT = Math.max(0.036, (spec.plateThkMm * 2) / 1000); // double mating plates

  const basis = new THREE.Matrix4().makeBasis(n, uAxis, side);
  const plateGeom = new THREE.BoxGeometry(pH, pT, pW);
  const plateMesh = new THREE.Mesh(plateGeom, plateMat);
  plateMesh.applyMatrix4(basis);
  // Shift center slightly along inwardNormal so plate covers full web depth + top/bot extensions
  const centerPos = pos.clone().addScaledVector(n, pH * 0.44);
  plateMesh.position.copy(centerPos);
  grp.add(plateMesh);

  // Bolt rows on both sides of web
  const rows = Math.max(2, Math.ceil(spec.boltCount / 2));
  const boltR = Math.max(0.014, (spec.boltDiaMm / 1000) * 0.85);
  const boltLen = pT + 0.045;
  const boltGeom = new THREE.CylinderGeometry(boltR, boltR, boltLen, 6);
  const zOff = pW * 0.3;

  for (let r = 0; r < rows; r++) {
    const frac = rows === 1 ? 0.5 : r / (rows - 1);
    const localY = (frac - 0.5) * (pH * 0.82);
    for (const sz of [-zOff, zOff]) {
      const bMesh = new THREE.Mesh(boltGeom, boltMat);
      bMesh.applyMatrix4(basis);
      const worldOffset = n.clone().multiplyScalar(localY).addScaledVector(side, sz);
      bMesh.position.copy(centerPos).add(worldOffset);
      grp.add(bMesh);
    }
  }

  return grp;
}

/**
 * Renders advanced column base assembly: footing, pedestal, grout pad,
 * sized base plate, 4 vertical base stiffener gussets, and 4/6/8/10/12+ anchor bolts.
 */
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
  boltMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  const bpW = Math.max(0.32, (inputs.basePlateWidthMm ?? inputs.colFlangeWidthMm + 140) / 1000);
  const bpL = Math.max(0.48, (inputs.basePlateLengthMm ?? inputs.colWebDepthStartMm + 180) / 1000);
  const bpT = Math.max(0.032, (inputs.basePlateThkMm || 16) / 1000);
  const centerX = bx + inwardSign * (colD1 * 0.5);

  const pad = new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.6, bpL + 1.0), 0.38, Math.max(1.6, bpW + 1.0)), footingMat);
  pad.position.set(centerX, -0.44, z);
  grp.add(pad);

  const ped = new THREE.Mesh(new THREE.BoxGeometry(bpL + 0.24, 0.24, bpW + 0.24), footingMat);
  ped.position.set(centerX, -0.15, z);
  grp.add(ped);

  const grout = new THREE.Mesh(new THREE.BoxGeometry(bpL + 0.04, 0.04, bpW + 0.04), groutMat);
  grout.position.set(centerX, -0.015, z);
  grp.add(grout);

  const bp = new THREE.Mesh(new THREE.BoxGeometry(bpL, bpT, bpW), basePlateMat);
  bp.position.set(centerX, bpT / 2 + 0.005, z);
  grp.add(bp);

  // Base Stiffener Gussets (on outer flanges + web sides)
  if (inputs.includeBaseStiffeners ?? true) {
    const stfH = 0.22;
    for (const sx of [-colD1 * 0.5 - 0.06, colD1 * 0.5 + 0.06]) {
      const gus = new THREE.Mesh(new THREE.BoxGeometry(0.12, stfH, 0.025), stiffenerMat);
      gus.position.set(centerX + sx, bpT + stfH / 2, z);
      grp.add(gus);
    }
    for (const sz of [-bpW * 0.26, bpW * 0.26]) {
      const gusW = new THREE.Mesh(new THREE.BoxGeometry(0.025, stfH, 0.1), stiffenerMat);
      gusW.position.set(centerX, bpT + stfH / 2, z + sz);
      grp.add(gusW);
    }
  }

  // Anchor Bolts (supports 4, 6, 8, 10, 12+)
  const boltCount = Math.max(4, inputs.anchorBoltsPerColumn || 4);
  const boltR = Math.max(0.018, ((inputs.anchorBoltDiaMm ?? 20) / 1000) * 0.9);
  const boltGeom = new THREE.CylinderGeometry(boltR, boltR, 0.16, 8);
  const nutGeom = new THREE.CylinderGeometry(boltR * 1.85, boltR * 1.85, 0.032, 6);
  const washerGeom = new THREE.BoxGeometry(boltR * 4.2, 0.012, boltR * 4.2);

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
      const rod = new THREE.Mesh(boltGeom, boltMat);
      rod.position.set(bxPos, bpT + 0.06, bzPos);
      grp.add(rod);

      const wash = new THREE.Mesh(washerGeom, stiffenerMat);
      wash.position.set(bxPos, bpT + 0.012, bzPos);
      grp.add(wash);

      const nut = new THREE.Mesh(nutGeom, boltMat);
      nut.position.set(bxPos, bpT + 0.04, bzPos);
      grp.add(nut);
    }
  }

  return grp;
}

/**
 * Renders SS-304 Roof Turbo Ventilator with base curb, throat & turbine fins.
 */
export function createTurboVentMesh(diaInch: number, mat: THREE.Material, curbMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const r = Math.max(0.22, (diaInch * 0.0254) / 2);

  const curb = new THREE.Mesh(new THREE.BoxGeometry(r * 2.6, 0.08, r * 2.6), curbMat);
  curb.position.y = 0.04;
  grp.add(curb);

  const throat = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 1.08, 0.28, 16), mat);
  throat.position.y = 0.22;
  grp.add(throat);

  const turbine = new THREE.Mesh(new THREE.SphereGeometry(r * 1.18, 14, 10), mat);
  turbine.scale.set(1, 0.78, 1);
  turbine.position.y = 0.46;
  grp.add(turbine);

  // Vane ribs for realistic turbine look
  for (let v = 0; v < 6; v++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r * 1.18, 0.014, 6, 16), curbMat);
    rib.rotation.y = (v / 6) * Math.PI;
    rib.position.y = 0.46;
    grp.add(rib);
  }

  return grp;
}

/**
 * Renders Rolling Shutters, Doors, Windows (at sillHeightM) & Louvers in 3D.
 */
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

  const jambLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, shH, 0.2), frameMat);
  jambLeft.position.set(-shW / 2 - 0.04, midY, 0);
  grp.add(jambLeft);

  const jambRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, shH, 0.2), frameMat);
  jambRight.position.set(shW / 2 + 0.04, midY, 0);
  grp.add(jambRight);

  if (isWindow || isLouver) {
    // Sill & Header bar
    const sillBar = new THREE.Mesh(new THREE.BoxGeometry(shW + 0.2, 0.09, 0.24), frameMat);
    sillBar.position.set(0, sill, 0);
    grp.add(sillBar);

    const headBar = new THREE.Mesh(new THREE.BoxGeometry(shW + 0.2, 0.09, 0.24), frameMat);
    headBar.position.set(0, sill + shH, 0);
    grp.add(headBar);

    if (isWindow) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(shW, shH - 0.08, 0.05), glassMat);
      pane.position.set(0, midY, 0);
      grp.add(pane);
      // Center vertical mullion
      const mullionCount = Math.max(1, Math.floor(shW / 1.0));
      for (let m = 1; m < mullionCount; m++) {
        const mx = -shW / 2 + (m / mullionCount) * shW;
        const mul = new THREE.Mesh(new THREE.BoxGeometry(0.05, shH, 0.1), frameMat);
        mul.position.set(mx, midY, 0);
        grp.add(mul);
      }
    } else {
      // Louver slats
      const slatCount = Math.max(4, Math.round(shH * 6));
      for (let s = 1; s < slatCount; s++) {
        const sy = sill + (s / slatCount) * shH;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(shW, 0.03, 0.14), slatMat);
        blade.position.set(0, sy, 0);
        blade.rotation.x = 0.45;
        grp.add(blade);
      }
    }
  } else {
    const hoodH = isPersonnel ? 0.14 : isSlidingDoor ? 0.22 : 0.38;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(shW + 0.26, hoodH, 0.32), frameMat);
    hood.position.set(0, sill + shH + hoodH / 2 - 0.04, 0);
    grp.add(hood);

    const curtain = new THREE.Mesh(
      new THREE.BoxGeometry(shW, shH, 0.08),
      isPersonnel ? frameMat : slatMat
    );
    curtain.position.set(0, midY, 0);
    grp.add(curtain);

    if (isPersonnel) {
      const visionGlass = new THREE.Mesh(new THREE.BoxGeometry(shW * 0.42, shH * 0.25, 0.11), glassMat);
      visionGlass.position.set(0, sill + shH * 0.68, 0);
      grp.add(visionGlass);
    } else if (isSlidingDoor) {
      const centerSplit = new THREE.Mesh(new THREE.BoxGeometry(0.06, shH, 0.12), frameMat);
      centerSplit.position.set(0, midY, 0);
      grp.add(centerSplit);
    } else {
      const slatCount = Math.max(6, Math.round(shH * 3.5));
      const ribMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.5 });
      for (let s = 1; s < slatCount; s++) {
        const sy = sill + (s / slatCount) * shH;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(shW - 0.04, 0.025, 0.11), ribMat);
        rib.position.set(0, sy, 0);
        grp.add(rib);
      }
    }
  }

  // Optional Canopy
  if (sh.hasCanopy) {
    const proj = Math.max(0.6, sh.canopyProjectionM ?? 1.2);
    const cWidth = shW + 0.6;
    const canopyY = sill + shH + 0.32;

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
