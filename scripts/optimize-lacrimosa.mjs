import fs from 'node:fs';

const inputPath = process.argv[2] ?? 'assets-source/lacrimosa-original.glb';
const outputPath = process.argv[3] ?? 'public/models/lacrimosa.glb';
const source = fs.readFileSync(inputPath);
if (source.toString('ascii', 0, 4) !== 'glTF' || source.readUInt32LE(4) !== 2) {
  throw new Error(`${inputPath} is not a binary glTF 2.0 file.`);
}

const jsonLength = source.readUInt32LE(12);
const document = JSON.parse(source.toString('utf8', 20, 20 + jsonLength));
let chunkOffset = 20 + jsonLength;
let binary = null;
while (chunkOffset < source.length) {
  const length = source.readUInt32LE(chunkOffset);
  const type = source.readUInt32LE(chunkOffset + 4);
  if (type === 0x004e4942) binary = source.subarray(chunkOffset + 8, chunkOffset + 8 + length);
  chunkOffset += 8 + length;
}
if (!binary) throw new Error('GLB binary chunk is missing.');

for (const mesh of document.meshes ?? []) {
  delete mesh.weights;
  for (const primitive of mesh.primitives ?? []) delete primitive.targets;
}
for (const node of document.nodes ?? []) delete node.weights;
for (const animation of document.animations ?? []) {
  const keptChannels = animation.channels.filter((channel) => channel.target.path !== 'weights');
  const usedSamplerIndices = [...new Set(keptChannels.map((channel) => channel.sampler))];
  const samplerMap = new Map(usedSamplerIndices.map((oldIndex, newIndex) => [oldIndex, newIndex]));
  animation.samplers = usedSamplerIndices.map((index) => animation.samplers[index]);
  animation.channels = keptChannels.map((channel) => ({ ...channel, sampler: samplerMap.get(channel.sampler) }));
}

const usedAccessorIndices = new Set();
const addAccessor = (index) => { if (Number.isInteger(index)) usedAccessorIndices.add(index); };
for (const mesh of document.meshes ?? []) {
  for (const primitive of mesh.primitives ?? []) {
    addAccessor(primitive.indices);
    for (const index of Object.values(primitive.attributes ?? {})) addAccessor(index);
  }
}
for (const skin of document.skins ?? []) addAccessor(skin.inverseBindMatrices);
for (const animation of document.animations ?? []) {
  for (const sampler of animation.samplers) {
    addAccessor(sampler.input);
    addAccessor(sampler.output);
  }
}

const accessorMap = new Map();
document.accessors = [...usedAccessorIndices].sort((a, b) => a - b).map((oldIndex, newIndex) => {
  accessorMap.set(oldIndex, newIndex);
  return document.accessors[oldIndex];
});
for (const mesh of document.meshes ?? []) {
  for (const primitive of mesh.primitives ?? []) {
    if (primitive.indices !== undefined) primitive.indices = accessorMap.get(primitive.indices);
    for (const [attribute, index] of Object.entries(primitive.attributes ?? {})) primitive.attributes[attribute] = accessorMap.get(index);
  }
}
for (const skin of document.skins ?? []) {
  if (skin.inverseBindMatrices !== undefined) skin.inverseBindMatrices = accessorMap.get(skin.inverseBindMatrices);
}
for (const animation of document.animations ?? []) {
  for (const sampler of animation.samplers) {
    sampler.input = accessorMap.get(sampler.input);
    sampler.output = accessorMap.get(sampler.output);
  }
}

const binaryParts = [];
const outputViews = [];
let binaryLength = 0;
const typeComponents = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const componentBytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
function appendRange(oldOffset, byteLength, sourceView = {}) {
  const alignment = (4 - (binaryLength % 4)) % 4;
  if (alignment) {
    binaryParts.push(Buffer.alloc(alignment));
    binaryLength += alignment;
  }
  const newIndex = outputViews.length;
  outputViews.push({ buffer: 0, byteOffset: binaryLength, byteLength, ...(sourceView.byteStride ? { byteStride: sourceView.byteStride } : {}) });
  binaryParts.push(binary.subarray(oldOffset, oldOffset + byteLength));
  binaryLength += byteLength;
  return newIndex;
}
for (const accessor of document.accessors) {
  if (!Number.isInteger(accessor.bufferView)) continue;
  const sourceView = document.bufferViews[accessor.bufferView];
  const elementSize = componentBytes[accessor.componentType] * typeComponents[accessor.type];
  const stride = sourceView.byteStride ?? elementSize;
  const byteLength = accessor.count === 0 ? 0 : (accessor.count - 1) * stride + elementSize;
  const oldOffset = (sourceView.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  accessor.bufferView = appendRange(oldOffset, byteLength, sourceView);
  delete accessor.byteOffset;
}
for (const image of document.images ?? []) {
  if (!Number.isInteger(image.bufferView)) continue;
  const sourceView = document.bufferViews[image.bufferView];
  image.bufferView = appendRange(sourceView.byteOffset ?? 0, sourceView.byteLength, sourceView);
}
document.bufferViews = outputViews;
document.buffers[0].byteLength = binaryLength;

const json = Buffer.from(JSON.stringify(document));
const jsonPadding = (4 - (json.length % 4)) % 4;
const jsonChunk = Buffer.concat([json, Buffer.alloc(jsonPadding, 0x20)]);
const packedBinary = Buffer.concat([...binaryParts, Buffer.alloc((4 - (binaryLength % 4)) % 4)]);
const output = Buffer.alloc(12 + 8 + jsonChunk.length + 8 + packedBinary.length);
output.write('glTF', 0, 'ascii');
output.writeUInt32LE(2, 4);
output.writeUInt32LE(output.length, 8);
output.writeUInt32LE(jsonChunk.length, 12);
output.writeUInt32LE(0x4e4f534a, 16);
jsonChunk.copy(output, 20);
const binaryHeaderOffset = 20 + jsonChunk.length;
output.writeUInt32LE(packedBinary.length, binaryHeaderOffset);
output.writeUInt32LE(0x004e4942, binaryHeaderOffset + 4);
packedBinary.copy(output, binaryHeaderOffset + 8);
fs.writeFileSync(outputPath, output);
console.log(`${inputPath}: ${source.length} bytes -> ${outputPath}: ${output.length} bytes`);
