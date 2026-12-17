import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

// Some hosts automatically decompress .gz content. Check the actual
// payload so the same build also works on a plain static file server.
export async function parseModel(data, base = '') {
  const magic = new Uint8Array(data, 0, 2)
  if (magic[0] === 0x1f && magic[1] === 0x8b) {
    const stream = new Response(data).body.pipeThrough(new DecompressionStream('gzip'))
    data = await new Response(stream).arrayBuffer()
  }
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, base)
}

export async function loadModel(file) {
  const base = import.meta.env.BASE_URL
  const url = base + file + (import.meta.env.PROD ? '.gz' : '')
  const response = await fetch(url)
  if (!response.ok) throw new Error('Failed to load ' + url + ' (' + response.status + ')')
  return parseModel(await response.arrayBuffer(), base)
}
