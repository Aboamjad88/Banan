// Invalidate outstanding reads whenever a private screen is hidden.
export function createPrivateViewGate() {
  return { active: false, version: 0 };
}

/** @param {{active: boolean, version: number}} gate @param {boolean} active */
export function updatePrivateViewGate(gate, active) {
  gate.active = active;
  gate.version++;
  return gate.version;
}

/** @param {{active: boolean, version: number}} gate @param {number} version */
export function isPrivateViewCurrent(gate, version) {
  return gate.active && gate.version === version;
}
