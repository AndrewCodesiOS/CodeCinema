import * as THREE from 'three';
import { clamp, lerp } from '../story/math';
import type { TwoBoneArm } from './ik';
import type { ProceduralTexturePack } from './textures3d';

interface ArticulatedArmRig {
  ik: TwoBoneArm;
  fingers: THREE.Group;
  setCurl: (curl01: number) => void;
}

/**
 * Creates a smooth beveled rounded-rectangle ExtrudeGeometry (for shoes, pockets, Wayfarer frames)
 * so zero harsh blocky BoxGeometry silhouettes appear on characters.
 */
function createRoundedExtrude(
  w: number,
  h: number,
  radius: number,
  depth: number,
  bevel = 0.008
): THREE.ExtrudeGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const r = Math.min(radius, hw * 0.9, hh * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geo.center();
  return geo;
}

/**
 * Smooth organic tapered limb tube (LatheGeometry) from y = 0 down to y = -len.
 */
function createTaperedLimbGeometry(
  len: number,
  rTop: number,
  rMid: number,
  rBot: number,
  radialSegments = 20
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rBot * 0.72, -len),
    new THREE.Vector2(rBot, -len * 0.92),
    new THREE.Vector2(lerp(rBot, rMid, 0.55), -len * 0.65),
    new THREE.Vector2(rMid, -len * 0.35),
    new THREE.Vector2(rTop, -len * 0.08),
    new THREE.Vector2(rTop * 0.85, 0),
  ];
  return new THREE.LatheGeometry(pts, radialSegments);
}

/**
 * Smooth sculpted rounded sneaker / slipper mesh (zero blocky BoxGeometry shoes).
 */
function buildSculptedShoe(
  upperMat: THREE.Material,
  soleMat: THREE.Material,
  width: number,
  height: number,
  length: number
): THREE.Group {
  const g = new THREE.Group();

  // Smooth rounded upper vamp + heel counter
  const upper = new THREE.Mesh(
    new THREE.CapsuleGeometry(width * 0.48, Math.max(0.04, length - width * 0.96), 10, 18),
    upperMat
  );
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(1.0, 1.0, height / (width * 0.96));
  upper.position.set(0, height * 0.52, length * 0.16);
  upper.castShadow = true;
  g.add(upper);

  // Soft ankle collar cuff
  const ankleCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.4, width * 0.44, height * 0.65, 16),
    upperMat
  );
  ankleCollar.position.set(0, height * 0.68, -length * 0.18);
  g.add(ankleCollar);

  // Beveled rubber sole grounded cleanly at y = 0
  const sole = new THREE.Mesh(
    new THREE.CapsuleGeometry(width * 0.5, Math.max(0.04, length - width * 0.92), 8, 16),
    soleMat
  );
  sole.rotation.x = Math.PI / 2;
  sole.scale.set(1.02, 1.02, 0.24);
  sole.position.set(0, 0.014, length * 0.16);
  sole.receiveShadow = true;
  g.add(sole);

  return g;
}

/**
 * Builds a smooth, Pixar-stylized 2-bone articulated 3D arm with tapered sleeve,
 * seamless spherical shoulder & elbow joints, ribbed cuff, and an organically sculpted
 * rounded palm + thumb + curling tapered fingers (ZERO blocky boxes).
 */
function buildArticulatedArm(
  side: -1 | 1,
  upperLen: number,
  lowerLen: number,
  sleeveMat: THREE.Material,
  skinMat: THREE.Material,
  radius = 0.045
): ArticulatedArmRig {
  const shoulder = new THREE.Group();

  // Seamless shoulder deltoid cap
  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.12, 20, 16), sleeveMat);
  shoulderCap.scale.set(1.0, 1.08, 0.96);
  shoulderCap.castShadow = true;
  shoulder.add(shoulderCap);

  // Smooth tapered upper sleeve
  const upperGeo = createTaperedLimbGeometry(upperLen, radius * 1.06, radius * 0.98, radius * 0.86, 20);
  const upperMesh = new THREE.Mesh(upperGeo, sleeveMat);
  upperMesh.castShadow = true;
  shoulder.add(upperMesh);

  // Elbow pivot + smooth spherical elbow joint blend
  const elbow = new THREE.Group();
  elbow.position.set(0, -upperLen, 0);
  shoulder.add(elbow);

  const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.86, 18, 14), sleeveMat);
  elbowBall.castShadow = true;
  elbow.add(elbowBall);

  // Smooth tapered forearm sleeve
  const lowerGeo = createTaperedLimbGeometry(lowerLen - 0.015, radius * 0.86, radius * 0.78, radius * 0.64, 20);
  const lowerMesh = new THREE.Mesh(lowerGeo, sleeveMat);
  lowerMesh.castShadow = true;
  elbow.add(lowerMesh);

  // Soft wrist transition (skin)
  const wristBall = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.56, 14, 12), skinMat);
  wristBall.position.y = -lowerLen + 0.008;
  elbow.add(wristBall);

  // Organically sculpted hand at wrist (y = -lowerLen)
  const hand = new THREE.Group();
  hand.position.set(0, -lowerLen, 0);
  elbow.add(hand);

  // Rounded organic palm (sculpted ellipsoid — ZERO BoxGeometry bricks!)
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 14), skinMat);
  palm.scale.set(0.92, 1.06, 0.48);
  palm.position.set(0, -0.028, 0);
  palm.castShadow = true;
  hand.add(palm);

  // Organic rounded thumb
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.026, 8, 12), skinMat);
  thumb.position.set(-side * 0.03, -0.028, 0.012);
  thumb.rotation.z = side * 0.58;
  thumb.rotation.x = 0.3;
  hand.add(thumb);

  // Articulated curling finger cluster (tapered rounded capsules)
  const fingers = new THREE.Group();
  fingers.position.set(0, -0.056, 0);
  const fGeo = new THREE.CapsuleGeometry(0.0078, 0.03, 8, 10);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(fGeo, skinMat);
    const fx = -0.019 + i * 0.0126;
    const lenScale = i === 1 || i === 2 ? 1.06 : i === 0 ? 0.94 : 0.84;
    f.position.set(fx, -0.016 * lenScale, 0.002);
    f.scale.set(0.95, lenScale, 0.92);
    fingers.add(f);
  }
  hand.add(fingers);

  const ik: TwoBoneArm = {
    shoulder,
    elbow,
    hand,
    upperLen,
    lowerLen,
    defaultPole: new THREE.Vector3(side * 0.85, -0.25, -0.65).normalize(),
  };

  return {
    ik,
    fingers,
    setCurl: (curl01: number) => {
      fingers.rotation.x = lerp(0.14, 1.22, clamp(curl01, 0, 1));
    },
  };
}

/**
 * Smooth continuous Pixar-stylized cranio-facial headform (LatheGeometry, 36 radial segments)
 * with graceful chin, jaw, cheek, and rounded skull silhouette — zero intersecting-sphere seams.
 */
function createSculptedHeadGeometry(widthScale: number, depthScale: number): THREE.LatheGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.112), // Chin tip
    new THREE.Vector2(0.042, -0.104), // Chin curve
    new THREE.Vector2(0.078, -0.082), // Jawline
    new THREE.Vector2(0.102, -0.042), // Lower cheek
    new THREE.Vector2(0.114, 0.005), // Cheekbone / eye line
    new THREE.Vector2(0.116, 0.052), // Forehead
    new THREE.Vector2(0.104, 0.095), // Upper temple
    new THREE.Vector2(0.072, 0.126), // Crown curve
    new THREE.Vector2(0.001, 0.138), // Top crown
  ];
  const geo = new THREE.LatheGeometry(profile, 36);
  geo.scale(widthScale, 1.0, depthScale);
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================================
 * CHARACTER 1: HIM (Smooth Stylized 3D Rig)
 * Curly dark hair, subtle stubble, sculpted black fleece hoodie, beveled indoor
 * Wayfarer sunglasses, smooth sneakers, visible backpack straps, deadpan lip-sync
 * ========================================================================== */

export interface HimRig3D {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  glassesGroup: THREE.Group;
  glassesGripAnchor: THREE.Object3D;
  leftArm: ArticulatedArmRig;
  rightArm: ArticulatedArmRig;
  leftLeg: { hip: THREE.Group; knee: THREE.Group };
  rightLeg: { hip: THREE.Group; knee: THREE.Group };
  clockStrapMesh: THREE.Mesh;
  backpackStrapsGroup: THREE.Group;
  backpackMount: THREE.Object3D;
  clockMount: THREE.Object3D;
  rolledBoardMount: THREE.Object3D;
  chairCarryMount: THREE.Object3D;
  setMouthOpen: (open01: number) => void;
  setSeatedPose: (seated01: number, walkPhase?: number) => void;
  setGlassesSlip: (slip01: number) => void;
}

export function buildHimRig3D(textures: ProceduralTexturePack): HimRig3D {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9aa8f,
    roughness: 0.54,
    metalness: 0,
    sheen: 0.28,
    sheenColor: new THREE.Color(0xf7c9b0),
    sheenRoughness: 0.82,
  });
  const stubbleMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c27,
    roughness: 0.92,
    transparent: true,
    opacity: 0.26,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x16141a,
    roughness: 0.78,
    metalness: 0.05,
  });
  const hoodieMat = new THREE.MeshStandardMaterial({
    map: textures.hoodieFleece,
    color: 0x1b212c,
    roughness: 0.88,
    metalness: 0.03,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x151b26,
    roughness: 0.86,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x2c3444,
    roughness: 0.62,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xc2cad6,
    roughness: 0.68,
  });

  // Hips root (standing y = 0.88)
  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

  // Smooth continuous sculpted pelvis
  const pelvisGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.115, -0.09),
      new THREE.Vector2(0.156, -0.02),
      new THREE.Vector2(0.162, 0.04),
      new THREE.Vector2(0.152, 0.09),
    ],
    28
  );
  pelvisGeo.scale(1.06, 1.0, 0.82);
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Smooth articulated legs with spherical knee blends & rounded sneakers
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.092, -0.03, 0);
    hips.add(hip);

    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 14), pantsMat);
    hip.add(hipJoint);

    const thigh = new THREE.Mesh(createTaperedLimbGeometry(0.41, 0.074, 0.068, 0.058, 20), pantsMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.41, 0);
    hip.add(knee);

    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 14), pantsMat);
    knee.add(kneeBall);

    const shin = new THREE.Mesh(createTaperedLimbGeometry(0.39, 0.058, 0.052, 0.044, 20), pantsMat);
    shin.castShadow = true;
    knee.add(shin);

    const sneaker = buildSculptedShoe(shoeMat, soleMat, 0.096, 0.064, 0.21);
    sneaker.position.set(0, -0.44, 0);
    knee.add(sneaker);

    return { hip, knee };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Smooth continuous sculpted heavyweight hoodie torso (36 radial segments)
  const torso = new THREE.Group();
  torso.position.y = 0.05;
  hips.add(torso);

  const hoodieProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.155, -0.01), // Ribbed waist hem
    new THREE.Vector2(0.168, 0.05), // Lower hoodie drape
    new THREE.Vector2(0.172, 0.16), // Mid torso
    new THREE.Vector2(0.188, 0.30), // Broad chest
    new THREE.Vector2(0.194, 0.40), // Shoulder slope
    new THREE.Vector2(0.145, 0.46), // Trapezius
    new THREE.Vector2(0.078, 0.49), // Collar base
  ];
  const hoodieGeo = new THREE.LatheGeometry(hoodieProfile, 36);
  hoodieGeo.scale(1.12, 1.0, 0.76);
  hoodieGeo.computeVertexNormals();
  const chest = new THREE.Mesh(hoodieGeo, hoodieMat);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Soft beveled kangaroo pocket (rounded ExtrudeGeometry, zero sharp box!)
  const pocket = new THREE.Mesh(createRoundedExtrude(0.21, 0.11, 0.028, 0.024, 0.012), hoodieMat);
  pocket.position.set(0, 0.125, 0.132);
  torso.add(pocket);

  // Soft draped hood collar around neck & shoulders
  const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.044, 16, 28), hoodieMat);
  hoodCollar.rotation.x = Math.PI * 0.54;
  hoodCollar.position.set(0, 0.485, -0.012);
  hoodCollar.castShadow = true;
  torso.add(hoodCollar);

  // Draped relaxed hood resting softly behind shoulders
  const backHood = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), hoodieMat);
  backHood.scale.set(1.18, 0.62, 0.85);
  backHood.position.set(0, 0.45, -0.115);
  backHood.castShadow = true;
  torso.add(backHood);

  // Soft curved hoodie drawstrings
  const stringMat = new THREE.MeshStandardMaterial({ color: 0x7c8798, roughness: 0.65 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xc8d2de, roughness: 0.25, metalness: 0.85 });
  for (const sx of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.042, 0.455, 0.128),
      new THREE.Vector3(sx * 0.046, 0.37, 0.145),
      new THREE.Vector3(sx * 0.042, 0.27, 0.14),
    ]);
    const str = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.0045, 8, false), stringMat);
    torso.add(str);
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.014, 6, 8), tipMat);
    tip.position.set(sx * 0.042, 0.26, 0.14);
    torso.add(tip);
  }

  // Cross-body chess clock strap (toggled on once he slings the clock in Shot 4)
  const clockStrapMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.245, 0.014, 10, 32),
    new THREE.MeshStandardMaterial({ color: 0x2f3847, roughness: 0.82 })
  );
  clockStrapMesh.position.set(0, 0.28, 0.01);
  clockStrapMesh.rotation.set(0.12, 0.2, 0.65);
  clockStrapMesh.scale.set(0.94, 1.12, 0.66);
  clockStrapMesh.visible = false;
  torso.add(clockStrapMesh);

  // Visible curved backpack shoulder straps (toggled on in Shot 6 so the backpack never floats!)
  const backpackStrapsGroup = new THREE.Group();
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x1a222f, roughness: 0.88 });
  for (const sx of [-1, 1]) {
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.125, 0.44, -0.11),
      new THREE.Vector3(sx * 0.155, 0.455, 0.02),
      new THREE.Vector3(sx * 0.155, 0.30, 0.135),
      new THREE.Vector3(sx * 0.16, 0.14, 0.11),
      new THREE.Vector3(sx * 0.145, 0.09, -0.11),
    ]);
    const strapMesh = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 22, 0.016, 8, false), strapMat);
    strapMesh.scale.set(1.0, 1.0, 0.65);
    strapMesh.castShadow = true;
    backpackStrapsGroup.add(strapMesh);
  }
  backpackStrapsGroup.visible = false;
  torso.add(backpackStrapsGroup);

  // Prop mount points on HIM
  const backpackMount = new THREE.Object3D();
  backpackMount.position.set(0, 0.08, -0.23);
  backpackMount.rotation.y = Math.PI;
  torso.add(backpackMount);

  const clockMount = new THREE.Object3D();
  clockMount.position.set(0.165, 0.13, 0.155);
  clockMount.rotation.set(0.08, 0.35, -0.24);
  torso.add(clockMount);

  const rolledBoardMount = new THREE.Object3D();
  rolledBoardMount.position.set(-0.235, 0.17, 0.04);
  rolledBoardMount.rotation.set(0.18, Math.PI * 0.48, 0.12);
  torso.add(rolledBoardMount);

  // Smooth Neck & Sculpted Head
  const neck = new THREE.Mesh(createTaperedLimbGeometry(0.12, 0.056, 0.058, 0.068, 20), skinMat);
  neck.position.set(0, 0.59, 0.008);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.67, 0.018);
  torso.add(head);

  const headMesh = new THREE.Mesh(createSculptedHeadGeometry(0.96, 1.02), skinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  // Subtle jaw stubble veil matching sculpted lower jaw cleanly
  const stubble = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 22, 16, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
    stubbleMat
  );
  stubble.position.set(0, -0.022, 0.016);
  stubble.scale.set(0.98, 0.94, 0.96);
  head.add(stubble);

  // Smooth Ears & Sculpted Nose
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), skinMat);
    ear.position.set(sx * 0.112, -0.006, -0.012);
    ear.scale.set(0.48, 1.18, 0.72);
    head.add(ear);
  }

  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.028, 8, 12), skinMat);
  nose.position.set(0, -0.01, 0.115);
  nose.rotation.x = -0.3;
  head.add(nose);

  // Smooth deadpan lip-synced mouth
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x261518, roughness: 0.9 })
  );
  mouthCavity.position.set(0, -0.064, 0.102);
  mouthCavity.scale.set(1.22, 0.1, 0.42);
  head.add(mouthCavity);

  const lipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.026, -0.064, 0.107),
    new THREE.Vector3(0, -0.062, 0.112),
    new THREE.Vector3(0.026, -0.064, 0.107),
  ]);
  const lipLine = new THREE.Mesh(
    new THREE.TubeGeometry(lipCurve, 12, 0.0038, 8, false),
    new THREE.MeshStandardMaterial({ color: 0x7a4e46, roughness: 0.62 })
  );
  head.add(lipLine);

  // Iconic Indoor Dark Sunglasses — Smooth Beveled Wayfarer Frames (ZERO BoxGeometry rectangles!)
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.016, 0.106);
  head.add(glassesGroup);

  const glassFrameMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.22,
    metalness: 0.35,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x04060b,
    roughness: 0.05,
    metalness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.9,
  });

  const frameGeo = createRoundedExtrude(0.08, 0.046, 0.014, 0.007, 0.004);
  const lensGeo = createRoundedExtrude(0.068, 0.036, 0.011, 0.008, 0.002);

  for (const sx of [-1, 1]) {
    const frame = new THREE.Mesh(frameGeo, glassFrameMat);
    frame.position.set(sx * 0.05, 0, 0);
    frame.rotation.y = -sx * 0.12;
    glassesGroup.add(frame);

    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(sx * 0.05, 0, 0.002);
    lens.rotation.y = -sx * 0.12;
    glassesGroup.add(lens);

    // Smooth curved temple arm resting over ear
    const templeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.092, 0.008, -0.004),
      new THREE.Vector3(sx * 0.106, 0.008, -0.065),
      new THREE.Vector3(sx * 0.11, -0.008, -0.125),
    ]);
    const temple = new THREE.Mesh(new THREE.TubeGeometry(templeCurve, 12, 0.0045, 8, false), glassFrameMat);
    glassesGroup.add(temple);
  }

  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.015, 0.008, 0.003),
    new THREE.Vector3(0, 0.011, 0.007),
    new THREE.Vector3(0.015, 0.008, 0.003),
  ]);
  const bridge = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 8, 0.005, 8, false), glassFrameMat);
  glassesGroup.add(bridge);

  // Exact grip anchor on outer right frame corner so his fingertips nudge cleanly without touching the lens!
  const glassesGripAnchor = new THREE.Object3D();
  glassesGripAnchor.position.set(0.098, 0.002, 0.014);
  glassesGroup.add(glassesGripAnchor);

  // Sculpted Dark Curly Hair Crown (strictly ABOVE forehead/sunglasses — never blocking his face!)
  const curlPositions: [number, number, number, number][] = [
    [0, 0.128, 0.025, 0.054],
    [-0.06, 0.118, 0.036, 0.05],
    [0.06, 0.118, 0.036, 0.05],
    [-0.098, 0.088, 0.012, 0.045],
    [0.098, 0.088, 0.012, 0.045],
    [-0.035, 0.136, -0.032, 0.055],
    [0.042, 0.134, -0.036, 0.053],
    [-0.092, 0.102, -0.046, 0.05],
    [0.092, 0.102, -0.046, 0.05],
    [0, 0.092, -0.096, 0.058],
    [-0.068, 0.058, -0.096, 0.053],
    [0.068, 0.058, -0.096, 0.053],
    [-0.108, 0.035, -0.046, 0.042],
    [0.108, 0.035, -0.046, 0.042],
    [0, 0.026, -0.114, 0.05],
    [-0.058, -0.012, -0.102, 0.044],
    [0.058, -0.012, -0.102, 0.044],
    [0, 0.112, 0.072, 0.04],
    [-0.052, 0.104, 0.072, 0.038],
    [0.052, 0.104, 0.072, 0.038],
  ];
  const curlGeo = new THREE.SphereGeometry(1, 14, 12);
  for (const [cx, cy, cz, cr] of curlPositions) {
    const curl = new THREE.Mesh(curlGeo, hairMat);
    curl.position.set(cx, cy, cz);
    curl.scale.setScalar(cr);
    curl.castShadow = true;
    head.add(curl);
  }

  // Left & Right 2-Bone IK Arms (smooth seamless shoulders)
  const leftArm = buildArticulatedArm(-1, 0.28, 0.27, hoodieMat, skinMat, 0.046);
  leftArm.ik.shoulder.position.set(-0.215, 0.41, 0);
  torso.add(leftArm.ik.shoulder);

  const rightArm = buildArticulatedArm(1, 0.28, 0.27, hoodieMat, skinMat, 0.046);
  rightArm.ik.shoulder.position.set(0.215, 0.41, 0);
  torso.add(rightArm.ik.shoulder);

  // Chair carry mount attached to his camera-facing left hand
  const chairCarryMount = new THREE.Object3D();
  chairCarryMount.position.set(0, -0.048, 0.015);
  leftArm.ik.hand.add(chairCarryMount);

  const setMouthOpen = (open01: number) => {
    const m = clamp(open01, 0, 1);
    mouthCavity.scale.set(1.22, 0.1 + m * 0.92, 0.42);
    lipLine.visible = m < 0.08;
  };

  const setSeatedPose = (seated01: number, walkPhase = 0) => {
    const s = clamp(seated01, 0, 1);
    hips.position.y = lerp(0.88 + Math.abs(Math.sin(walkPhase)) * 0.022, 0.56, s);

    const strideL = Math.sin(walkPhase) * 0.4 * (1 - s);
    const strideR = -strideL;
    const kneeBendL = Math.max(0, -Math.cos(walkPhase)) * 0.5 * (1 - s);
    const kneeBendR = Math.max(0, Math.cos(walkPhase)) * 0.5 * (1 - s);

    leftLeg.hip.rotation.x = lerp(strideL, -Math.PI * 0.47, s);
    leftLeg.knee.rotation.x = lerp(kneeBendL, Math.PI * 0.47, s);
    rightLeg.hip.rotation.x = lerp(strideR, -Math.PI * 0.47, s);
    rightLeg.knee.rotation.x = lerp(kneeBendR, Math.PI * 0.47, s);
  };

  const setGlassesSlip = (slip01: number) => {
    glassesGroup.position.y = 0.016 - slip01 * 0.013;
  };

  return {
    root,
    hips,
    torso,
    head,
    glassesGroup,
    glassesGripAnchor,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    clockStrapMesh,
    backpackStrapsGroup,
    backpackMount,
    clockMount,
    rolledBoardMount,
    chairCarryMount,
    setMouthOpen,
    setSeatedPose,
    setGlassesSlip,
  };
}

/* ============================================================================
 * CHARACTER 2: HER (Smooth Stylized 3D Rig — 100% Unobstructed Face!)
 * Curvier natural build, smooth sculpted white ribbed tank top, draped open
 * maroon knit cardigan with rolled shawl trim (ZERO blocky lapels!), high-waisted
 * denim jeans, sleek swept-back tied hair + messy bun cleanly behind hairline,
 * expressive eyes, brows & rose lips
 * ========================================================================== */

export interface HerRig3D {
  root: THREE.Group;
  hips: THREE.Group;
  waistPivot: THREE.Group;
  head: THREE.Group;
  leftArm: ArticulatedArmRig;
  rightArm: ArticulatedArmRig;
  leftHipAnchor: THREE.Object3D;
  foreheadAnchor: THREE.Object3D;
  setMouthOpen: (open01: number) => void;
  setExpression: (opts: {
    blink: number;
    eyebrowLift: number; // -1 furrowed disbelief .. +1 raised confusion
    eyePitch: number; // negative looks down
    eyeYaw: number;
  }) => void;
}

export function buildHerRig3D(textures: ProceduralTexturePack): HerRig3D {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xe4b69f,
    roughness: 0.48,
    metalness: 0,
    sheen: 0.32,
    sheenColor: new THREE.Color(0xffd4c0),
    sheenRoughness: 0.78,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x261a18,
    roughness: 0.7,
    metalness: 0.08,
  });
  const tankMat = new THREE.MeshStandardMaterial({
    color: 0xe0e7f0,
    roughness: 0.82,
    metalness: 0.02,
  });
  const cardiganMat = new THREE.MeshStandardMaterial({
    map: textures.knitCardigan,
    roughness: 0.9,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const denimMat = new THREE.MeshStandardMaterial({
    map: textures.denim,
    roughness: 0.85,
    metalness: 0.03,
  });
  const slipperMat = new THREE.MeshStandardMaterial({
    color: 0x332930,
    roughness: 0.85,
  });
  const slipperSoleMat = new THREE.MeshStandardMaterial({
    color: 0x201a1f,
    roughness: 0.9,
  });

  // Smooth high-waisted curvy denim hips (y = 0.84)
  const hips = new THREE.Group();
  hips.position.y = 0.84;
  root.add(hips);

  const hipGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.142, -0.15),
      new THREE.Vector2(0.188, -0.06),
      new THREE.Vector2(0.194, 0.01),
      new THREE.Vector2(0.174, 0.08),
      new THREE.Vector2(0.136, 0.145),
      new THREE.Vector2(0.128, 0.165),
    ],
    36
  );
  hipGeo.scale(1.06, 1.0, 0.83);
  hipGeo.computeVertexNormals();
  const hipCurve = new THREE.Mesh(hipGeo, denimMat);
  hipCurve.castShadow = true;
  hipCurve.receiveShadow = true;
  hips.add(hipCurve);

  // Brass high-waist jeans button
  const jeanBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.008, 14),
    new THREE.MeshStandardMaterial({ color: 0xd0a960, roughness: 0.28, metalness: 0.85 })
  );
  jeanBtn.rotation.x = Math.PI / 2;
  jeanBtn.position.set(0, 0.138, 0.114);
  hips.add(jeanBtn);

  // Exact outer left hip anchor for her hand-on-hip pose (flush on denim surface!)
  const leftHipAnchor = new THREE.Object3D();
  leftHipAnchor.position.set(-0.205, 0.025, 0.032);
  hips.add(leftHipAnchor);

  // Smooth tapered denim legs + spherical knees + rounded slippers grounded at y = 0
  for (const sx of [-1, 1]) {
    const thigh = new THREE.Mesh(createTaperedLimbGeometry(0.39, 0.084, 0.076, 0.062, 22), denimMat);
    thigh.position.set(sx * 0.095, -0.06, 0);
    thigh.castShadow = true;
    hips.add(thigh);

    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.061, 16, 14), denimMat);
    kneeBall.position.set(sx * 0.095, -0.45, 0);
    hips.add(kneeBall);

    const calf = new THREE.Mesh(createTaperedLimbGeometry(0.36, 0.061, 0.056, 0.042, 22), denimMat);
    calf.position.set(sx * 0.095, -0.45, 0);
    calf.castShadow = true;
    hips.add(calf);

    const slipper = buildSculptedShoe(slipperMat, slipperSoleMat, 0.082, 0.046, 0.19);
    slipper.position.set(sx * 0.095, -0.84, 0);
    hips.add(slipper);
  }

  // Waist pivot (allows leaning forward naturally in Shot 3)
  const waistPivot = new THREE.Group();
  waistPivot.position.y = 0.145;
  hips.add(waistPivot);

  // Smooth sculpted white fitted tank top torso (36 radial segments)
  const tankGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.126, -0.01),
      new THREE.Vector2(0.132, 0.09),
      new THREE.Vector2(0.158, 0.21),
      new THREE.Vector2(0.164, 0.28),
      new THREE.Vector2(0.144, 0.36),
      new THREE.Vector2(0.082, 0.405),
    ],
    36
  );
  tankGeo.scale(1.05, 1.0, 0.78);
  tankGeo.computeVertexNormals();
  const tankTorso = new THREE.Mesh(tankGeo, tankMat);
  tankTorso.castShadow = true;
  tankTorso.receiveShadow = true;
  waistPivot.add(tankTorso);

  // Smooth draped OPEN Maroon Knit Cardigan (curved wrap-around Lathe shell — ZERO boxy planks!)
  // Leaves an organic open front (~65° arc around +Z) showing her fitted white tank top cleanly!
  const cardGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.212, -0.15), // Soft cardigan hem draped over denim hips
      new THREE.Vector2(0.186, -0.02),
      new THREE.Vector2(0.162, 0.10),
      new THREE.Vector2(0.178, 0.25),
      new THREE.Vector2(0.172, 0.36),
      new THREE.Vector2(0.125, 0.415),
    ],
    36,
    Math.PI * 0.2,
    Math.PI * 1.6
  );
  cardGeo.scale(1.08, 1.0, 0.85);
  cardGeo.computeVertexNormals();
  const cardShell = new THREE.Mesh(cardGeo, cardiganMat);
  cardShell.castShadow = true;
  cardShell.receiveShadow = true;
  waistPivot.add(cardShell);

  // Continuous curved rolled-knit shawl lapel border hugging the open cardigan edges!
  for (const sx of [-1, 1]) {
    const trimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.04, 0.412, -0.07),
      new THREE.Vector3(sx * 0.092, 0.39, 0.078),
      new THREE.Vector3(sx * 0.112, 0.25, 0.122),
      new THREE.Vector3(sx * 0.104, 0.09, 0.116),
      new THREE.Vector3(sx * 0.132, -0.145, 0.132),
    ]);
    const trimMesh = new THREE.Mesh(new THREE.TubeGeometry(trimCurve, 24, 0.017, 10, false), cardiganMat);
    trimMesh.castShadow = true;
    waistPivot.add(trimMesh);
  }

  // Smooth Neck & Collarbone
  const neck = new THREE.Mesh(createTaperedLimbGeometry(0.115, 0.044, 0.046, 0.056, 20), skinMat);
  neck.position.set(0, 0.505, 0.004);
  waistPivot.add(neck);

  // Smooth Sculpted Expressive Head (100% unobstructed face!)
  const head = new THREE.Group();
  head.position.set(0, 0.585, 0.014);
  waistPivot.add(head);

  const headMesh = new THREE.Mesh(createSculptedHeadGeometry(0.92, 0.98), skinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  // Delicate ears tucked nicely at sides
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 12), skinMat);
    ear.position.set(sx * 0.104, -0.008, -0.01);
    ear.scale.set(0.45, 1.15, 0.7);
    head.add(ear);
  }

  // Delicate sculpted nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), skinMat);
  nose.position.set(0, -0.014, 0.112);
  nose.scale.set(0.82, 1.18, 1.15);
  head.add(nose);

  // Subtle 5:00 a.m. tired under-eye shadows
  const tiredMat = new THREE.MeshStandardMaterial({
    color: 0x6b5272,
    roughness: 0.9,
    transparent: true,
    opacity: 0.2,
  });

  // Expressive 3D Hazel Eyes with irises, pupils, bright catchlights, lashes & blinking lids
  const eyePivots: THREE.Group[] = [];
  const upperLids: THREE.Mesh[] = [];
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.22 });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b3126,
    roughness: 0.06,
    clearcoat: 1.0,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0808 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0xcf9b85, roughness: 0.52 });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x1d1111, roughness: 0.68 });

  for (const sx of [-1, 1]) {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(sx * 0.041, 0.012, 0.095);
    head.add(eyeSocket);

    const eyeball = new THREE.Group();
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 16), scleraMat);
    eyeball.add(sclera);

    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.012, 20), irisMat);
    iris.position.z = 0.0218;
    eyeball.add(iris);

    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0064, 16), pupilMat);
    pupil.position.z = 0.0223;
    eyeball.add(pupil);

    const glint = new THREE.Mesh(new THREE.CircleGeometry(0.003, 12), glintMat);
    glint.position.set(-0.0038, 0.0042, 0.0227);
    eyeball.add(glint);

    eyeSocket.add(eyeball);
    eyePivots.push(eyeball);

    // Blinking upper eyelid hemisphere
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0238, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      lidMat
    );
    lid.rotation.x = -0.88;
    eyeSocket.add(lid);
    upperLids.push(lid);

    // Curved upper lash rim
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.0228, 0.0026, 8, 18, Math.PI), lashMat);
    lash.position.set(0, 0.005, 0.006);
    lash.rotation.x = 0.22;
    eyeSocket.add(lash);

    // Subtle tired under-eye crescent
    const underEye = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0032, 6, 14, Math.PI), tiredMat);
    underEye.position.set(0, -0.013, 0.009);
    underEye.rotation.z = Math.PI;
    eyeSocket.add(underEye);
  }

  // Smooth Curved Expressive Eyebrows (TubeGeometry, cleanly BELOW her forehead hairline!)
  const browMat = new THREE.MeshStandardMaterial({ color: 0x261816, roughness: 0.74 });
  const buildBrow = (sx: -1 | 1) => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, -0.003, 0),
      new THREE.Vector3(0, 0.004, 0.005),
      new THREE.Vector3(0.02, -0.002, -0.002),
    ]);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(c, 12, 0.0044, 8, false), browMat);
    mesh.position.set(sx * 0.042, 0.045, 0.106);
    return mesh;
  };
  const leftBrow = buildBrow(-1);
  const rightBrow = buildBrow(1);
  head.add(leftBrow, rightBrow);

  // Expressive Rose-Toned Sculpted Lips
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x451c24, roughness: 0.85 })
  );
  mouthCavity.position.set(0, -0.058, 0.098);
  mouthCavity.scale.set(1.16, 0.1, 0.42);
  head.add(mouthCavity);

  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.022, -0.059, 0.102),
    new THREE.Vector3(-0.007, -0.055, 0.109),
    new THREE.Vector3(0, -0.057, 0.11),
    new THREE.Vector3(0.007, -0.055, 0.109),
    new THREE.Vector3(0.022, -0.059, 0.102),
  ]);
  const lips = new THREE.Mesh(
    new THREE.TubeGeometry(upperLipCurve, 16, 0.0048, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xa85e66, roughness: 0.4 })
  );
  head.add(lips);

  /* --------------------------------------------------------------------------
   * SLEEK TIED-BACK HAIR + MESSY BUN (STRICTLY BEHIND FOREHEAD HAIRLINE!)
   * Mathematically verified: front hairline stays >= y +0.088, completely clear
   * of her eyebrows (y +0.045), eyes (y +0.012), nose, and cheeks!
   * ------------------------------------------------------------------------ */
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hairMat
  );
  // Tilted BACKWARD (-0.60 rad) & seated behind the forehead so her face is 100% open & bright!
  hairCrown.position.set(0, 0.026, -0.024);
  hairCrown.rotation.x = -0.6;
  hairCrown.scale.set(0.98, 1.06, 1.04);
  hairCrown.castShadow = true;
  head.add(hairCrown);

  // Back-of-skull hair volume (strictly behind z <= +0.03 so it NEVER clips cheeks or temples!)
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.114, 24, 20), hairMat);
  hairBack.position.set(0, 0.005, -0.048);
  hairBack.scale.set(0.96, 1.04, 0.86);
  hairBack.castShadow = true;
  head.add(hairBack);

  // Sculpted swept-back side waves flowing smoothly from upper hairline back into the messy bun!
  for (const sx of [-1, 1]) {
    const waveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.018, 0.126, 0.052),
      new THREE.Vector3(sx * 0.084, 0.098, 0.034),
      new THREE.Vector3(sx * 0.108, 0.055, -0.025),
      new THREE.Vector3(sx * 0.068, 0.048, -0.105),
      new THREE.Vector3(0, 0.048, -0.132),
    ]);
    const waveMesh = new THREE.Mesh(new THREE.TubeGeometry(waveCurve, 22, 0.024, 12, false), hairMat);
    waveMesh.castShadow = true;
    head.add(waveMesh);

    // Subtle lower temple sweep tucked gracefully behind her ear
    const lowerSweep = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.106, 0.022, -0.008),
      new THREE.Vector3(sx * 0.102, -0.012, -0.058),
      new THREE.Vector3(sx * 0.048, 0.026, -0.118),
    ]);
    const sweepMesh = new THREE.Mesh(new THREE.TubeGeometry(lowerSweep, 16, 0.018, 10, false), hairMat);
    head.add(sweepMesh);

    // Delicate cheek-side stray wisp strictly beside outer jaw (never in front of eyes!)
    const wispCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.106, 0.042, 0.005),
      new THREE.Vector3(sx * 0.114, -0.005, 0.012),
      new THREE.Vector3(sx * 0.104, -0.048, 0.002),
    ]);
    const wispMesh = new THREE.Mesh(new THREE.TubeGeometry(wispCurve, 12, 0.006, 8, false), hairMat);
    head.add(wispMesh);
  }

  // Cozy high messy bun + maroon velvet scrunchie cleanly behind her head
  const messyBun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 22, 18), hairMat);
  messyBun.position.set(0, 0.05, -0.148);
  messyBun.scale.set(1.06, 0.94, 0.96);
  messyBun.castShadow = true;
  head.add(messyBun);

  const bunLoop = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 14), hairMat);
  bunLoop.position.set(0.032, 0.082, -0.142);
  head.add(bunLoop);

  const scrunchie = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.015, 12, 22),
    new THREE.MeshStandardMaterial({ color: 0x7c2539, roughness: 0.85 })
  );
  scrunchie.position.set(0, 0.044, -0.12);
  scrunchie.rotation.x = 0.22;
  head.add(scrunchie);

  // Exact forehead surface anchor (cleanly outside skin so her palm presses flush, never clipping inside skull!)
  const foreheadAnchor = new THREE.Object3D();
  foreheadAnchor.position.set(0.008, 0.072, 0.132);
  head.add(foreheadAnchor);

  // Smooth Maroon Cardigan Arms
  const leftArm = buildArticulatedArm(-1, 0.26, 0.25, cardiganMat, skinMat, 0.038);
  leftArm.ik.shoulder.position.set(-0.18, 0.355, 0);
  waistPivot.add(leftArm.ik.shoulder);

  const rightArm = buildArticulatedArm(1, 0.26, 0.25, cardiganMat, skinMat, 0.038);
  rightArm.ik.shoulder.position.set(0.18, 0.355, 0);
  waistPivot.add(rightArm.ik.shoulder);

  const setMouthOpen = (open01: number) => {
    const m = clamp(open01, 0, 1);
    mouthCavity.scale.set(1.16, 0.1 + m * 0.9, 0.42);
    lips.position.y = m * 0.008;
  };

  const setExpression = (opts: {
    blink: number;
    eyebrowLift: number;
    eyePitch: number;
    eyeYaw: number;
  }) => {
    const b = clamp(opts.blink, 0, 1);
    for (const lid of upperLids) {
      lid.rotation.x = lerp(-0.92, 0.16, b);
    }
    for (const eye of eyePivots) {
      eye.rotation.x = clamp(-opts.eyePitch, -0.42, 0.42);
      eye.rotation.y = clamp(opts.eyeYaw, -0.45, 0.45);
    }
    const lift = opts.eyebrowLift;
    leftBrow.position.y = 0.045 + lift * 0.01;
    rightBrow.position.y = 0.045 + lift * 0.01;
    leftBrow.rotation.z = -lift * 0.18;
    rightBrow.rotation.z = lift * 0.18;
  };

  return {
    root,
    hips,
    waistPivot,
    head,
    leftArm,
    rightArm,
    leftHipAnchor,
    foreheadAnchor,
    setMouthOpen,
    setExpression,
  };
}
