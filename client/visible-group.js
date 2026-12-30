import { Group } from 'three'

// Three normally walks every descendant before the visibility test.
// These race objects already have explicit visibility from simulation.
// Remember a moving parent even on a static root, so the first frame
// after a camera cut refreshes the entire rig, including its shadows.
export class VisibleGroup extends Group {
  updateMatrixWorld(force) {
    if (this.visible) super.updateMatrixWorld(force)
    else if (force) this.matrixWorldNeedsUpdate = true
  }
}
