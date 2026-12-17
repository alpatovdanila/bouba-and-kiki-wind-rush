import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { parseModel } from '../src/models.js'
import { packModel } from '../tools/pack-models.mjs'

const publicDir = new URL('../public/', import.meta.url)
const files = (await readdir(publicDir)).filter((file) => file.endsWith('.glb'))
const bytes = (buffer) => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)

function meshes(scene) {
  const list = []
  scene.updateMatrixWorld(true)
  scene.traverse((node) => {
    if (node.isMesh) list.push(node)
  })
  return list
}

function simplify(geo) {
  const positions = geo.attributes.position
  assert.equal(positions.itemSize, 3)
  assert.ok(positions.array instanceof Float32Array && !positions.isInterleavedBufferAttribute)
  const source = geo.index?.array ?? Uint32Array.from({ length: positions.count }, (_, i) => i)
  const target = 3 * Math.max(12, Math.round((source.length / 3) * 0.22))
  if (target >= source.length) return source
  const [indices] = MeshoptSimplifier.simplify(source, positions.array, 3, target, 0.1, [
    'Prune',
    'Permissive',
  ])
  return indices
}

test('Painted toy parts use a deterministic mix of raw and meshopt vertex streams', async () => {
  const source = await readFile(new URL('motors.glb', publicDir))
  const packed = await packModel(source)
  assert.deepEqual(await packModel(source), packed)
  assert.ok(packed.length < source.length / 5)
  const { parser } = await parseModel(bytes(packed))
  const views = parser.json.bufferViews.filter((view) => view.target === 34962)
  assert.ok(views.some((view) => view.buffer === 0))
  assert.ok(views.some((view) => view.extensions?.KHR_meshopt_compression))
  for (const view of parser.json.bufferViews) {
    const payload = view.extensions?.KHR_meshopt_compression ?? view
    assert.equal(payload.buffer, 0)
    assert.equal(payload.byteOffset % 4, 0)
    assert.ok(payload.byteOffset + payload.byteLength <= parser.json.buffers[0].byteLength)
  }
})

for (const file of files) {
  test(file + ' keeps original nodes, materials, attributes, and runtime LOD indices', async () => {
    const source = await readFile(new URL(file, publicDir))
    const packed = await packModel(source)
    assert.ok(packed.length < source.length)
    const [original, decoded] = await Promise.all([
      parseModel(bytes(source)),
      parseModel(bytes(packed)),
      MeshoptSimplifier.ready,
    ])
    for (const key of ['nodes', 'meshes', 'accessors', 'materials', 'textures', 'animations', 'skins']) {
      assert.deepEqual(decoded.parser.json[key], original.parser.json[key], file + ' ' + key)
    }
    // Include all binary views, even if they aren't referenced by a mesh.
    const views = await Promise.all(
      [original, decoded].map((model) => model.parser.getDependencies('bufferView')),
    )
    assert.deepEqual(views[1], views[0])
    const a = meshes(original.scene)
    const b = meshes(decoded.scene)
    assert.ok(a.length > 0)
    assert.deepEqual(
      b.map((m) => m.name),
      a.map((m) => m.name),
    )
    for (const [i, mesh] of a.entries()) {
      const after = b[i]
      assert.deepEqual(after.matrixWorld.elements, mesh.matrixWorld.elements)
      assert.deepEqual(after.geometry.index?.array, mesh.geometry.index?.array)
      for (const [name, attr] of Object.entries(mesh.geometry.attributes)) {
        assert.deepEqual(after.geometry.attributes[name].array, attr.array, mesh.name + ' ' + name)
      }
      assert.deepEqual(simplify(after.geometry), simplify(mesh.geometry))
    }
  })
}
