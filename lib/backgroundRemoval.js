import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import ndarray from 'ndarray'
import * as ort from 'onnxruntime-node'

const RESOURCE_BASE = path.join(process.cwd(), 'node_modules', '@imgly', 'background-removal-node', 'dist')
const RESOURCES_FILE = path.join(RESOURCE_BASE, 'resources.json')
const RESOLUTION = 1024
const DEFAULT_MODEL = 'medium'

const resourceCache = {
  map: null,
  sessions: new Map()
}

async function loadResourcesManifest() {
  if (resourceCache.map) {
    return resourceCache.map
  }
  const manifestRaw = await fs.readFile(RESOURCES_FILE, 'utf8')
  const manifest = JSON.parse(manifestRaw)
  resourceCache.map = manifest
  return manifest
}

async function loadResource(key) {
  const manifest = await loadResourcesManifest()
  const entry = manifest[key]
  if (!entry) {
    throw new Error(`Resource ${key} not found in manifest`)
  }

  const chunks = entry.chunks || []
  if (chunks.length === 0) {
    return Buffer.alloc(0)
  }

  const buffers = await Promise.all(chunks.map(async (chunk) => {
    const chunkPath = path.join(RESOURCE_BASE, chunk.hash)
    return fs.readFile(chunkPath)
  }))

  const data = Buffer.concat(buffers)
  if (entry.size && data.length !== entry.size) {
    throw new Error(`Resource ${key} size mismatch: expected ${entry.size}, got ${data.length}`)
  }
  return data
}

async function getSession(model = DEFAULT_MODEL) {
  if (resourceCache.sessions.has(model)) {
    return resourceCache.sessions.get(model)
  }

  const modelBuffer = await loadResource(`/models/${model}`)
  const session = await ort.InferenceSession.create(modelBuffer, {
    executionProviders: ['cpu'],
    graphOptimizationLevel: 'all'
  })
  resourceCache.sessions.set(model, session)
  return session
}

function tensorResizeBilinear(imageTensor, newWidth, newHeight) {
  const [srcHeight, srcWidth, srcChannels] = imageTensor.shape
  const scaleX = srcWidth / newWidth
  const scaleY = srcHeight / newHeight
  const resizedImageData = ndarray(new Uint8Array(srcChannels * newWidth * newHeight), [newHeight, newWidth, srcChannels])
  for (let y = 0; y < newHeight; y++) {
    for (let x = 0; x < newWidth; x++) {
      const srcX = x * scaleX
      const srcY = y * scaleY
      const x1 = Math.max(Math.floor(srcX), 0)
      const x2 = Math.min(Math.ceil(srcX), srcWidth - 1)
      const y1 = Math.max(Math.floor(srcY), 0)
      const y2 = Math.min(Math.ceil(srcY), srcHeight - 1)
      const dx = srcX - x1
      const dy = srcY - y1
      for (let c = 0; c < srcChannels; c++) {
        const p1 = imageTensor.get(y1, x1, c)
        const p2 = imageTensor.get(y1, x2, c)
        const p3 = imageTensor.get(y2, x1, c)
        const p4 = imageTensor.get(y2, x2, c)
        const interpolatedValue = (1 - dx) * (1 - dy) * p1 + dx * (1 - dy) * p2 + (1 - dx) * dy * p3 + dx * dy * p4
        resizedImageData.set(y, x, c, Math.round(interpolatedValue))
      }
    }
  }
  return resizedImageData
}

function tensorHWCtoBCHW(imageTensor, mean = [128, 128, 128], std = [256, 256, 256]) {
  const imageBufferData = imageTensor.data
  const [srcHeight, srcWidth, srcChannels] = imageTensor.shape
  const stride = srcHeight * srcWidth
  const float32Data = new Float32Array(3 * stride)
  for (let i = 0, j = 0; i < imageBufferData.length; i += 4, j += 1) {
    float32Data[j] = (imageBufferData[i] - mean[0]) / std[0]
    float32Data[j + stride] = (imageBufferData[i + 1] - mean[1]) / std[1]
    float32Data[j + stride + stride] = (imageBufferData[i + 2] - mean[2]) / std[2]
  }
  return ndarray(float32Data, [1, 3, srcHeight, srcWidth])
}

function convertFloat32ToUint8(float32Array) {
  const uint8Array = new Uint8Array(float32Array.data.length)
  for (let i = 0; i < float32Array.data.length; i++) {
    uint8Array[i] = Math.max(0, Math.min(255, Math.round(float32Array.data[i] * 255)))
  }
  return ndarray(uint8Array, float32Array.shape)
}

function applyMask(basePixels, maskData) {
  const totalPixels = maskData.length
  const result = Buffer.from(basePixels)
  for (let i = 0; i < totalPixels; i += 1) {
    result[i * 4 + 3] = maskData[i]
  }
  return result
}

async function inferMask(session, imageBuffer) {
  const source = sharp(imageBuffer, { limitInputPixels: false }).ensureAlpha()
  const { data: originalPixels, info } = await source
    .clone()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const imageTensor = ndarray(originalPixels, [info.height, info.width, info.channels])
  const resizedTensor = tensorResizeBilinear(imageTensor, RESOLUTION, RESOLUTION)
  const inputTensor = tensorHWCtoBCHW(resizedTensor)
  const ortTensor = new ort.Tensor('float32', inputTensor.data, inputTensor.shape)

  const outputs = await session.run({ input: ortTensor })
  const outputKey = outputs.output ? 'output' : Object.keys(outputs)[0]
  const output = outputs[outputKey]
  if (!output) {
    throw new Error('Inference returned no output tensor')
  }

  const [batch, channels, height, width] = output.dims
  const maskTensor = ndarray(output.data, [height, width, channels])
  const maskUint8 = convertFloat32ToUint8(maskTensor)
  const resizedMask = tensorResizeBilinear(maskUint8, info.width, info.height)
  const imageWithMask = applyMask(originalPixels, resizedMask.data)

  return {
    rgba: imageWithMask,
    width: info.width,
    height: info.height
  }
}

export async function removeBackground(imageBuffer, {
  background = 'transparent',
  format = 'png',
  quality = 'full',
  model = DEFAULT_MODEL
} = {}) {
  const session = await getSession(model)
  const { rgba, width, height } = await inferMask(session, imageBuffer)

  let pipeline = sharp(rgba, {
    raw: {
      width,
      height,
      channels: 4
    }
  })

  if (quality === 'preview') {
    pipeline = pipeline.resize(500, 500, {
      fit: 'inside',
      withoutEnlargement: true
    })
  }

  if (background === 'white' || format === 'jpg') {
    pipeline = pipeline.flatten({ background: { r: 255, g: 255, b: 255 } })
  }

  let contentType = 'image/png'
  if (format === 'jpg') {
    pipeline = pipeline.jpeg({ quality: 92, mozjpeg: true })
    contentType = 'image/jpeg'
  } else {
    pipeline = pipeline.png()
  }

  const buffer = await pipeline.toBuffer()
  return { buffer, contentType }
}
