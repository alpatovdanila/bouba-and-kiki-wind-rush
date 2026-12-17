import { Matrix3, Matrix4, Vector3, Quaternion } from 'three/webgpu'

// Reduced affine soft body. Six equal masses live at the ends of the three
// material axes. The contact skin interpolates their positions and velocities.
// The sampling radius gives I = 2/5 m r².
const alpha = Math.sqrt(3 / 5)
const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)]

const scratch = new Matrix3(),
  polar = new Matrix3(),
  gradient = new Matrix3()
const m4 = new Matrix4()
const temp = new Vector3(),
  change = new Vector3(),
  material = new Vector3()
const col = (a, i) => temp.fromArray(a.elements, 3 * i)

function rotationOf(a, q) {
  // Polar factor of the deformed basis, independent of shear and stretch.
  polar.copy(a)
  for (let i = 0; i < 4; i++) {
    scratch.copy(polar).invert().transpose()
    for (let j = 0; j < 9; j++) polar.elements[j] = (polar.elements[j] + scratch.elements[j]) * 0.5
  }
  q.setFromRotationMatrix(m4.setFromMatrix3(polar)).normalize()
}

export class SoftBody {
  constructor(position, rotation, radius, velocity, angular) {
    this.nodes = []
    this.center = position.clone()
    this.velocity = velocity.clone()
    this.rotation = rotation.clone()
    this.basis = new Matrix3()
    this.rate = new Matrix3()
    this.radius = radius
    this.mass = 1
    for (const axis of axes)
      for (const side of [1, -1]) {
        const arm = axis
          .clone()
          .multiplyScalar(alpha * radius * side)
          .applyQuaternion(rotation)
        this.nodes.push({ p: position.clone().add(arm), v: angular.clone().cross(arm).add(velocity) })
      }
    this.sample()
  }
  static restore(data) {
    Object.setPrototypeOf(data, SoftBody.prototype)
    for (const n of data.nodes) {
      Object.setPrototypeOf(n.p, Vector3.prototype)
      Object.setPrototypeOf(n.v, Vector3.prototype)
    }
    for (const key of ['center', 'velocity']) Object.setPrototypeOf(data[key], Vector3.prototype)
    for (const key of ['basis', 'rate']) Object.setPrototypeOf(data[key], Matrix3.prototype)
    Object.setPrototypeOf(data.rotation, Quaternion.prototype)
    return data
  }
  sample() {
    this.center.set(0, 0, 0)
    this.velocity.set(0, 0, 0)
    const b = this.basis.elements,
      d = this.rate.elements
    for (let i = 0; i < 3; i++) {
      const a = this.nodes[2 * i],
        c = this.nodes[2 * i + 1]
      this.center.add(a.p).add(c.p)
      this.velocity.add(a.v).add(c.v)
      temp
        .subVectors(a.p, c.p)
        .multiplyScalar(0.5 / alpha)
        .toArray(b, i * 3)
      temp
        .subVectors(a.v, c.v)
        .multiplyScalar(0.5 / alpha)
        .toArray(d, i * 3)
    }
    this.center.multiplyScalar(1 / 6)
    this.velocity.multiplyScalar(1 / 6)
  }
  // A hard volume constraint backs up the elastic pressure under extreme
  // impacts (e.g. dashing head-on into a cliff). The determinant gradient
  // consists of the three area vectors opposite the material axes. Paired
  // corrections preserve the centre and remove only inward volume rate.
  limitCompression() {
    const minVolume = 0.48 * this.radius ** 3
    for (let iter = 0; iter < 3; iter++) {
      const deficit = minVolume - this.basis.determinant()
      if (deficit <= 1e-8) return
      const axes = this.basis.elements
      const area = []
      let norm = 0,
        rate = 0
      for (let i = 0; i < 3; i++) {
        const d = new Vector3()
          .fromArray(axes, 3 * ((i + 1) % 3))
          .cross(temp.fromArray(axes, 3 * ((i + 2) % 3)))
        area.push(d)
        norm += d.lengthSq()
        rate += d.dot(col(this.rate, i))
      }
      const dp = (alpha * deficit) / norm
      const dv = (-alpha * Math.min(rate, 0)) / norm
      for (let i = 0; i < 3; i++) {
        const a = this.nodes[2 * i],
          b = this.nodes[2 * i + 1]
        a.p.addScaledVector(area[i], dp)
        b.p.addScaledVector(area[i], -dp)
        a.v.addScaledVector(area[i], dv)
        b.v.addScaledVector(area[i], -dv)
      }
      this.sample()
    }
  }
  // q is a position on/in the unit material ball. The transpose of the
  // interpolation Jacobian distributes an impulse to all six masses and
  // preserves both the linear impulse and its torque about the centre.
  impulse(dir, magnitude, q) {
    const dv = magnitude / this.mass
    for (let i = 0; i < 3; i++) {
      const weight = q ? (3 * q.getComponent(i)) / alpha : 0
      this.nodes[i * 2].v.addScaledVector(dir, dv * (1 + weight))
      this.nodes[i * 2 + 1].v.addScaledVector(dir, dv * (1 - weight))
    }
    this.velocity.addScaledVector(dir, dv)
    if (q)
      for (let j = 0; j < 3; j++) {
        const offset = j * 3,
          e = this.rate.elements
        change.copy(dir).multiplyScalar(5 * dv * q.getComponent(j))
        e[offset] += change.x
        e[offset + 1] += change.y
        e[offset + 2] += change.z
      }
  }
  // Viscous spin resistance of a sliding contact patch. Extract only
  // the skew part of the spatial velocity gradient. Opposing impulses on
  // paired masses remove angular motion without braking the centre of mass
  // or freezing elastic strain, even when the ball is squashed.
  dampSpin(rate, dt) {
    const spin = gradient.copy(this.rate).multiply(scratch.copy(this.basis).invert())
    const e = spin.elements
    e[0] = e[4] = e[8] = 0
    for (const [a, b] of [
      [1, 3],
      [2, 6],
      [5, 7],
    ]) {
      e[a] = 0.5 * (e[a] - e[b])
      e[b] = -e[a]
    }
    spin.multiply(this.basis).multiplyScalar(Math.expm1(-rate * dt))
    for (let i = 0; i < 3; i++) {
      const delta = col(spin, i).multiplyScalar(alpha)
      this.nodes[i * 2].v.add(delta)
      this.nodes[i * 2 + 1].v.sub(delta)
    }
    for (let i = 0; i < 9; i++) this.rate.elements[i] += e[i]
  }
  // Stable fixed substeps integrate the material forces in world coordinates.
  // Restoring force comes from corotated strain and a volume energy. Damping
  // acts only on strain rate, leaving rigid rotation and translation free.
  drift(dt, hard, radius) {
    this.radius += (radius - this.radius) * (1 - Math.exp(-11 * dt))
    const r = this.radius
    const a = scratch.copy(this.basis).multiplyScalar(1 / r)
    const det = a.determinant()
    rotationOf(a, this.rotation)
    const k = hard ? 45500 : 15500
    const damping = hard ? 135 : 52
    const inverse = gradient
      .copy(this.basis)
      .multiplyScalar(1 / r)
      .invert()
      .transpose()
    const pressure = k * 0.92 * (det - 1) * det * r
    const d = scratch.copy(this.basis).transpose().multiply(this.rate)
    const e = d.elements
    for (const i of [1, 2, 5]) {
      const j = i === 1 ? 3 : i === 2 ? 6 : 7
      e[i] = e[j] = 0.5 * (e[i] + e[j])
    }
    d.premultiply(this.basis).multiplyScalar(damping / (r * r))
    for (let j = 0; j < 9; j++)
      e[j] += k * (this.basis.elements[j] - r * polar.elements[j]) + pressure * inverse.elements[j]
    for (let i = 0; i < 3; i++) {
      const dv = col(d, i).multiplyScalar(alpha * dt)
      this.nodes[2 * i].v.sub(dv)
      this.nodes[2 * i + 1].v.add(dv)
    }
    for (const n of this.nodes) n.p.addScaledVector(n.v, dt)
    this.sample()
    this.limitCompression()
  }
  // Solve the unilateral constraint at the actual support point of the
  // deformed ball. Returns the normal impulse transferred by the surface.
  contact(n, distance, friction, surfaceSpeed = 0) {
    material.copy(n).applyMatrix3(scratch.copy(this.basis).transpose())
    const reach = material.length()
    let penetration = reach - distance
    if (penetration < 0) return 0
    // At a platform lip the supporting plane can arrive partway through
    // the body. Project the pre-existing overlap as a rigid translation.
    // Feeding it to the elastic degrees of freedom creates spurious stored
    // strain energy, causing explosive rebounds even on a flat landing.
    const excess = penetration - 0.045 * this.radius
    if (excess > 0) {
      for (const point of this.nodes) point.p.addScaledVector(n, excess)
      this.center.addScaledVector(n, excess)
      penetration -= excess
    }
    material.multiplyScalar(-1 / reach)
    // Effective inverse mass is (1 + 5 |q|²)/mass at this location.
    const v = temp.copy(material).applyMatrix3(this.rate).add(this.velocity)
    const closing = surfaceSpeed - v.dot(n)
    const normal = (Math.max(0, closing + Math.min(3, penetration * 34)) * this.mass) / 6
    if (normal > 0) {
      v.addScaledVector(n, -v.dot(n))
      const slip = v.length()
      if (slip > 1e-6) this.impulse(v, -Math.min(this.mass / 6, (friction * normal) / slip), material)
      this.impulse(n, normal, material)
    }
    // Project any integration error along the same mass-weighted Jacobian.
    const correction = Math.min(penetration, 0.12) / 6
    for (let i = 0; i < 3; i++) {
      const weight = (3 * material.getComponent(i)) / alpha
      this.nodes[i * 2].p.addScaledVector(n, correction * (1 + weight))
      this.nodes[i * 2 + 1].p.addScaledVector(n, correction * (1 - weight))
    }
    this.sample()
    this.limitCompression()
    return normal
  }
  pose(r, f) {
    rotationOf(scratch.copy(this.basis).multiplyScalar(1 / this.radius), this.rotation)
    const q = f.rot.clone().invert().multiply(this.rotation)
    r.spin = q.toArray()
    // Express deformation in the road frame so the renderer can skin facial
    // features and the surface to exactly the same material coordinates.
    const a = gradient.setFromMatrix4(m4.makeRotationFromQuaternion(f.rot)).transpose()
    const inv = scratch.setFromMatrix4(m4.makeRotationFromQuaternion(q)).transpose()
    const tensor = a
      .multiply(this.basis)
      .multiply(inv)
      .multiplyScalar(1 / this.radius)
    r.body = { radius: this.radius, deform: tensor.transpose().toArray(), lift: f.height - r.y }
  }
}
