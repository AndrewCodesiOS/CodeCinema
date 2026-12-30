import * as THREE from 'three';

const _shoulderWorld = new THREE.Vector3();
const _targetWorld = new THREE.Vector3();
const _targetLocal = new THREE.Vector3();
const _shoulderLocal = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _bendAxis = new THREE.Vector3();
const _bendNormal = new THREE.Vector3();
const _elbowPos = new THREE.Vector3();
const _upperDir = new THREE.Vector3();
const _lowerDir = new THREE.Vector3();
const _downAxis = new THREE.Vector3(0, -1, 0);
const _quatUpper = new THREE.Quaternion();
const _quatLower = new THREE.Quaternion();
const _invParentQuat = new THREE.Quaternion();
const _parentScale = new THREE.Vector3();
const _parentPos = new THREE.Vector3();

export interface TwoBoneArm {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  hand: THREE.Group;
  upperLen: number;
  lowerLen: number;
  defaultPole: THREE.Vector3; // Bend hint in parent-local space (e.g., elbow outward & back)
}

export interface SolveIKOptions {
  /** Pole vector hint in shoulder-parent local space */
  poleHintLocal?: THREE.Vector3;
  /** Optional world-space orientation for the hand/wrist */
  handWorldQuat?: THREE.Quaternion;
  /**
   * Pulls the wrist back by this many meters along the shoulder->target direction
   * so the PALM & FINGERS (which extend ~4.8cm past the wrist) land flush ON the
   * object surface instead of piercing through it!
   */
  gripPullback?: number;
  /** Optional minimum world Y for the wrist (prevents wrist/forearm dipping through tabletop) */
  minWorldY?: number;
}

/**
 * Exact zero-allocation analytical 2-bone 3D Inverse Kinematics solver.
 * Places the palm/fingers cleanly onto `worldTarget` while bending the elbow naturally
 * along `poleHintLocal` so characters physically touch & grip props without clipping.
 */
export function solveTwoBoneArmIK(
  arm: TwoBoneArm,
  worldTarget: THREE.Vector3,
  opts: SolveIKOptions = {}
): void {
  const parent = arm.shoulder.parent;
  if (!parent) return;

  const { poleHintLocal, handWorldQuat, gripPullback = 0.044, minWorldY } = opts;

  parent.updateWorldMatrix(true, false);
  arm.shoulder.getWorldPosition(_shoulderWorld);

  // Pull wrist target back by `gripPullback` so palm/fingertips touch the target surface cleanly
  _targetWorld.copy(worldTarget);
  if (gripPullback > 0) {
    _toTarget.subVectors(_targetWorld, _shoulderWorld);
    const len = _toTarget.length();
    if (len > gripPullback + 0.05) {
      _targetWorld.addScaledVector(_toTarget, -gripPullback / len);
    }
  }
  if (minWorldY !== undefined && _targetWorld.y < minWorldY) {
    _targetWorld.y = minWorldY;
  }

  // Convert wrist target into shoulder-parent local space so torso lean/rotation is respected
  _targetLocal.copy(_targetWorld);
  parent.worldToLocal(_targetLocal);
  _shoulderLocal.copy(arm.shoulder.position);

  _toTarget.subVectors(_targetLocal, _shoulderLocal);
  const rawDist = _toTarget.length();
  const maxReach = (arm.upperLen + arm.lowerLen) * 0.992;
  const minReach = Math.abs(arm.upperLen - arm.lowerLen) + 0.03;
  const dist = THREE.MathUtils.clamp(rawDist, minReach, maxReach);

  if (rawDist < 1e-5) {
    _dir.set(0, -1, 0);
  } else {
    _dir.copy(_toTarget).divideScalar(rawDist);
  }

  // Law of cosines for exact shoulder->elbow projection
  const a = arm.upperLen;
  const b = arm.lowerLen;
  const cosAngle = THREE.MathUtils.clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1);
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

  // Build orthogonal bend direction toward elbow pole vector
  _pole.copy(poleHintLocal ?? arm.defaultPole);
  _bendAxis.crossVectors(_dir, _pole);
  if (_bendAxis.lengthSq() < 1e-5) {
    _bendAxis.set(1, 0, 0);
  } else {
    _bendAxis.normalize();
  }
  _bendNormal.crossVectors(_bendAxis, _dir).normalize();

  // Compute elbow position in shoulder-parent local space
  _elbowPos
    .copy(_shoulderLocal)
    .addScaledVector(_dir, a * cosAngle)
    .addScaledVector(_bendNormal, a * sinAngle);

  // Orient shoulder so its local -Y axis points directly from shoulder -> elbow
  _upperDir.subVectors(_elbowPos, _shoulderLocal).normalize();
  _quatUpper.setFromUnitVectors(_downAxis, _upperDir);
  arm.shoulder.quaternion.copy(_quatUpper);

  // Orient elbow so its local -Y axis points directly from elbow -> wrist target
  _targetLocal.copy(_shoulderLocal).addScaledVector(_dir, dist);
  _lowerDir.subVectors(_targetLocal, _elbowPos).normalize();
  _invParentQuat.copy(_quatUpper).invert();
  _lowerDir.applyQuaternion(_invParentQuat).normalize();
  _quatLower.setFromUnitVectors(_downAxis, _lowerDir);
  arm.elbow.quaternion.copy(_quatLower);

  // Optional world-space wrist orientation alignment for flush palm/finger contact
  if (handWorldQuat) {
    arm.elbow.updateWorldMatrix(true, false);
    arm.elbow.matrixWorld.decompose(_parentPos, _invParentQuat, _parentScale);
    _invParentQuat.invert();
    arm.hand.quaternion.copy(handWorldQuat).premultiply(_invParentQuat);
  } else {
    arm.hand.quaternion.identity();
  }
}
