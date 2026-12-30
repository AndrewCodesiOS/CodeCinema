import * as THREE from 'three';
import { clamp, lerp } from '../story/math';
import type { ProceduralTexturePack } from './textures3d';

export const TABLE_TOP_Y = 0.76;
export const TABLE_CENTER_X = -0.35;
export const TABLE_CENTER_Z = 0.22;

export interface KitchenScene3D {
  root: THREE.Group;
  laptop: {
    group: THREE.Group;
    lidPivot: THREE.Group;
    lidGripAnchor: THREE.Object3D;
    screenLight: THREE.PointLight;
    screenMat: THREE.MeshStandardMaterial;
    setOpenAmount: (open01: number) => void;
  };
  backpack: {
    group: THREE.Group;
    zipperPull: THREE.Group;
    zipperGripAnchor: THREE.Object3D;
    spilledClothes: THREE.Group;
    setZipProgress: (zip01: number) => void;
  };
  rolledBoard: {
    group: THREE.Group;
    gripAnchor: THREE.Object3D;
  };
  chessClock: {
    group: THREE.Group;
    gripAnchor: THREE.Object3D;
  };
  foldingChair: {
    group: THREE.Group;
    seatPivot: THREE.Group;
    backLegsPivot: THREE.Group;
    gripAnchor: THREE.Object3D;
    setFoldAmount: (fold01: number) => void;
  };
  door: {
    pivot: THREE.Group;
    knobGripAnchor: THREE.Object3D;
    setOpenAmount: (open01: number) => void;
  };
  coffeeMug: {
    group: THREE.Group;
    steamWisps: THREE.Mesh[];
  };
  microwaveClockMesh: THREE.Mesh;
  dustPoints: THREE.Points;
  updateAtmosphere: (time: number) => void;
}

/**
 * Builds the full stylized 3D 5:00 a.m. kitchen environment, furniture, lighting
 * anchors, and every interactive Chessaos prop with exact 3D hand-grip anchors.
 */
export function buildKitchenSet3D(
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean
): KitchenScene3D {
  const root = new THREE.Group();

  // 1. Kitchen Floor (y = 0) & Walls
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.floorTileAlbedo,
    roughness: 0.48,
    metalness: 0.08,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 8.5), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x162234,
    roughness: 0.88,
    metalness: 0.02,
  });

  // Back wall (z = -1.85), left wall (x = -2.6), right wall (x = 2.65)
  const backWallLeft = new THREE.Mesh(new THREE.BoxGeometry(4.15, 3.4, 0.16), wallMat);
  backWallLeft.position.set(-0.6, 1.7, -1.85);
  backWallLeft.receiveShadow = true;
  root.add(backWallLeft);

  // Header wall above doorway (doorway opening at x: 1.48 .. 2.38, y: 0 .. 2.18)
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.22, 0.16), wallMat);
  doorHeader.position.set(2.05, 2.79, -1.85);
  root.add(doorHeader);

  const backWallFarRight = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.4, 0.16), wallMat);
  backWallFarRight.position.set(2.83, 1.7, -1.85);
  root.add(backWallFarRight);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 7.0), wallMat);
  leftWall.position.set(-2.65, 1.7, 1.4);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  // Dim cool hallway beyond the front door
  const hallMat = new THREE.MeshStandardMaterial({ color: 0x142238, roughness: 0.9 });
  const hallBack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 0.1), hallMat);
  hallBack.position.set(1.92, 1.6, -2.95);
  root.add(hallBack);
  const hallSideL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.2, 1.3), hallMat);
  hallSideL.position.set(1.36, 1.6, -2.4);
  root.add(hallSideL);
  const hallSideR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.2, 1.3), hallMat);
  hallSideR.position.set(2.48, 1.6, -2.4);
  root.add(hallSideR);

  // 2. Subway Tile Backsplash + Lower Kitchen Counter + Upper Cabinets
  const backsplash = new THREE.Mesh(
    new THREE.PlaneGeometry(3.85, 0.72),
    new THREE.MeshStandardMaterial({
      map: textures.subwayTileAlbedo,
      roughness: 0.28,
      metalness: 0.06,
    })
  );
  backsplash.position.set(-0.62, 1.25, -1.76);
  backsplash.receiveShadow = true;
  root.add(backsplash);

  const cabinetMat = new THREE.MeshStandardMaterial({
    color: 0x111a28,
    roughness: 0.65,
    metalness: 0.08,
  });
  const counterTopMat = new THREE.MeshStandardMaterial({
    color: 0x263244,
    roughness: 0.32,
    metalness: 0.12,
  });
  const metalPullMat = new THREE.MeshStandardMaterial({
    color: 0x8ea2ba,
    roughness: 0.28,
    metalness: 0.86,
  });

  // Lower cabinets along back wall up to doorway
  const lowerCab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.86, 0.62), cabinetMat);
  lowerCab.position.set(-0.62, 0.43, -1.46);
  lowerCab.receiveShadow = true;
  lowerCab.castShadow = true;
  root.add(lowerCab);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.055, 0.68), counterTopMat);
  counterTop.position.set(-0.62, 0.885, -1.44);
  counterTop.receiveShadow = true;
  root.add(counterTop);

  // Upper cabinets (right of window)
  const upperCab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.82, 0.38), cabinetMat);
  upperCab.position.set(0.32, 2.06, -1.58);
  upperCab.castShadow = true;
  upperCab.receiveShadow = true;
  root.add(upperCab);

  for (const px of [-0.15, 0.12, 0.48, 0.75]) {
    const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 8), metalPullMat);
    pull.position.set(px, 1.82, -1.37);
    root.add(pull);
  }

  // Microwave on counter with glowing teal "5:00" LED clock
  const microwaveGroup = new THREE.Group();
  microwaveGroup.position.set(0.68, 0.91, -1.44);
  const mwBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.31, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x0f1520, roughness: 0.42, metalness: 0.35 })
  );
  mwBody.position.y = 0.155;
  mwBody.castShadow = true;
  microwaveGroup.add(mwBody);

  const mwGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.21),
    new THREE.MeshStandardMaterial({ color: 0x060a10, roughness: 0.1, metalness: 0.5 })
  );
  mwGlass.position.set(-0.07, 0.16, 0.182);
  microwaveGroup.add(mwGlass);

  const mwClockMat = new THREE.MeshStandardMaterial({
    map: textures.microwaveClockOn,
    emissive: new THREE.Color(0x5eecc2),
    emissiveMap: textures.microwaveClockOn,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const microwaveClockMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.055), mwClockMat);
  microwaveClockMesh.position.set(0.175, 0.22, 0.183);
  microwaveGroup.add(microwaveClockMesh);
  root.add(microwaveGroup);

  // 3. Tall Pre-Dawn Kitchen Window (back-left wall) + Venetian Blinds + Potted Plant
  const winGroup = new THREE.Group();
  winGroup.position.set(-1.58, 1.92, -1.75);

  const skyPane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.38),
    new THREE.MeshBasicMaterial({ map: textures.windowSky })
  );
  winGroup.add(skyPane);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x162233, roughness: 0.55 });
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.1), frameMat);
  frameTop.position.set(0, 0.72, 0.03);
  const frameBot = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 0.16), frameMat);
  frameBot.position.set(0, -0.72, 0.06);
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.48, 0.1), frameMat);
  frameL.position.set(-0.62, 0, 0.03);
  const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.48, 0.1), frameMat);
  frameR.position.set(0.62, 0, 0.03);
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.38, 0.05), frameMat);
  mullionV.position.set(0, 0, 0.025);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.035, 0.05), frameMat);
  mullionH.position.set(0, -0.05, 0.025);
  winGroup.add(frameTop, frameBot, frameL, frameR, mullionV, mullionH);

  // Pulled-up Venetian blind slats
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x1f2f46, roughness: 0.5 });
  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.018, 0.035), slatMat);
    slat.position.set(0, 0.62 - i * 0.042, 0.045);
    slat.rotation.x = 0.25;
    winGroup.add(slat);
  }

  // Potted plant sitting on windowsill
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.048, 0.12, 14),
    new THREE.MeshStandardMaterial({ color: 0x3b2626, roughness: 0.85 })
  );
  pot.position.set(-0.34, -0.62, 0.08);
  winGroup.add(pot);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1b3a34, roughness: 0.65 });
  for (let l = 0; l < 5; l++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), leafMat);
    const a = (l / 5) * Math.PI * 2;
    leaf.position.set(-0.34 + Math.cos(a) * 0.048, -0.52 + (l % 2) * 0.035, 0.08 + Math.sin(a) * 0.045);
    leaf.scale.set(1.2, 0.55, 0.8);
    winGroup.add(leaf);
  }

  // Subtle volumetric pre-dawn blue window light beam
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x6ea6e8,
    transparent: true,
    opacity: isSoftwareGl ? 0.055 : 0.065,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.6, 20, 1, true), beamMat);
  beam.position.set(0.45, -0.85, 1.45);
  beam.rotation.set(0.68, 0, -0.22);
  winGroup.add(beam);
  root.add(winGroup);

  // Unlit matte-black hanging pendant lamp above the wooden table
  const pendantGroup = new THREE.Group();
  pendantGroup.position.set(TABLE_CENTER_X, 2.38, TABLE_CENTER_Z);
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0x12161e, roughness: 0.8 })
  );
  cord.position.y = 0.45;
  const shade = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, 0.2),
        new THREE.Vector2(0.08, 0.17),
        new THREE.Vector2(0.18, 0.05),
        new THREE.Vector2(0.22, 0),
      ],
      24
    ),
    new THREE.MeshStandardMaterial({
      color: 0x161c26,
      roughness: 0.42,
      metalness: 0.35,
      side: THREE.DoubleSide,
    })
  );
  pendantGroup.add(cord, shade);
  root.add(pendantGroup);

  // 4. Hinged Front Doorway (right back wall: x = 1.48 .. 2.38, z = -1.85)
  const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x1b293d, roughness: 0.65 });
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.22, 0.2), doorFrameMat);
  jambL.position.set(1.48, 1.11, -1.85);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.22, 0.2), doorFrameMat);
  jambR.position.set(2.38, 1.11, -1.85);
  const jambT = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.2), doorFrameMat);
  jambT.position.set(1.93, 2.2, -1.85);
  root.add(jambL, jambR, jambT);

  // Door pivots around right hinge edge (x = 2.34, z = -1.85), swings outward into hallway (-Z)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(2.34, 0, -1.85);

  const doorLeafMat = new THREE.MeshStandardMaterial({ color: 0x1a2638, roughness: 0.6 });
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.16, 0.055), doorLeafMat);
  doorLeaf.position.set(-0.42, 1.08, 0);
  doorLeaf.castShadow = true;
  doorLeaf.receiveShadow = true;
  doorPivot.add(doorLeaf);

  // Recessed molded panels on front face of door
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x141f2f, roughness: 0.68 });
  const topPanel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.014), panelMat);
  topPanel.position.set(-0.42, 1.56, 0.03);
  const botPanel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.82, 0.014), panelMat);
  botPanel.position.set(-0.42, 0.62, 0.03);
  doorPivot.add(topPanel, botPanel);

  // Brass doorknob + deadbolt + exact 3D hand grip anchor!
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4ae68,
    roughness: 0.24,
    metalness: 0.88,
  });
  const knobPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 16), brassMat);
  knobPlate.rotation.x = Math.PI / 2;
  knobPlate.position.set(-0.74, 0.98, 0.032);
  const knobStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.045, 12), brassMat);
  knobStem.rotation.x = Math.PI / 2;
  knobStem.position.set(-0.74, 0.98, 0.055);
  const knobBall = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), brassMat);
  knobBall.position.set(-0.74, 0.98, 0.082);
  const deadbolt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 14), brassMat);
  deadbolt.rotation.x = Math.PI / 2;
  deadbolt.position.set(-0.74, 1.12, 0.036);
  doorPivot.add(knobPlate, knobStem, knobBall, deadbolt);

  const knobGripAnchor = new THREE.Object3D();
  knobGripAnchor.position.set(-0.74, 0.98, 0.09);
  doorPivot.add(knobGripAnchor);
  root.add(doorPivot);

  // 5. Walnut Wooden Kitchen Table (offset slightly left so x > 0.45 is wide open walkway!)
  const tableGroup = new THREE.Group();
  tableGroup.position.set(TABLE_CENTER_X, 0, TABLE_CENTER_Z);

  const tableMat = new THREE.MeshStandardMaterial({
    map: textures.walnutAlbedo,
    roughnessMap: textures.walnutRoughness,
    roughness: 0.62,
    metalness: 0.04,
  });
  const tableApronMat = new THREE.MeshStandardMaterial({
    color: 0x322017,
    roughness: 0.7,
    metalness: 0.03,
  });

  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.052, 0.88), tableMat);
  tableTop.position.y = TABLE_TOP_Y - 0.026;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  tableGroup.add(tableTop);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.075, 0.74), tableApronMat);
  apron.position.y = TABLE_TOP_Y - 0.085;
  apron.castShadow = true;
  tableGroup.add(apron);

  const legOffsets: [number, number][] = [
    [-0.65, -0.34],
    [0.65, -0.34],
    [-0.65, 0.34],
    [0.65, 0.34],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.062, TABLE_TOP_Y - 0.05, 0.062), tableApronMat);
    leg.position.set(lx, (TABLE_TOP_Y - 0.05) * 0.5, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    tableGroup.add(leg);
  }
  root.add(tableGroup);

  // 6. PROP: Ceramic Coffee Mug with subtle Chessaos emblem + rising steam
  const mugGroup = new THREE.Group();
  mugGroup.position.set(TABLE_CENTER_X - 0.54, TABLE_TOP_Y, TABLE_CENTER_Z + 0.14);

  const mugCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.04, 0.105, 22),
    new THREE.MeshStandardMaterial({
      map: textures.mugWrap,
      roughness: 0.25,
      metalness: 0.05,
    })
  );
  mugCyl.position.y = 0.0525;
  mugCyl.rotation.y = Math.PI * 0.12;
  mugCyl.castShadow = true;
  mugGroup.add(mugCyl);

  const mugCoffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.039, 20),
    new THREE.MeshStandardMaterial({ color: 0x1e110a, roughness: 0.1, metalness: 0.1 })
  );
  mugCoffee.rotation.x = -Math.PI / 2;
  mugCoffee.position.y = 0.098;
  mugGroup.add(mugCoffee);

  const mugHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.007, 10, 18, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x9aa8b8, roughness: 0.28 })
  );
  mugHandle.position.set(-0.044, 0.054, 0);
  mugHandle.rotation.z = Math.PI * 0.5;
  mugGroup.add(mugHandle);

  const steamWisps: THREE.Mesh[] = [];
  const steamGeo = new THREE.SphereGeometry(0.018, 8, 8);
  for (let i = 0; i < 4; i++) {
    const sm = new THREE.Mesh(
      steamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xcfe2f8,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      })
    );
    sm.position.set(0, 0.12 + i * 0.05, 0);
    mugGroup.add(sm);
    steamWisps.push(sm);
  }
  root.add(mugGroup);

  // 7. PROP: Brushed Aluminum 3D Laptop with Glowing Chessaos.com Screen & Exact Lid Grip Anchor!
  const laptopGroup = new THREE.Group();
  // Positioned in front of HIM (seated at x = -0.62, z = -0.35 facing +Z/+X)
  laptopGroup.position.set(TABLE_CENTER_X - 0.16, TABLE_TOP_Y, TABLE_CENTER_Z + 0.06);
  laptopGroup.rotation.y = 0.22;

  const aluMat = new THREE.MeshStandardMaterial({
    color: 0x6f7e91,
    roughness: 0.3,
    metalness: 0.82,
  });
  const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.016, 0.24), aluMat);
  laptopBase.position.y = 0.008;
  laptopBase.castShadow = true;
  laptopBase.receiveShadow = true;
  laptopGroup.add(laptopBase);

  const keyRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.31, 0.004, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0x161b22,
      emissive: new THREE.Color(0x28c9aa),
      emissiveIntensity: 0.22,
      roughness: 0.5,
    })
  );
  keyRecess.position.set(0, 0.017, -0.025);
  laptopGroup.add(keyRecess);

  const trackpad = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.003, 0.065),
    new THREE.MeshStandardMaterial({ color: 0x526072, roughness: 0.25, metalness: 0.6 })
  );
  trackpad.position.set(0, 0.0165, 0.068);
  laptopGroup.add(trackpad);

  // Hinged display lid rotating around the rear edge (z = +0.115 in laptop local space, facing -Z toward HIM!)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.015, 0.115);

  const lidBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.23, 0.01), aluMat);
  lidBack.position.set(0, 0.115, 0);
  lidBack.castShadow = true;
  lidPivot.add(lidBack);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.346, 0.218, 0.004),
    new THREE.MeshStandardMaterial({ color: 0x090c10, roughness: 0.35 })
  );
  bezel.position.set(0, 0.115, -0.005);
  lidPivot.add(bezel);

  const screenMat = new THREE.MeshStandardMaterial({
    map: textures.chessaosScreen,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: textures.chessaosScreen,
    emissiveIntensity: 1.35,
    roughness: 0.16,
    metalness: 0.05,
  });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.326, 0.2), screenMat);
  screenMesh.position.set(0, 0.116, -0.008);
  screenMesh.rotation.y = Math.PI; // Faces -Z toward HIM & toward Shot 2 camera!
  lidPivot.add(screenMesh);

  // Exact world-space grip anchor right on the top aluminum bevel of the laptop lid!
  const lidGripAnchor = new THREE.Object3D();
  lidGripAnchor.position.set(0.04, 0.236, 0.008);
  lidPivot.add(lidGripAnchor);

  const screenLight = new THREE.PointLight(0x52e0cc, 1.55, 2.4, 1.8);
  screenLight.position.set(0, 0.15, -0.18);
  lidPivot.add(screenLight);

  laptopGroup.add(lidPivot);
  root.add(laptopGroup);

  const setLaptopOpen = (open01: number) => {
    const p = clamp(open01, 0, 1);
    // 0 = completely flat shut (-Math.PI/2), 1 = open back slightly (~+0.22 rad past vertical)
    lidPivot.rotation.x = lerp(-Math.PI * 0.5, 0.2, p);
    screenMat.emissiveIntensity = p > 0.04 ? lerp(0.15, 1.35, p) : 0;
    screenLight.intensity = p > 0.04 ? 1.55 * p : 0;
  };
  setLaptopOpen(1);

  // 8. PROP: Half-Packed Charcoal Backpack with Spilled Sweater & Animated Brass Zipper Pull!
  const backpackGroup = new THREE.Group();
  backpackGroup.position.set(TABLE_CENTER_X + 0.44, TABLE_TOP_Y, TABLE_CENTER_Z - 0.06);
  backpackGroup.rotation.y = -0.35;

  const bagMat = new THREE.MeshStandardMaterial({
    color: 0x263242,
    roughness: 0.86,
    metalness: 0.04,
  });
  const bagPouchMat = new THREE.MeshStandardMaterial({
    color: 0x1a2330,
    roughness: 0.9,
    metalness: 0.04,
  });

  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.2), bagMat);
  bagBody.position.y = 0.18;
  bagBody.castShadow = true;
  bagBody.receiveShadow = true;
  backpackGroup.add(bagBody);

  // Rounded shoulder cap on top of backpack
  const bagCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.32, 16), bagMat);
  bagCrown.rotation.z = Math.PI / 2;
  bagCrown.position.y = 0.355;
  bagCrown.castShadow = true;
  backpackGroup.add(bagCrown);

  const frontPouch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.07), bagPouchMat);
  frontPouch.position.set(0, 0.11, 0.11);
  frontPouch.castShadow = true;
  backpackGroup.add(frontPouch);

  const topHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.048, 0.012, 8, 16, Math.PI),
    bagPouchMat
  );
  topHandle.position.set(0, 0.44, 0);
  backpackGroup.add(topHandle);

  // Spilled sweater + maroon sock poking out until zipped shut!
  const spilledClothes = new THREE.Group();
  spilledClothes.position.set(0, 0.42, 0.01);
  const sweater = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x748296, roughness: 0.95 })
  );
  sweater.scale.set(1.25, 0.62, 0.9);
  sweater.position.set(-0.04, 0.02, 0);
  const sock = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.028, 0.06, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0x9b4450, roughness: 0.9 })
  );
  sock.position.set(0.075, 0.03, 0.02);
  sock.rotation.z = -0.5;
  spilledClothes.add(sweater, sock);
  backpackGroup.add(spilledClothes);

  // Zipper seam along the TOP CROWN of the backpack (accessible from HIM's side without arm-through-bag clipping!)
  const zipTrack = new THREE.Mesh(
    new THREE.BoxGeometry(0.29, 0.012, 0.016),
    new THREE.MeshStandardMaterial({ color: 0x10151d, roughness: 0.5, metalness: 0.4 })
  );
  zipTrack.position.set(0, 0.456, 0.0);
  backpackGroup.add(zipTrack);

  const zipperPull = new THREE.Group();
  const pullTab = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.012), brassMat);
  pullTab.position.set(0, 0.018, 0);
  zipperPull.add(pullTab);

  const zipperGripAnchor = new THREE.Object3D();
  zipperGripAnchor.position.set(0, 0.032, 0);
  zipperPull.add(zipperGripAnchor);
  backpackGroup.add(zipperPull);
  root.add(backpackGroup);

  const setZipProgress = (zip01: number) => {
    const zp = clamp(zip01, 0, 1);
    const x = lerp(-0.135, 0.135, zp);
    const archY = 0.456 + Math.sin(zp * Math.PI) * 0.014;
    zipperPull.position.set(x, archY, 0.0);
    spilledClothes.scale.set(1, Math.max(0.01, 1 - zp * 1.08), 1);
    spilledClothes.position.y = lerp(0.42, 0.33, zp);
    spilledClothes.visible = zp < 0.92;
  };
  setZipProgress(0);

  // 9. PROP: Rolled-Up Chessaos Monochrome Chaos-Tile Vinyl Chess Board
  const rolledBoardGroup = new THREE.Group();
  const boardMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.36, 20),
    new THREE.MeshStandardMaterial({
      map: textures.rolledBoard,
      roughness: 0.45,
      metalness: 0.04,
    })
  );
  boardMesh.rotation.z = Math.PI / 2;
  boardMesh.castShadow = true;
  rolledBoardGroup.add(boardMesh);

  const cinchBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.041, 0.041, 0.024, 20),
    new THREE.MeshStandardMaterial({ color: 0x10141b, roughness: 0.7 })
  );
  cinchBand.rotation.z = Math.PI / 2;
  rolledBoardGroup.add(cinchBand);

  const boardGripAnchor = new THREE.Object3D();
  boardGripAnchor.position.set(0, 0.02, 0);
  rolledBoardGroup.add(boardGripAnchor);
  rolledBoardGroup.position.set(TABLE_CENTER_X + 0.18, TABLE_TOP_Y + 0.038, TABLE_CENTER_Z + 0.24);
  rolledBoardGroup.rotation.y = 0.26;
  root.add(rolledBoardGroup);

  // 10. PROP: Travel Chess Clock (burgundy-walnut case + twin 5:00 faces + plungers)
  const clockGroup = new THREE.Group();
  const clockBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.17, 0.088, 0.056),
    new THREE.MeshStandardMaterial({ color: 0x3b2320, roughness: 0.42, metalness: 0.15 })
  );
  clockBody.position.y = 0.044;
  clockBody.castShadow = true;
  clockGroup.add(clockBody);

  const lcdMat = new THREE.MeshStandardMaterial({
    color: 0x97baa8,
    emissive: new THREE.Color(0x284035),
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const lcdL = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.042), lcdMat);
  lcdL.position.set(-0.04, 0.048, 0.029);
  const lcdR = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.042), lcdMat);
  lcdR.position.set(0.04, 0.048, 0.029);
  clockGroup.add(lcdL, lcdR);

  const plungerMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, roughness: 0.3, metalness: 0.6 });
  const plungL = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.022), plungerMat);
  plungL.position.set(-0.04, 0.095, 0);
  const plungR = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.01, 0.022), plungerMat);
  plungR.position.set(0.04, 0.092, 0);
  clockGroup.add(plungL, plungR);

  const clockGripAnchor = new THREE.Object3D();
  clockGripAnchor.position.set(0, 0.08, 0);
  clockGroup.add(clockGripAnchor);
  clockGroup.position.set(TABLE_CENTER_X + 0.56, TABLE_TOP_Y, TABLE_CENTER_Z + 0.22);
  clockGroup.rotation.y = -0.3;
  root.add(clockGroup);

  // 11. PROP: Folding Tubular Steel Kitchen Chair (truly folds flat + exact rail grip anchor!)
  const chairGroup = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x627388,
    roughness: 0.35,
    metalness: 0.78,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x222a38,
    roughness: 0.75,
    metalness: 0.05,
  });

  // Front legs + backrest vertical rails (main frame)
  for (const sx of [-0.19, 0.19]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.9, 10), steelMat);
    rail.position.set(sx, 0.45, -0.18);
    rail.rotation.x = -0.08;
    rail.castShadow = true;
    chairGroup.add(rail);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 10), steelMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 0.89, -0.215);
  chairGroup.add(topBar);

  const backrestPad = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.028), padMat);
  backrestPad.position.set(0, 0.77, -0.205);
  backrestPad.rotation.x = -0.08;
  backrestPad.castShadow = true;
  chairGroup.add(backrestPad);

  // Folding back legs pivot
  const backLegsPivot = new THREE.Group();
  backLegsPivot.position.set(0, 0.46, -0.16);
  for (const sx of [-0.18, 0.18]) {
    const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.56, 10), steelMat);
    bLeg.position.set(sx, -0.23, 0.16);
    bLeg.rotation.x = -0.58;
    bLeg.castShadow = true;
    backLegsPivot.add(bLeg);
  }
  const crossBrace = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 8), steelMat);
  crossBrace.rotation.z = Math.PI / 2;
  crossBrace.position.set(0, -0.26, 0.18);
  backLegsPivot.add(crossBrace);
  chairGroup.add(backLegsPivot);

  // Hinged seat pad pivot
  const seatPivot = new THREE.Group();
  seatPivot.position.set(0, 0.46, -0.15);
  const seatPad = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.036, 0.38), padMat);
  seatPad.position.set(0, 0, 0.19);
  seatPad.castShadow = true;
  seatPad.receiveShadow = true;
  seatPivot.add(seatPad);
  chairGroup.add(seatPivot);

  // Exact grip anchor right on the center of the top steel backrest rail!
  const chairGripAnchor = new THREE.Object3D();
  chairGripAnchor.position.set(0.0, 0.9, -0.215);
  chairGroup.add(chairGripAnchor);
  root.add(chairGroup);

  const setChairFold = (fold01: number) => {
    const f = clamp(fold01, 0, 1);
    seatPivot.rotation.x = lerp(0, -Math.PI * 0.47, f);
    backLegsPivot.rotation.x = lerp(0, 0.56, f);
  };
  setChairFold(0);

  // 12. Floating 5:00 a.m. Dust Motes in Window Light Beam
  const dustCount = 48;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const rx = -2.0 + Math.random() * 2.8;
    const ry = 0.65 + Math.random() * 1.9;
    const rz = -1.4 + Math.random() * 2.4;
    dustPositions[i * 3] = rx;
    dustPositions[i * 3 + 1] = ry;
    dustPositions[i * 3 + 2] = rz;
    dustSeeds[i * 3] = rx;
    dustSeeds[i * 3 + 1] = ry;
    dustSeeds[i * 3 + 2] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xaad4ff,
    size: 0.018,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  root.add(dustPoints);

  const setDoorOpen = (open01: number) => {
    const p = clamp(open01, 0, 1);
    // Swings cleanly outward into hallway (-Z)
    doorPivot.rotation.y = lerp(0, -1.32, p);
  };

  let lastBlinkOn = true;
  const updateAtmosphere = (time: number) => {
    // Blinking 5:00 microwave colon
    const blinkOn = Math.floor(time * 2) % 2 === 0;
    if (blinkOn !== lastBlinkOn) {
      lastBlinkOn = blinkOn;
      mwClockMat.map = blinkOn ? textures.microwaveClockOn : textures.microwaveClockOff;
      mwClockMat.emissiveMap = mwClockMat.map;
      mwClockMat.needsUpdate = true;
    }

    // Gentle rising coffee steam
    for (let i = 0; i < steamWisps.length; i++) {
      const p = (time * 0.28 + i * 0.25) % 1;
      const sm = steamWisps[i];
      sm.position.set(
        Math.sin(time * 1.8 + i * 2.1) * 0.016,
        0.11 + p * 0.16,
        Math.cos(time * 1.5 + i) * 0.012
      );
      const s = 0.6 + p * 1.1;
      sm.scale.set(s, s * 1.25, s);
      (sm.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.16;
    }

    // Drifting dust motes
    const posAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < dustCount; i++) {
      const bx = dustSeeds[i * 3];
      const by = dustSeeds[i * 3 + 1];
      const ph = dustSeeds[i * 3 + 2];
      posAttr.setXYZ(
        i,
        bx + Math.sin(time * 0.35 + ph) * 0.08,
        by + Math.cos(time * 0.28 + ph * 1.3) * 0.06,
        posAttr.getZ(i)
      );
    }
    posAttr.needsUpdate = true;
  };

  return {
    root,
    laptop: {
      group: laptopGroup,
      lidPivot,
      lidGripAnchor,
      screenLight,
      screenMat,
      setOpenAmount: setLaptopOpen,
    },
    backpack: {
      group: backpackGroup,
      zipperPull,
      zipperGripAnchor,
      spilledClothes,
      setZipProgress,
    },
    rolledBoard: {
      group: rolledBoardGroup,
      gripAnchor: boardGripAnchor,
    },
    chessClock: {
      group: clockGroup,
      gripAnchor: clockGripAnchor,
    },
    foldingChair: {
      group: chairGroup,
      seatPivot,
      backLegsPivot,
      gripAnchor: chairGripAnchor,
      setFoldAmount: setChairFold,
    },
    door: {
      pivot: doorPivot,
      knobGripAnchor,
      setOpenAmount: setDoorOpen,
    },
    coffeeMug: {
      group: mugGroup,
      steamWisps,
    },
    microwaveClockMesh,
    dustPoints,
    updateAtmosphere,
  };
}
