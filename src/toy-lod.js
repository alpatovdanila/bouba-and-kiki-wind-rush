import * as T from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mesh } from './forms.js'

// All of the woodwork stays on the far walls. A single smooth bevel is
// enough at this distance, even for the full-width skirting boards.
export function rounded(parent, mat, x, y, z, w, h, d, r) {
  return mesh(parent, new RoundedBoxGeometry(w, h, d, 1, r), mat, x, y, z)
}

// Keep the complete room on the baked shadow layer. The camera receives
// compact instance lists, selected by their projected size, not the size
// of the very large room-wide batch that contains them.
export function toyDetail() {
  const clip = new T.Frustum()
  const transform = new T.Matrix4()
  const batches = []
  function batch(source, geometries, ratios, owners) {
    if (!source) return
    const root = source.parent
    const count = source.count
    const g = source.geometry
    if (!g.boundingSphere) g.computeBoundingSphere()
    if (!g.boundingBox) g.computeBoundingBox()
    const matrix = new T.Matrix4()
    const box = new T.Box3()
    const bounds = new T.Sphere()
    const objects = Array.from({ length: count }, (_, i) => {
      source.getMatrixAt(i, matrix)
      const sphere = g.boundingSphere.clone().applyMatrix4(matrix)
      // The posts grow vertically by over 150x while keeping their diameter.
      box.copy(g.boundingBox).applyMatrix4(matrix).getBoundingSphere(bounds)
      if (bounds.radius < sphere.radius) sphere.copy(bounds)
      return { sphere, lod: -1 }
    })
    const scales = g.attributes.modelMetres
    const levels = geometries.map((geometry) => {
      if (scales) {
        // The source is still used for static shadows. Even if no mesh
        // simplifier is available, this set of instance scales is private.
        const clone = new T.BufferGeometry()
        for (const [name, attr] of Object.entries(geometry.attributes)) clone.setAttribute(name, attr)
        clone.setIndex(geometry.index)
        clone.setAttribute('modelMetres', new T.InstancedBufferAttribute(new Float32Array(count), 1))
        geometry = clone
      }
      const m = new T.InstancedMesh(geometry, source.material, count)
      if (source.instanceColor) m.instanceColor = source.instanceColor.clone()
      m.name = source.name
      m.receiveShadow = source.receiveShadow
      m.castShadow = source.castShadow
      m.boundingSphere = new T.Sphere()
      m.visible = false
      root.add(m)
      return m
    })
    if (source.layers.isEnabled(2)) {
      source.layers.set(2)
    } else root.remove(source)
    batches.push((eye, detail) => {
      let dirty = false
      for (let i = 0; i < count; i++) {
        const o = objects[i],
          sphere = o.sphere
        let k = -1
        if ((!owners || owners[i].owner.visible) && clip.intersectsSphere(sphere)) {
          const ratio = (detail * sphere.radius) / eye.distanceTo(sphere.center)
          k = 0
          while (k < ratios.length && ratio < ratios[k] * (o.lod === k ? 0.93 : 1)) k++
        }
        if (o.lod !== k) {
          o.lod = k
          dirty = true
        }
      }
      if (!dirty) return
      for (const m of levels) {
        m.count = 0
        m.boundingSphere.makeEmpty()
      }
      for (let i = 0; i < count; i++) {
        const m = levels[objects[i].lod]
        if (!m) continue
        const j = m.count++
        m.boundingSphere.union(objects[i].sphere)
        m.instanceMatrix.copyAt(j, source.instanceMatrix, i)
        if (scales) m.geometry.attributes.modelMetres.setX(j, scales.getX(i))
        if (m.instanceColor) m.instanceColor.copyAt(j, source.instanceColor, i)
      }
      for (const m of levels) {
        m.visible = m.count > 0
        if (!m.visible) continue
        m.instanceMatrix.needsUpdate = true
        if (scales) m.geometry.attributes.modelMetres.needsUpdate = true
        if (m.instanceColor) m.instanceColor.needsUpdate = true
      }
    })
  }
  function update(camera) {
    transform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    clip.setFromProjectionMatrix(transform, camera.coordinateSystem)
    for (const refresh of batches) refresh(camera.position, camera.userData.graphics.detail)
  }
  return { batch, update }
}
