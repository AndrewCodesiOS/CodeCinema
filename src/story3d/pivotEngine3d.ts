import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  getSpeechMouthOpen,
  lerp,
  roundRectPath,
  smoothstep,
} from '../story/math';
import {
  getActiveDialogue,
  getShotAtTime,
  SHORT_DURATION,
  type PivotRenderOptions,
} from '../story/types';
import { buildHerRig3D, buildHimRig3D, type HerRig3D, type HimRig3D } from './characters3d';
import { solveTwoBoneArmIK } from './ik';
import {
  buildKitchenSet3D,
  TABLE_CENTER_X,
  TABLE_CENTER_Z,
  TABLE_TOP_Y,
  type KitchenScene3D,
} from './kitchenSet3d';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures3d';

export const CANVAS_W = 540;
export const CANVAS_H = 960;

// Module-scope zero-allocation scratch math objects for the 60fps render loop
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vTarget = new THREE.Vector3();
const _vPole = new THREE.Vector3();
const _vCamPos = new THREE.Vector3();
const _vCamLook = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qHand = new THREE.Quaternion();
const _eTmp = new THREE.Euler();

// Canonical resting tabletop transforms (with TABLE_CENTER_Z = 0.22 -> table back edge z = -0.22)
const LAPTOP_REST_POS = new THREE.Vector3(TABLE_CENTER_X - 0.16, TABLE_TOP_Y, TABLE_CENTER_Z - 0.03);
const LAPTOP_REST_ROT_Y = 0.2;

const BACKPACK_REST_POS = new THREE.Vector3(TABLE_CENTER_X + 0.31, TABLE_TOP_Y, TABLE_CENTER_Z - 0.13);
const BACKPACK_REST_ROT_Y = -0.36;

const CLOCK_REST_POS = new THREE.Vector3(TABLE_CENTER_X + 0.42, TABLE_TOP_Y, TABLE_CENTER_Z + 0.04);
const CLOCK_REST_ROT_Y = -0.28;

const BOARD_REST_POS = new THREE.Vector3(TABLE_CENTER_X - 0.48, TABLE_TOP_Y + 0.038, TABLE_CENTER_Z - 0.08);
const BOARD_REST_ROT_Y = 0.24;

// Seated HIM & folding chair tucked cleanly under table back edge (-0.22)
const CHAIR_REST_POS = new THREE.Vector3(-0.54, 0, -0.3);
const CHAIR_REST_ROT_Y = 0.14;

const HIM_SEATED_POS = new THREE.Vector3(-0.54, 0, -0.3);
const HIM_SEATED_ROT_Y = 0.14;

// HER standing cleanly in front of back counter (z = -1.10) leaving a generous 0.72m corridor behind table!
const HER_STAND_POS = new THREE.Vector3(0.24, 0, -0.94);

// Smooth collision-free walking curve around HER (z = -0.94) AND behind/past the table (x <= 0.41, z >= -0.22)
const HIM_WALK_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.14, 0, -0.46), // Standing cleanly right of chair, clear of table & HER
  new THREE.Vector3(0.28, 0, -0.48), // Passes 0.46m in front of HER & 0.26m behind table!
  new THREE.Vector3(0.9, 0, -0.62), // Clears table right corner (+0.41) with 0.49m margin!
  new THREE.Vector3(1.52, 0, -1.04), // Curves smoothly into open front doorway zone
  new THREE.Vector3(1.78, 0, -1.36), // Arrives naturally at front doorway knob reach
]);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class PivotFilmEngine3D {
  public readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly textures: ProceduralTexturePack;
  private readonly kitchen: KitchenScene3D;
  private readonly him: HimRig3D;
  private readonly her: HerRig3D;
  private readonly heroFillLight: THREE.PointLight;
  private disposed = false;

  constructor() {
    this.isSoftwareGl = detectSoftwareWebGL();
    const glCanvas = document.createElement('canvas');

    this.renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: false,
    });

    // 1080×1920 crisp native output on GPU; 540×960 smooth pacing on software WebGL
    const renderW = this.isSoftwareGl ? CANVAS_W : CANVAS_W * 2;
    const renderH = this.isSoftwareGl ? CANVAS_H : CANVAS_H * 2;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(renderW, renderH, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Moody 5:00 a.m. pre-dawn apartment atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070d18);
    this.scene.fog = new THREE.FogExp2(0x070d18, 0.05);

    // PMREM RoomEnvironment for believable reflections on clearcoat lenses, aluminum, brass & ceramic
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.56;
    roomEnv.dispose();
    pmrem.dispose();

    // 9:16 Vertical Cinema Camera
    this.camera = new THREE.PerspectiveCamera(44, CANVAS_W / CANVAS_H, 0.08, 28);
    this.camera.updateProjectionMatrix();

    // Warm/Cool 5:00 a.m. 3-Point Cinema Lighting Rig (1 crisp shadow caster)
    const hemi = new THREE.HemisphereLight(0x5b89c9, 0x2b1f1a, 0.88);
    this.scene.add(hemi);

    const windowKey = new THREE.DirectionalLight(0x8bc2fa, 2.35);
    windowKey.position.set(-2.55, 2.75, -1.55);
    windowKey.target.position.set(-0.2, 0.82, 0.05);
    windowKey.castShadow = !this.isSoftwareGl;
    windowKey.shadow.mapSize.set(1024, 1024);
    windowKey.shadow.camera.near = 0.4;
    windowKey.shadow.camera.far = 9.0;
    windowKey.shadow.camera.left = -3.4;
    windowKey.shadow.camera.right = 3.4;
    windowKey.shadow.camera.top = 2.8;
    windowKey.shadow.camera.bottom = -2.2;
    windowKey.shadow.bias = -0.0005;
    windowKey.shadow.normalBias = 0.022;
    this.scene.add(windowKey, windowKey.target);

    // Warm hallway/back-right rim for stylized rim highlights on hair, cardigan & hoodie
    const warmRim = new THREE.DirectionalLight(0xffcea0, 0.94);
    warmRim.position.set(2.35, 2.35, 1.85);
    warmRim.target.position.set(-0.25, 1.05, -0.45);
    this.scene.add(warmRim, warmRim.target);

    // Soft sculpted character face fill (tracks active hero gently per shot)
    this.heroFillLight = new THREE.PointLight(0xdceaff, 0.78, 5.0, 1.5);
    this.heroFillLight.position.set(0.15, 1.55, 0.65);
    this.scene.add(this.heroFillLight);

    // Procedural PBR Textures + 3D Kitchen Set + Smooth Sculpted Characters
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTexturePack(this.isSoftwareGl ? 1 : maxAniso);
    this.kitchen = buildKitchenSet3D(this.textures, this.isSoftwareGl);
    this.scene.add(this.kitchen.root);

    this.him = buildHimRig3D(this.textures);
    this.scene.add(this.him.root);

    this.her = buildHerRig3D(this.textures);
    this.scene.add(this.her.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  /**
   * Schedules the next render frame cleanly: native rAF on GPU, and WebGL2 fenceSync
   * `afterDraw` pacing on software WebGL so the main thread never starves.
   */
  public scheduleNextFrame(cb: () => void): () => void {
    if (!this.isSoftwareGl) {
      const id = requestAnimationFrame(cb);
      return () => cancelAnimationFrame(id);
    }

    let cancelled = false;
    let timerId = 0;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (sync) gl.flush();

    const poll = () => {
      if (cancelled) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        timerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        timerId = window.setTimeout(() => {
          if (!cancelled) cb();
        }, 80);
      }
    };
    timerId = window.setTimeout(poll, 5);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }

  public render(ctx: CanvasRenderingContext2D, opts: PivotRenderOptions): void {
    if (this.disposed) return;

    const {
      time,
      captionsOn,
      safeZones,
      liveVoiceLevel = 0,
      liveVoiceSpeaker = null,
      hasRealVoiceTrack = false,
    } = opts;

    const t = clamp(time, 0, SHORT_DURATION);
    const shot = getShotAtTime(t);
    const dialogue = getActiveDialogue(t);

    // Real waveform-driven lip-sync (no ghost flapping when AI or custom voice finishes)
    const herSpeaking = dialogue?.speaker === 'HER';
    const himSpeaking = dialogue?.speaker === 'HIM';
    const herMouth =
      liveVoiceSpeaker === 'HER'
        ? clamp(liveVoiceLevel * 1.15, 0, 1)
        : hasRealVoiceTrack
          ? 0
          : getSpeechMouthOpen(t, herSpeaking);
    const himMouth =
      liveVoiceSpeaker === 'HIM'
        ? clamp(liveVoiceLevel * 1.15, 0, 1)
        : hasRealVoiceTrack
          ? 0
          : getSpeechMouthOpen(t, himSpeaking);

    // 1. Update full 3D choreography, collision-free motion, and exact hand-surface IK
    this.updateSceneAtTime(t, shot.id, herMouth, himMouth);

    // 2. Render 3D scene via Three.js WebGLRenderer
    this.renderer.render(this.scene, this.camera);

    // 3. Composite crisp 3D frame onto 1080×1920 2D output canvas (enables captions + video export)
    ctx.save();
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.drawImage(this.renderer.domElement, 0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();

    // 4. Subtle 5:00 a.m. cinematic radial lens vignette
    const vig = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.46,
      205,
      CANVAS_W * 0.5,
      CANVAS_H * 0.5,
      590
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.76, 'rgba(5, 8, 15, 0.2)');
    vig.addColorStop(1, 'rgba(4, 6, 12, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 5. Crisp burned-in vertical social subtitles
    if (captionsOn && dialogue) {
      this.drawBurnedCaption(
        ctx,
        dialogue.speaker,
        dialogue.text,
        t - dialogue.start,
        dialogue.end - t
      );
    }

    // 6. Optional 9:16 social safe-zone overlay
    if (safeZones) {
      this.drawSafeZoneOverlay(ctx);
    }

    // 7. Smooth fade-in (0:00) and fade-out (0:34.55–0:35.4) — NO title card, NO end-card website!
    let fadeBlack = 0;
    if (t < 0.35) fadeBlack = 1 - t / 0.35;
    if (t > SHORT_DURATION - 0.85) {
      fadeBlack = Math.max(fadeBlack, (t - (SHORT_DURATION - 0.85)) / 0.85);
    }
    if (fadeBlack > 0.01) {
      ctx.fillStyle = `rgba(5, 7, 12, ${clamp(fadeBlack, 0, 1).toFixed(3)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }

  /* ==========================================================================
   * Deterministic, Physics-Grounded 3D Choreography (Zero Clipping / Zero Ghost Motion)
   * ======================================================================== */
  private resetPropsToTable(): void {
    const { kitchen, him, her } = this;

    if (kitchen.laptop.group.parent !== kitchen.root) kitchen.root.add(kitchen.laptop.group);
    kitchen.laptop.group.position.copy(LAPTOP_REST_POS);
    kitchen.laptop.group.rotation.set(0, LAPTOP_REST_ROT_Y, 0);
    kitchen.laptop.group.scale.set(1, 1, 1);

    if (kitchen.backpack.group.parent !== kitchen.root) kitchen.root.add(kitchen.backpack.group);
    kitchen.backpack.group.position.copy(BACKPACK_REST_POS);
    kitchen.backpack.group.rotation.set(0, BACKPACK_REST_ROT_Y, 0);
    kitchen.backpack.group.scale.set(1, 1, 1);

    if (kitchen.chessClock.group.parent !== kitchen.root) kitchen.root.add(kitchen.chessClock.group);
    kitchen.chessClock.group.position.copy(CLOCK_REST_POS);
    kitchen.chessClock.group.rotation.set(0, CLOCK_REST_ROT_Y, 0);
    kitchen.chessClock.group.scale.set(1, 1, 1);

    if (kitchen.rolledBoard.group.parent !== kitchen.root) kitchen.root.add(kitchen.rolledBoard.group);
    kitchen.rolledBoard.group.position.copy(BOARD_REST_POS);
    kitchen.rolledBoard.group.rotation.set(0, BOARD_REST_ROT_Y, 0);
    kitchen.rolledBoard.group.scale.set(1, 1, 1);

    if (kitchen.foldingChair.group.parent !== kitchen.root) kitchen.root.add(kitchen.foldingChair.group);
    kitchen.foldingChair.group.position.copy(CHAIR_REST_POS);
    kitchen.foldingChair.group.rotation.set(0, CHAIR_REST_ROT_Y, 0);
    kitchen.foldingChair.group.scale.set(1, 1, 1);
    kitchen.foldingChair.setFoldAmount(0);

    kitchen.door.setOpenAmount(0);
    him.clockStrapMesh.visible = false;
    him.backpackStrapsGroup.visible = false;
    him.root.visible = true;
    him.torso.rotation.set(0, 0, 0);
    him.head.rotation.set(0, 0, 0);
    him.setGlassesSlip(0);
    him.leftArm.setCurl(0.15);
    him.rightArm.setCurl(0.15);

    her.root.visible = true;
    her.waistPivot.rotation.set(0, 0, 0);
    her.head.rotation.set(0, 0, 0);
    her.leftArm.setCurl(0.25);
    her.rightArm.setCurl(0.15);
  }

  private mountProp(
    prop: THREE.Group,
    mount: THREE.Object3D,
    offset?: [number, number, number],
    rot?: [number, number, number]
  ): void {
    if (prop.parent !== mount) {
      mount.add(prop);
    }
    prop.position.set(offset ? offset[0] : 0, offset ? offset[1] : 0, offset ? offset[2] : 0);
    prop.rotation.set(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0);
  }

  private setCameraFrame(
    px: number,
    py: number,
    pz: number,
    lx: number,
    ly: number,
    lz: number,
    fov: number
  ): void {
    _vCamPos.set(px, py, pz);
    _vCamLook.set(lx, ly, lz);
    this.camera.position.copy(_vCamPos);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(_vCamLook);
  }

  private poseHerHandOnHip(foreheadWeight = 0, time = 0): void {
    const { her } = this;
    her.root.updateMatrixWorld(true);

    // Left hand rests flush on outer denim hip surface (never clips into jeans!)
    her.leftHipAnchor.getWorldPosition(_vTarget);
    _vPole.set(-0.94, -0.1, -0.32).normalize();
    solveTwoBoneArmIK(her.leftArm.ik, _vTarget, {
      poleHintLocal: _vPole,
      gripPullback: 0.044,
    });
    her.leftArm.setCurl(0.42);

    // Right arm relaxes beside her thigh OR rises cleanly via IK until palm rests flush on her forehead!
    _vA.set(0.27, -0.14 + Math.sin(time * 1.4) * 0.008, 0.07);
    her.hips.localToWorld(_vA);

    if (foreheadWeight > 0.001) {
      her.foreheadAnchor.getWorldPosition(_vB);
      _vTarget.lerpVectors(_vA, _vB, foreheadWeight);
      // Graceful outward elbow lift arc so hand never brushes her chest/face on the way up
      _vTarget.x += Math.sin(foreheadWeight * Math.PI) * 0.07;
      _vTarget.z += Math.sin(foreheadWeight * Math.PI) * 0.08;
      _vPole.set(0.75, -0.2, 0.65).normalize();

      // Orient palm relative to her head so inner palm faces her forehead cleanly
      her.head.getWorldQuaternion(_qA);
      _eTmp.set(-0.25, 0.15, 0.25);
      _qHand.setFromEuler(_eTmp).premultiply(_qA);

      solveTwoBoneArmIK(her.rightArm.ik, _vTarget, {
        poleHintLocal: _vPole,
        handWorldQuat: foreheadWeight > 0.45 ? _qHand : undefined,
        gripPullback: 0.042,
      });
      her.rightArm.setCurl(lerp(0.18, 0.06, foreheadWeight));
    } else {
      _vPole.set(0.86, -0.28, -0.44).normalize();
      solveTwoBoneArmIK(her.rightArm.ik, _vA, {
        poleHintLocal: _vPole,
        gripPullback: 0.036,
      });
      her.rightArm.setCurl(0.16);
    }
  }

  private poseHimHandsRestingOnTable(t: number): void {
    const { him } = this;
    him.root.updateMatrixWorld(true);

    // Left hand resting cleanly ON walnut tabletop beside coffee mug (never dipping inside wood!)
    _vTarget.set(TABLE_CENTER_X - 0.36, TABLE_TOP_Y + 0.025, TABLE_CENTER_Z - 0.16);
    _vPole.set(-0.86, -0.15, -0.5).normalize();
    solveTwoBoneArmIK(him.leftArm.ik, _vTarget, {
      poleHintLocal: _vPole,
      gripPullback: 0.042,
      minWorldY: TABLE_TOP_Y + 0.045,
    });
    him.leftArm.setCurl(0.24);

    // Right hand resting cleanly ON aluminum laptop palm rest edge
    _vTarget.set(
      LAPTOP_REST_POS.x + 0.15,
      TABLE_TOP_Y + 0.03 + Math.sin(t * 2.1) * 0.002,
      LAPTOP_REST_POS.z - 0.13
    );
    _vPole.set(0.86, -0.15, -0.5).normalize();
    solveTwoBoneArmIK(him.rightArm.ik, _vTarget, {
      poleHintLocal: _vPole,
      gripPullback: 0.042,
      minWorldY: TABLE_TOP_Y + 0.048,
    });
    him.rightArm.setCurl(0.18);
  }

  private updateSceneAtTime(t: number, shotId: number, herMouth: number, himMouth: number): void {
    const { kitchen, him, her } = this;

    this.resetPropsToTable();
    kitchen.updateAtmosphere(t);

    const breath = Math.sin(t * 1.9) * 0.008;
    him.setMouthOpen(himMouth);
    her.setMouthOpen(herMouth);

    if (shotId === 1) {
      /* ----------------------------------------------------------------------
       * SHOT 1 (0:00 – 0:04.2): Wide 3D 5:00 a.m. Kitchen Establishing Shot
       * -------------------------------------------------------------------- */
      const p = clamp(t / 4.2, 0, 1);

      kitchen.laptop.setOpenAmount(1.0);
      kitchen.backpack.setZipProgress(0.0);

      him.root.position.copy(HIM_SEATED_POS);
      him.root.rotation.set(0, HIM_SEATED_ROT_Y, 0);
      him.setSeatedPose(1);
      him.torso.rotation.x = 0.08 + breath;
      him.head.rotation.set(0.18, 0.05, 0);
      this.poseHimHandsRestingOnTable(t);

      her.root.position.copy(HER_STAND_POS);
      her.root.rotation.set(0, -0.52, 0);
      her.waistPivot.rotation.x = 0.04 + breath * 0.7;
      her.head.rotation.set(0.22, -0.14, 0.02);
      const blink = Math.abs(t - 2.35) < 0.11 ? 1 : 0;
      her.setExpression({ blink, eyebrowLift: -0.22, eyePitch: -0.22, eyeYaw: -0.12 });
      this.poseHerHandOnHip(0, t);

      this.heroFillLight.position.set(0.22, 1.58, 0.75);
      this.heroFillLight.intensity = 0.78;

      this.setCameraFrame(
        lerp(0.32, 0.22, p),
        lerp(1.58, 1.54, p),
        lerp(2.85, 2.65, p),
        -0.16,
        1.04,
        -0.25,
        46
      );
    } else if (shotId === 2) {
      /* ----------------------------------------------------------------------
       * SHOT 2 (0:04.2 – 0:09.0):
       *   2a (4.2–5.85s): Crystal-clear 3D insert of chessaos.com "TOTAL SIGN-UPS: 0"
       *   2b (5.85–9.0s): Low-angle reverse close-up of HIM + physics-true sunglasses nudge!
       * -------------------------------------------------------------------- */
      const localT = t - 4.2;
      kitchen.laptop.setOpenAmount(1.0);
      kitchen.backpack.setZipProgress(0.0);

      her.root.position.copy(HER_STAND_POS);
      her.root.rotation.set(0, -0.52, 0);
      her.setExpression({ blink: 0, eyebrowLift: -0.2, eyePitch: -0.18, eyeYaw: -0.1 });
      this.poseHerHandOnHip(0, t);

      if (localT < 1.65) {
        // BEAT 2a: Unobstructed crisp 3D insert of glowing chessaos.com laptop screen
        const p = clamp(localT / 1.65, 0, 1);
        him.root.visible = false;
        her.root.visible = false;

        this.heroFillLight.position.set(-0.6, 1.2, -0.35);
        this.heroFillLight.intensity = 0.45;

        this.setCameraFrame(
          lerp(-0.67, -0.63, p),
          lerp(1.03, 1.0, p),
          lerp(-0.57, -0.47, p),
          LAPTOP_REST_POS.x + 0.02,
          TABLE_TOP_Y + 0.135,
          LAPTOP_REST_POS.z + 0.13,
          46
        );
      } else {
        // BEAT 2b: Low-angle reverse close-up looking across laptop lid up at HIM's deadpan face
        const subT = localT - 1.65;
        const p = clamp(subT / 3.15, 0, 1);

        him.root.position.copy(HIM_SEATED_POS);
        him.root.rotation.set(0, HIM_SEATED_ROT_Y, 0);
        him.setSeatedPose(1);
        him.torso.rotation.x = 0.08 + breath;
        him.head.rotation.set(0.12, 0.04, 0);

        // STRICT CAUSAL PHYSICS: Hand reaches glasses frame FIRST (0.30->0.88s),
        // ONLY THEN do sunglasses slide up (0.92->1.40s) while fingers stay locked on frame!
        const liftUp = smoothstep(0.3, 0.88, subT);
        const holdEnd = smoothstep(1.52, 2.15, subT);
        const handWeight = liftUp * (1 - holdEnd);
        const nudge = smoothstep(0.92, 1.4, subT);
        him.setGlassesSlip(lerp(0.85, 0.0, nudge));

        him.root.updateMatrixWorld(true);
        // Left hand stays cleanly on table beside mug
        _vTarget.set(TABLE_CENTER_X - 0.36, TABLE_TOP_Y + 0.025, TABLE_CENTER_Z - 0.16);
        _vPole.set(-0.86, -0.15, -0.5).normalize();
        solveTwoBoneArmIK(him.leftArm.ik, _vTarget, {
          poleHintLocal: _vPole,
          gripPullback: 0.042,
          minWorldY: TABLE_TOP_Y + 0.045,
        });
        him.leftArm.setCurl(0.24);

        // Right hand lifts cleanly outward -> pinches outer frame corner -> returns!
        _vA.set(LAPTOP_REST_POS.x + 0.15, TABLE_TOP_Y + 0.032, LAPTOP_REST_POS.z - 0.13);
        him.glassesGripAnchor.getWorldPosition(_vB);
        _vTarget.lerpVectors(_vA, _vB, handWeight);
        // Arc outward in +X/+Z while lifting so forearm never grazes torso or glasses lens
        _vTarget.x += Math.sin(handWeight * Math.PI) * 0.09;
        _vTarget.z += Math.sin(handWeight * Math.PI) * 0.06;
        _vPole.set(0.88, -0.25, 0.4).normalize();
        solveTwoBoneArmIK(him.rightArm.ik, _vTarget, {
          poleHintLocal: _vPole,
          gripPullback: 0.052, // Fingertips pinch outer frame edge without penetrating lens!
          minWorldY: TABLE_TOP_Y + 0.048,
        });
        him.rightArm.setCurl(lerp(0.18, 0.85, handWeight));

        this.heroFillLight.position.set(-0.32, 1.28, 0.32);
        this.heroFillLight.intensity = 0.82;

        this.setCameraFrame(
          lerp(-0.3, -0.35, p),
          lerp(1.08, 1.12, p),
          lerp(0.8, 0.7, p),
          -0.5,
          1.22,
          -0.28,
          42
        );
      }
    } else if (shotId === 3) {
      /* ----------------------------------------------------------------------
       * SHOT 3 (0:09.0 – 0:13.6): Medium Shot on HER Leaning In Slightly
       * -------------------------------------------------------------------- */
      const localT = t - 9.0;
      const p = clamp(localT / 4.6, 0, 1);
      const lean = easeInOutCubic(clamp(localT / 1.4, 0, 1));
      const glanceDown = Math.sin(clamp((localT - 1.1) / 2.2, 0, 1) * Math.PI);
      const blink = Math.abs(localT - 2.6) < 0.11 ? 1 : 0;

      kitchen.laptop.setOpenAmount(1.0);
      kitchen.backpack.setZipProgress(0.0);

      him.root.position.copy(HIM_SEATED_POS);
      him.root.rotation.set(0, HIM_SEATED_ROT_Y, 0);
      him.setSeatedPose(1);
      him.torso.rotation.x = 0.08;
      this.poseHimHandsRestingOnTable(t);

      her.root.position.copy(HER_STAND_POS);
      her.root.rotation.set(0, -0.36, 0);
      her.waistPivot.rotation.x = lean * 0.14 + breath;
      her.head.rotation.set(0.12 + glanceDown * 0.14, -0.05, -0.03);
      her.setExpression({
        blink,
        eyebrowLift: 0.38,
        eyePitch: -0.12 - glanceDown * 0.2,
        eyeYaw: -0.06,
      });
      this.poseHerHandOnHip(0, t);

      this.heroFillLight.position.set(0.05, 1.58, 0.12);
      this.heroFillLight.intensity = 0.96;

      this.setCameraFrame(
        lerp(0.02, 0.07, p),
        lerp(1.42, 1.39, p),
        lerp(0.62, 0.48, p),
        0.23,
        1.34,
        -0.92,
        40
      );
    } else if (shotId === 4) {
      /* ----------------------------------------------------------------------
       * SHOT 4 (0:13.6 – 0:21.8): Dramatic Packing Sequence (STRICT CAUSAL PHYSICS!)
       *   Every prop ONLY moves while HIM's hand is physically gripping its surface!
       *   13.6–15.35s: Right palm lands on top aluminum edge -> pushes laptop flat shut
       *   15.35–17.55s: Right fingers pinch top-ridge brass zipper -> pulls arc shut
       *   17.55–19.35s: Right hand grips travel clock -> lifts smoothly onto chest mount
       *   19.35–21.8s: Left hand grips rolled Chessaos board -> tucks under arm
       * -------------------------------------------------------------------- */
      const localT = t - 13.6;
      const p = clamp(localT / 8.2, 0, 1);

      // Strict causal timing: hand arrives BEFORE prop moves, releases AFTER prop stops!
      const lidCloseP = easeInOutCubic(clamp((localT - 0.52) / 0.86, 0, 1)); // Hand on lid: 0.48..1.42
      const zipP = easeInOutCubic(clamp((localT - 2.18) / 1.36, 0, 1)); // Hand on zipper: 2.15..3.58
      const clockGrabP = clamp((localT - 3.92) / 0.4, 0, 1); // Hand arrives at 4.32
      const clockLiftP = easeInOutCubic(clamp((localT - 4.35) / 1.1, 0, 1)); // Clock moves 4.35..5.45 while held!
      const boardGrabP = clamp((localT - 5.7) / 0.38, 0, 1); // Hand arrives at 6.08
      const boardLiftP = easeInOutCubic(clamp((localT - 6.1) / 0.95, 0, 1)); // Board moves 6.10..7.05 while held!

      kitchen.laptop.setOpenAmount(1 - lidCloseP);
      kitchen.backpack.setZipProgress(zipP);

      him.root.position.copy(HIM_SEATED_POS);
      him.root.rotation.set(0, HIM_SEATED_ROT_Y, 0);
      him.setSeatedPose(1);

      const reachLean =
        smoothstep(0.08, 0.46, localT) * (1 - smoothstep(1.45, 1.85, localT)) * 0.22 +
        smoothstep(1.75, 2.15, localT) * (1 - smoothstep(3.6, 3.95, localT)) * 0.24 +
        smoothstep(3.9, 4.32, localT) * (1 - smoothstep(5.2, 5.75, localT)) * 0.22 +
        smoothstep(5.65, 6.05, localT) * (1 - smoothstep(6.75, 7.25, localT)) * 0.14;

      const torsoYaw =
        smoothstep(1.75, 2.18, localT) * (1 - smoothstep(5.4, 5.9, localT)) * 0.32 -
        smoothstep(5.68, 6.08, localT) * (1 - smoothstep(7.05, 7.55, localT)) * 0.22;

      him.torso.rotation.set(0.08 + reachLean + breath, torsoYaw, 0);
      him.head.rotation.set(0.12 + reachLean * 0.35, torsoYaw * 0.65, 0);

      her.root.position.copy(HER_STAND_POS);
      her.root.rotation.set(0, -0.58, 0);
      her.setExpression({ blink: 0, eyebrowLift: -0.35, eyePitch: -0.22, eyeYaw: -0.15 });
      this.poseHerHandOnHip(0, t);

      him.root.updateMatrixWorld(true);
      kitchen.root.updateMatrixWorld(true);

      // --- RIGHT ARM IK STATE MACHINE ---
      if (localT < 1.82) {
        // BEAT 4.1: Hand reaches top aluminum bevel -> pushes laptop lid flush down -> lifts cleanly off!
        const reachIn = smoothstep(0.05, 0.48, localT);
        const pullBack = smoothstep(1.42, 1.82, localT);
        const w = reachIn * (1 - pullBack);

        _vA.set(LAPTOP_REST_POS.x + 0.15, TABLE_TOP_Y + 0.04, LAPTOP_REST_POS.z - 0.13);
        kitchen.laptop.lidGripAnchor.getWorldPosition(_vB);
        _vB.y += 0.022; // Keep palm flush ABOVE aluminum lid edge — never piercing screen!
        _vTarget.lerpVectors(_vA, _vB, w);
        _vPole.set(0.85, 0.22, -0.45).normalize();
        solveTwoBoneArmIK(him.rightArm.ik, _vTarget, {
          poleHintLocal: _vPole,
          gripPullback: 0.046,
          minWorldY: TABLE_TOP_Y + 0.055,
        });
        him.rightArm.setCurl(lerp(0.18, 0.06, w));
      } else if (localT < 3.92) {
        // BEAT 4.2: Hand reaches top-ridge brass zipper tab -> pulls smoothly across top crown -> releases!
        const reachIn = smoothstep(1.82, 2.15, localT);
        const pullBack = smoothstep(3.58, 3.92, localT);
        const w = reachIn * (1 - pullBack);

        _vA.set(TABLE_CENTER_X + 0.12, TABLE_TOP_Y + 0.28, TABLE_CENTER_Z - 0.22);
        kitchen.backpack.zipperGripAnchor.getWorldPosition(_vB);
        _vB.y += 0.015; // Pinch cleanly from top of ridge without clipping into bag!
        _vTarget.lerpVectors(_vA, _vB, w);
        _vPole.set(0.86, 0.12, -0.48).normalize();
        solveTwoBoneArmIK(him.rightArm.ik, _vTarget, {
          poleHintLocal: _vPole,
          gripPullback: 0.05,
          minWorldY: TABLE_TOP_Y + 0.12,
        });
        him.rightArm.setCurl(lerp(0.2, 0.88, w));
      } else if (localT < 5.95) {
        // BEAT 4.3: Grab travel chess clock off table -> lift cleanly in hand -> settle onto chest mount!
        if (clockLiftP < 0.005) {
          _vA.set(TABLE_CENTER_X + 0.22, TABLE_TOP_Y + 0.28, TABLE_CENTER_Z - 0.16);
          kitchen.chessClock.gripAnchor.getWorldPosition(_vB);
          _vTarget.lerpVectors(_vA, _vB, smoothstep(0, 1, clockGrabP));
          _vPole.set(0.88, 0.08, -0.45).normalize();
          solveTwoBoneArmIK(him.rightArm.ik, _vTarget, {
            poleHintLocal: _vPole,
            gripPullback: 0.048,
            minWorldY: TABLE_TOP_Y + 0.075,
          });
          him.rightArm.setCurl(lerp(0.2, 0.9, clockGrabP));
        } else if (clockLiftP < 0.995) {
          // Continuous smooth world position + quaternion slerp from table to chest mount (zero jump!)
          him.clockMount.getWorldPosition(_vB);
          him.clockMount.getWorldQuaternion(_qB);
          _qA.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, CLOCK_REST_ROT_Y);

          kitchen.chessClock.group.position.lerpVectors(CLOCK_REST_POS, _vB, clockLiftP);
          kitchen.chessClock.group.position.y += Math.sin(clockLiftP * Math.PI) * 0.24;
          kitchen.chessClock.group.quaternion.slerpQuaternions(_qA, _qB, clockLiftP);
          kitchen.chessClock.group.updateMatrixWorld(true);

          kitchen.chessClock.gripAnchor.getWorldPosition(_vTarget);
          _vPole.set(0.9, -0.15, 0.35).normalize();
          solveTwoBoneArmIK(him.rightArm.ik, _vTarget, {
            poleHintLocal: _vPole,
            gripPullback: 0.048,
            minWorldY: TABLE_TOP_Y + 0.07,
          });
          him.rightArm.setCurl(0.92);
          him.clockStrapMesh.visible = clockLiftP > 0.72;
        } else {
          this.mountProp(kitchen.chessClock.group, him.clockMount);
          him.clockStrapMesh.visible = true;
          const relax = smoothstep(5.48, 5.92, localT);
          him.clockMount.getWorldPosition(_vA);
          _vB.set(TABLE_CENTER_X + 0.05, TABLE_TOP_Y + 0.035, TABLE_CENTER_Z - 0.16);
          _vTarget.lerpVectors(_vA, _vB, relax);
          _vPole.set(0.86, -0.2, -0.45).normalize();
          solveTwoBoneArmIK(him.rightArm.ik, _vTarget, {
            poleHintLocal: _vPole,
            gripPullback: 0.044,
            minWorldY: TABLE_TOP_Y + 0.05,
          });
          him.rightArm.setCurl(lerp(0.85, 0.2, relax));
        }
      } else {
        this.mountProp(kitchen.chessClock.group, him.clockMount);
        him.clockStrapMesh.visible = true;
        _vTarget.set(TABLE_CENTER_X + 0.05, TABLE_TOP_Y + 0.035, TABLE_CENTER_Z - 0.16);
        _vPole.set(0.86, -0.2, -0.45).normalize();
        solveTwoBoneArmIK(him.rightArm.ik, _vTarget, {
          poleHintLocal: _vPole,
          gripPullback: 0.044,
          minWorldY: TABLE_TOP_Y + 0.05,
        });
        him.rightArm.setCurl(0.2);
      }

      // --- LEFT ARM IK STATE MACHINE (Beat 4.4: Rolled Chessaos Vinyl Board) ---
      if (localT < 5.7) {
        _vTarget.set(TABLE_CENTER_X - 0.36, TABLE_TOP_Y + 0.028, TABLE_CENTER_Z - 0.16);
        _vPole.set(-0.86, -0.15, -0.5).normalize();
        solveTwoBoneArmIK(him.leftArm.ik, _vTarget, {
          poleHintLocal: _vPole,
          gripPullback: 0.042,
          minWorldY: TABLE_TOP_Y + 0.048,
        });
        him.leftArm.setCurl(0.22);
      } else if (boardLiftP < 0.005) {
        _vA.set(TABLE_CENTER_X - 0.36, TABLE_TOP_Y + 0.028, TABLE_CENTER_Z - 0.16);
        kitchen.rolledBoard.gripAnchor.getWorldPosition(_vB);
        _vB.y += 0.02;
        _vTarget.lerpVectors(_vA, _vB, smoothstep(0, 1, boardGrabP));
        _vPole.set(-0.86, 0.08, -0.48).normalize();
        solveTwoBoneArmIK(him.leftArm.ik, _vTarget, {
          poleHintLocal: _vPole,
          gripPullback: 0.048,
          minWorldY: TABLE_TOP_Y + 0.065,
        });
        him.leftArm.setCurl(lerp(0.22, 0.92, boardGrabP));
      } else if (boardLiftP < 0.995) {
        him.rolledBoardMount.getWorldPosition(_vB);
        him.rolledBoardMount.getWorldQuaternion(_qB);
        _qA.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, BOARD_REST_ROT_Y);

        kitchen.rolledBoard.group.position.lerpVectors(BOARD_REST_POS, _vB, boardLiftP);
        kitchen.rolledBoard.group.position.y += Math.sin(boardLiftP * Math.PI) * 0.15;
        kitchen.rolledBoard.group.quaternion.slerpQuaternions(_qA, _qB, boardLiftP);
        kitchen.rolledBoard.group.updateMatrixWorld(true);

        kitchen.rolledBoard.gripAnchor.getWorldPosition(_vTarget);
        _vPole.set(-0.9, -0.2, 0.35).normalize();
        solveTwoBoneArmIK(him.leftArm.ik, _vTarget, {
          poleHintLocal: _vPole,
          gripPullback: 0.048,
          minWorldY: TABLE_TOP_Y + 0.06,
        });
        him.leftArm.setCurl(0.92);
      } else {
        this.mountProp(kitchen.rolledBoard.group, him.rolledBoardMount);
        him.rolledBoardMount.getWorldPosition(_vTarget);
        _vPole.set(-0.9, -0.3, -0.35).normalize();
        solveTwoBoneArmIK(him.leftArm.ik, _vTarget, {
          poleHintLocal: _vPole,
          gripPullback: 0.048,
        });
        him.leftArm.setCurl(0.88);
      }

      this.heroFillLight.position.set(-0.08, 1.48, 0.72);
      this.heroFillLight.intensity = lerp(0.76, 0.94, lidCloseP);

      this.setCameraFrame(
        lerp(0.28, 0.18, p),
        lerp(1.44, 1.38, p),
        lerp(1.78, 1.62, p),
        -0.36,
        1.0,
        -0.02,
        48
      );
    } else if (shotId === 5) {
      /* ----------------------------------------------------------------------
       * SHOT 5 (0:21.8 – 0:26.5): Telephoto Portrait Close-Up on HER Face
       * 100% unobstructed sleek tied-back hair, bright expressive hazel eyes!
       * -------------------------------------------------------------------- */
      const localT = t - 21.8;
      const p = clamp(localT / 4.7, 0, 1);

      kitchen.laptop.setOpenAmount(0);
      kitchen.backpack.setZipProgress(1);
      him.root.visible = false;

      her.root.position.copy(HER_STAND_POS);
      her.root.rotation.set(0, -0.24, 0);
      her.waistPivot.rotation.x = 0.02 + breath * 0.5;
      her.head.rotation.set(0.03, 0.04, Math.sin(localT * 0.9) * 0.022);

      const blink = Math.abs(localT - 1.85) < 0.14 ? 1 : 0;
      her.setExpression({
        blink,
        eyebrowLift: -0.62,
        eyePitch: -0.02,
        eyeYaw: 0.02,
      });
      this.poseHerHandOnHip(0, t);

      this.heroFillLight.position.set(0.08, 1.62, -0.22);
      this.heroFillLight.intensity = 1.12;

      this.setCameraFrame(
        lerp(0.04, 0.06, p),
        1.54,
        lerp(0.06, -0.04, p),
        0.24,
        1.53,
        -0.94,
        34
      );
    } else {
      /* ----------------------------------------------------------------------
       * SHOT 6 (0:26.5 – 0:35.4): Wide 3D Spatial Exit Choreography (ZERO CLIPPING!)
       *   0.00–0.48s: Stands up cleanly AND steps sideways RIGHT of the chair (never through chair!)
       *   0.48–0.80s: Left hand reaches top steel backrest rail (chairGripAnchor)
       *   0.82–1.20s: Chair folds flat ONLY while hand holds top rail
       *   1.20–1.46s: Smoothly lifts folded chair off floor into left hand carry
       *   1.46–2.68s: Walks curved path BETWEEN table & HER (zero collisions!) to doorway
       *   2.48–3.22s: Right hand grips brass doorknob FIRST, THEN pushes door open outward
       *   3.22–5.88s: Pauses in open doorway, turns head to HER for "Sicilian Defense" line
       *   5.88–6.52s: Steps into hallway while right hand pulls door smoothly shut behind him
       *   6.55–8.90s: HER glances down at empty chair spot & lifts palm flush onto forehead!
       * -------------------------------------------------------------------- */
      const localT = t - 26.5;

      kitchen.laptop.setOpenAmount(0);
      kitchen.backpack.setZipProgress(1);

      const standP = easeInOutCubic(clamp(localT / 0.46, 0, 1));
      const stepClearP = easeInOutCubic(clamp((localT - 0.14) / 0.44, 0, 1));
      const grabChairReach = smoothstep(0.48, 0.78, localT);
      const chairFoldP = easeInOutCubic(clamp((localT - 0.82) / 0.36, 0, 1));
      const chairLiftP = easeInOutCubic(clamp((localT - 1.2) / 0.26, 0, 1));
      const chairCarried = localT >= 1.46;

      const walkP = easeInOutCubic(clamp((localT - 1.46) / 1.24, 0, 1));
      // Strict causal door open: right hand arrives at 2.74 -> door swings 2.78..3.22 while held!
      const knobReachOpen =
        smoothstep(2.46, 2.74, localT) * (1 - smoothstep(3.26, 3.55, localT));
      const doorSwingOpen = easeOutCubic(clamp((localT - 2.78) / 0.44, 0, 1));
      // Strict causal door close: right hand reaches edge at 5.88 -> pulls shut 6.06..6.50 as he steps out!
      const knobReachClose =
        smoothstep(5.82, 6.04, localT) * (1 - smoothstep(6.48, 6.62, localT));
      const doorSwingClose = easeInOutCubic(clamp((localT - 6.06) / 0.44, 0, 1));
      const doorOpenP = doorSwingOpen * (1 - doorSwingClose);

      const exitStepP = easeInOutCubic(clamp((localT - 5.86) / 0.62, 0, 1));
      const foreheadPalmP = easeInOutCubic(clamp((localT - 6.65) / 0.78, 0, 1));

      kitchen.door.setOpenAmount(doorOpenP);
      kitchen.foldingChair.setFoldAmount(chairFoldP);

      // Chair slides back cleanly ONLY while HIM's left hand pushes its rail as he stands up!
      const chairSlideZ = lerp(CHAIR_REST_POS.z, CHAIR_REST_POS.z - 0.22, standP);
      kitchen.foldingChair.group.position.set(CHAIR_REST_POS.x, 0, chairSlideZ);

      // Packed gear mounted cleanly onto HIM with visible shoulder straps (zero floating backpack!)
      this.mountProp(kitchen.backpack.group, him.backpackMount, [0, -0.02, -0.03], [0, 0, 0]);
      him.backpackStrapsGroup.visible = true;
      this.mountProp(kitchen.chessClock.group, him.clockMount);
      this.mountProp(kitchen.rolledBoard.group, him.rolledBoardMount);
      him.clockStrapMesh.visible = true;

      // HIM world position: sits -> steps cleanly RIGHT of chair -> walks smooth collision-free curve -> exits!
      let himX: number;
      let himZ: number;
      let himYaw: number;

      if (localT < 1.46) {
        himX = lerp(HIM_SEATED_POS.x, -0.14, stepClearP);
        himZ = lerp(HIM_SEATED_POS.z, -0.46, stepClearP);
        const faceChair = smoothstep(0.42, 0.78, localT) * (1 - smoothstep(1.22, 1.46, localT));
        const faceWalk = smoothstep(1.22, 1.46, localT);
        himYaw = lerp(HIM_SEATED_ROT_Y, -0.38, faceChair);
        himYaw = lerp(himYaw, Math.PI * 0.48, faceWalk);
      } else if (exitStepP <= 0.001) {
        HIM_WALK_CURVE.getPointAt(walkP, _vC);
        himX = _vC.x;
        himZ = _vC.z;
        const tangent = HIM_WALK_CURVE.getTangentAt(walkP);
        const walkYaw = Math.atan2(tangent.x, tangent.z);
        const turnToDoor = smoothstep(2.42, 2.74, localT);
        const turnBackToHer = smoothstep(3.22, 3.62, localT);
        himYaw = lerp(walkYaw, Math.PI * 0.96, turnToDoor);
        himYaw = lerp(himYaw, -0.82, turnBackToHer);
      } else {
        himX = lerp(1.78, 1.94, exitStepP);
        himZ = lerp(-1.36, -2.32, exitStepP);
        const turnOut = smoothstep(5.78, 6.1, localT);
        himYaw = lerp(-0.82, Math.PI, turnOut);
      }

      const isWalking =
        (localT > 0.16 && localT < 0.56) ||
        (localT > 1.46 && localT < 2.7) ||
        (localT > 5.86 && localT < 6.48);
      const walkPhase = isWalking ? localT * 8.2 : 0;

      him.root.position.set(himX, 0, himZ);
      him.root.rotation.set(0, himYaw, 0);
      him.setSeatedPose(1 - standP, walkPhase);
      him.torso.rotation.set(0.04 + breath, 0, 0);
      const headLookHer = smoothstep(3.22, 3.6, localT) * (1 - smoothstep(5.75, 6.02, localT));
      him.head.rotation.set(0.03, headLookHer * -0.18, 0);
      him.root.visible = localT < 6.46;

      him.root.updateMatrixWorld(true);
      kitchen.root.updateMatrixWorld(true);

      // --- LEFT ARM IK: Pushes chair back while standing -> folds chair -> lifts seamlessly -> carries clear of thigh! ---
      if (!chairCarried) {
        if (chairLiftP < 0.005) {
          // Left hand stays physically locked on the top steel rail while pushing the chair back & folding it flat!
          kitchen.foldingChair.gripAnchor.getWorldPosition(_vTarget);
          _vPole.set(-0.9, -0.12, -0.42).normalize();
          solveTwoBoneArmIK(him.leftArm.ik, _vTarget, {
            poleHintLocal: _vPole,
            gripPullback: 0.044,
          });
          him.leftArm.setCurl(lerp(0.75, 0.95, grabChairReach));
        } else {
          // Compute the EXACT carried world transform first so chairLiftP=1 matches chairCarried=true with ZERO pop!
          _vA.set(-0.31, -0.14, 0.09);
          him.hips.localToWorld(_vA);
          _vPole.set(-0.92, -0.24, -0.32).normalize();
          solveTwoBoneArmIK(him.leftArm.ik, _vA, { poleHintLocal: _vPole, gripPullback: 0.04 });
          him.leftArm.ik.hand.updateMatrixWorld(true);

          // Sample exact carried world pos/quat by temporarily placing on chairCarryMount, reading world, then interpolating!
          this.mountProp(
            kitchen.foldingChair.group,
            him.chairCarryMount,
            [-0.08, -0.84, 0.18],
            [0.06, Math.PI * 0.5, 0.04]
          );
          kitchen.foldingChair.group.updateMatrixWorld(true);
          kitchen.foldingChair.group.getWorldPosition(_vB);
          kitchen.foldingChair.group.getWorldQuaternion(_qB);

          // Detach back to kitchen.root and smoothly interpolate from folded floor pose -> exact carried pose!
          kitchen.root.add(kitchen.foldingChair.group);
          _vC.set(CHAIR_REST_POS.x, 0, chairSlideZ);
          _qA.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, CHAIR_REST_ROT_Y);
          kitchen.foldingChair.group.position.lerpVectors(_vC, _vB, chairLiftP);
          kitchen.foldingChair.group.quaternion.slerpQuaternions(_qA, _qB, chairLiftP);
          kitchen.foldingChair.group.updateMatrixWorld(true);

          // Keep left hand locked onto the moving chair top rail throughout the entire lift!
          kitchen.foldingChair.gripAnchor.getWorldPosition(_vTarget);
          solveTwoBoneArmIK(him.leftArm.ik, _vTarget, {
            poleHintLocal: _vPole,
            gripPullback: 0.044,
          });
          him.leftArm.setCurl(0.95);
        }
      } else {
        // Carry folded chair held cleanly outward (-0.31m lateral) so it NEVER clips his thigh while walking!
        const carrySwing = Math.sin(walkPhase) * 0.05;
        _vA.set(-0.31, -0.14 + Math.abs(carrySwing) * 0.2, 0.09 + carrySwing);
        him.hips.localToWorld(_vA);
        _vPole.set(-0.92, -0.24, -0.32).normalize();
        solveTwoBoneArmIK(him.leftArm.ik, _vA, { poleHintLocal: _vPole, gripPullback: 0.04 });
        him.leftArm.setCurl(0.95);
        him.leftArm.ik.hand.updateMatrixWorld(true);

        this.mountProp(
          kitchen.foldingChair.group,
          him.chairCarryMount,
          [-0.08, -0.84, 0.18],
          [0.06, Math.PI * 0.5, 0.04]
        );
      }

      // --- RIGHT ARM IK: Relaxed swing -> physically opens brass doorknob -> physically pulls door shut! ---
      const rSwing = -Math.sin(walkPhase) * 0.08;
      _vA.set(0.26, -0.18, 0.08 + rSwing);
      him.hips.localToWorld(_vA);
      const activeKnobReach = Math.max(knobReachOpen, knobReachClose);
      if (activeKnobReach > 0.005) {
        kitchen.door.knobGripAnchor.getWorldPosition(_vB);
        _vTarget.lerpVectors(_vA, _vB, activeKnobReach);
        _vPole.set(0.84, -0.15, 0.52).normalize();
        solveTwoBoneArmIK(him.rightArm.ik, _vTarget, {
          poleHintLocal: _vPole,
          gripPullback: 0.046,
        });
        him.rightArm.setCurl(lerp(0.2, 0.92, activeKnobReach));
      } else {
        _vPole.set(0.86, -0.25, -0.45).normalize();
        solveTwoBoneArmIK(him.rightArm.ik, _vA, { poleHintLocal: _vPole, gripPullback: 0.038 });
        him.rightArm.setCurl(0.2);
      }

      // --- HER REACTION: Tracks him smoothly -> glances down at empty chair spot -> palm flush on forehead! ---
      her.root.position.copy(HER_STAND_POS);
      const trackToDoor = easeInOutCubic(clamp((localT - 1.5) / 1.45, 0, 1));
      const lookBackAtEmptyChair = easeInOutCubic(clamp((localT - 6.35) / 0.65, 0, 1));
      const herYaw = lerp(lerp(-0.46, 0.92, trackToDoor), -0.62, lookBackAtEmptyChair);
      her.root.rotation.set(0, herYaw, 0);
      her.waistPivot.rotation.x = 0.03 + foreheadPalmP * 0.06 + breath * 0.6;
      her.head.rotation.set(
        lerp(0.06, 0.26, lookBackAtEmptyChair) + foreheadPalmP * 0.07,
        0,
        foreheadPalmP * 0.04
      );

      const herBlink = Math.abs(localT - 6.62) < 0.14 ? 1 : foreheadPalmP * 0.72;
      her.setExpression({
        blink: herBlink,
        eyebrowLift: foreheadPalmP > 0.15 ? -0.56 : -0.18,
        eyePitch: -0.05 - lookBackAtEmptyChair * 0.26,
        eyeYaw: 0,
      });
      this.poseHerHandOnHip(foreheadPalmP, t);

      this.heroFillLight.position.set(0.55, 1.65, 0.9);
      this.heroFillLight.intensity = 0.9;

      // Smooth 9:16 tracking pan: HIM standing & folding chair -> tracks to front doorway -> pans back to HER!
      const panToDoor = easeInOutCubic(clamp((localT - 1.35) / 1.55, 0, 1));
      const panBackToHer = easeInOutCubic(clamp((localT - 6.35) / 0.85, 0, 1));
      const camX = lerp(lerp(0.1, 1.12, panToDoor), 0.06, panBackToHer);
      const lookX = lerp(lerp(-0.18, 1.48, panToDoor), -0.14, panBackToHer);
      const lookZ = lerp(lerp(-0.42, -1.52, panToDoor), -0.58, panBackToHer);
      const camZ = lerp(lerp(2.85, 2.38, panToDoor), 2.58, panBackToHer);

      this.setCameraFrame(camX, 1.52, camZ, lookX, 1.06, lookZ, 46);
    }
  }

  /* ==========================================================================
   * Burned-in Social-Ready Vertical Subtitles & Safe-Zone Overlay
   * ======================================================================== */
  private drawBurnedCaption(
    ctx: CanvasRenderingContext2D,
    speaker: 'HER' | 'HIM',
    text: string,
    elapsed: number,
    remaining: number
  ): void {
    const fadeIn = clamp(elapsed / 0.16, 0, 1);
    const fadeOut = clamp(remaining / 0.18, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);

    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    const maxW = 428;
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxW && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    const lineH = 29;
    const padX = 18;
    const padY = 12;
    const boxW = Math.min(
      468,
      Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2
    );
    const boxH = lines.length * lineH + padY * 2 + 18;
    const boxX = (CANVAS_W - boxW) * 0.5;
    const boxY = 796 - boxH * 0.2;

    roundRectPath(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.fillStyle = 'rgba(7, 10, 16, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = speaker === 'HER' ? '#E8A5B2' : '#8FD8FA';
    ctx.fillText(speaker, CANVAS_W * 0.5, boxY + 19);

    ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#F5F3EE';
    lines.forEach((line, idx) => {
      ctx.fillText(line, CANVAS_W * 0.5, boxY + 44 + idx * lineH);
    });

    ctx.restore();
  }

  private drawSafeZoneOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 169, 76, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(26, 118, CANVAS_W - 110, CANVAS_H - 310);
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(229, 169, 76, 0.85)';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText('9:16 SOCIAL SAFE ZONE (REELS / TIKTOK / SHORTS)', 34, 110);
    ctx.fillText('RIGHT UI ICONS', CANVAS_W - 96, 520);
    ctx.fillText('BOTTOM CAPTION UI ZONE', 34, CANVAS_H - 172);
    ctx.restore();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.textures.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
  }
}
