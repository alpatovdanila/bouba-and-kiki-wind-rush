// Post-process only the copies Vite put in the production directory.
// The editable Blender exports in public/ remain plain GLBs.
import assert from 'node:assert/strict'
import { readdir, readFile, realpath, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { MeshoptEncoder } from 'meshoptimizer/encoder'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const extension = 'KHR_meshopt_compression'
const publicDir = fileURLToPath(new URL('../public/', import.meta.url))
const padding = (length) => (4 - (length % 4)) % 4
const gzip = (data) => gzipSync(data, { level: 9, memLevel: 7 })

function glb(json, binary) {
  const text = Buffer.from(JSON.stringify(json))
  const spaces = Buffer.alloc(padding(text.length), 0x20)
  const header = Buffer.alloc(20)
  const bin = Buffer.alloc(8)
  header.write('glTF')
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(28 + text.length + spaces.length + binary.length, 8)
  header.writeUInt32LE(text.length + spaces.length, 12)
  header.write('JSON', 16)
  bin.writeUInt32LE(binary.length)
  bin.write('BIN\0', 4)
  return Buffer.concat([header, text, spaces, bin, binary])
}

export async function packModel(source) {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
  assert.equal(source.toString('ascii', 0, 4), 'glTF')
  assert.equal(source.readUInt32LE(4), 2)
  const jsonEnd = 20 + source.readUInt32LE(12)
  const json = JSON.parse(source.toString('utf8', 20, jsonEnd))
  assert.equal(source.toString('ascii', jsonEnd + 4, jsonEnd + 8), 'BIN\0')
  const original = source.subarray(jsonEnd + 8)
  assert.equal(json.buffers.length, 1)
  assert.ok(!json.buffers[0].uri && !json.extensionsUsed?.includes(extension))

  // Keep the source buffer's layout as the virtual decoded buffer. No
  // vertices are reordered or quantized, and no node transforms are added.
  const decoded = json.buffers[0]
  const encoded = { byteLength: 0 }
  const semantics = new Map()
  for (const mesh of json.meshes ?? []) {
    for (const primitive of mesh.primitives) {
      for (const [name, id] of Object.entries(primitive.attributes)) {
        semantics.set(json.accessors[id].bufferView, name)
      }
    }
  }
  const streams = []
  for (const [i, view] of json.bufferViews.entries()) {
    const offset = view.byteOffset ?? 0
    const bytes = original.subarray(offset, offset + view.byteLength)
    const stream = { semantic: semantics.get(i) ?? '', data: bytes, view }
    streams.push(stream)
    if (view.target === 34962 || view.target === 34963) {
      // All of our Blender exports use one contiguous stream per attribute.
      // INDICES preserves the exact first vertex of each triangle, unlike
      // the TRIANGLES codec which may rotate the three corners.
      const accessors = json.accessors.filter((a) => a.bufferView === i)
      assert.equal(accessors.length, 1, 'Expected one accessor per vertex/index stream')
      const { count } = accessors[0]
      const byteStride = bytes.length / count
      const mode = view.target === 34963 ? 'INDICES' : 'ATTRIBUTES'
      const data =
        mode === 'INDICES'
          ? MeshoptEncoder.encodeIndexSequence(bytes, count, byteStride)
          : MeshoptEncoder.encodeVertexBufferLevel(bytes, count, byteStride, 3, 1)
      // Repeated colors and flat normals often deflate better as original
      // float triples. Measure both representations with the shipping codec.
      if (mode === 'ATTRIBUTES' && gzip(bytes).length <= gzip(data).length) continue
      const expanded = await MeshoptDecoder.decodeGltfBufferAsync(count, byteStride, data, mode)
      assert.ok(bytes.equals(expanded), 'Lossless meshopt verification failed for view ' + i)
      const payload = {
        buffer: 0,
        byteLength: data.length,
        byteStride,
        count,
        mode,
      }
      view.buffer = 1
      view.extensions = { ...view.extensions, [extension]: payload }
      stream.data = data
    }
  }

  // Keep similar payloads within gzip's 32 KiB dictionary. Only the order
  // in the binary chunk changes. All view and accessor IDs stay intact.
  streams.sort((a, b) => {
    const mode = a.view.buffer - b.view.buffer
    if (mode) return mode
    if (a.semantic !== b.semantic) return a.semantic < b.semantic ? -1 : 1
    return a.data.length - b.data.length
  })
  const chunks = []
  for (const { view, data } of streams) {
    const payload = view.extensions?.[extension] ?? view
    payload.byteOffset = encoded.byteLength
    const zeros = Buffer.alloc(padding(data.length))
    chunks.push(data, zeros)
    encoded.byteLength += data.length + zeros.length
  }
  json.buffers = [encoded]
  if (json.bufferViews.some((view) => view.buffer === 1)) {
    decoded.extensions = { ...decoded.extensions, [extension]: { fallback: true } }
    json.buffers.push(decoded)
    ;(json.extensionsUsed ??= []).push(extension)
    ;(json.extensionsRequired ??= []).push(extension)
  }
  return gzip(glb(json, Buffer.concat(chunks)))
}

async function packBuild(directory) {
  const [build, source] = await Promise.all([realpath(directory), realpath(publicDir)])
  assert.notEqual(build, source, 'Refusing to overwrite the source GLBs')
  const files = (await readdir(source)).filter((file) => file.endsWith('.glb'))
  let originalSize = 0,
    packedSize = 0
  for (const file of files) {
    const path = join(build, file)
    const [original, copy] = await Promise.all([readFile(join(source, file)), readFile(path)])
    assert.ok(original.equals(copy), 'Expected a fresh Vite copy of ' + file)
    const packed = await packModel(copy)
    await writeFile(path + '.gz', packed)
    await unlink(path)
    originalSize += copy.length
    packedSize += packed.length
  }
  const mb = (n) => (n / 1e6).toFixed(2) + ' MB'
  console.log(`Packed ${files.length} GLBs losslessly, ${mb(originalSize)} → ${mb(packedSize)}.`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await packBuild(process.argv[2] ?? 'dist')
}
