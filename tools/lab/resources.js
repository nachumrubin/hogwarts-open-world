export function releaseModel(root) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set(),
    skeletons = new Set();
  root.traverse((node) => {
    if (node.geometry) geometries.add(node.geometry);
    if (node.skeleton) skeletons.add(node.skeleton);
    for (const material of [node.material].flat().filter(Boolean)) {
      materials.add(material);
      for (const value of Object.values(material))
        if (value?.isTexture) textures.add(value);
    }
  });
  for (const item of [...geometries, ...materials, ...textures, ...skeletons])
    item.dispose();
  for (const image of new Set([...textures].map((texture) => texture.image)))
    image?.close?.();
  root.removeFromParent();
}

export async function modelBytes(url) {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error("Model download failed (" + response.status + ").");
  const bytes = await response.arrayBuffer();
  // Some web servers decompress .gz automatically.
  if (new Uint8Array(bytes)[0] !== 31) return bytes;
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}
