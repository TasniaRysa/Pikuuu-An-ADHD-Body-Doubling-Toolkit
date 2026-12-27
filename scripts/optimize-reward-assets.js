import fs from "node:fs/promises";
import sharp from "sharp";

const assets = ["coin.png", "diamond.png", "treasure.png"];

async function removeEdgeBackground(input) {
  const image = sharp(input).ensureAlpha();
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  const rgba = Buffer.from(data);
  const { width, height, channels } = info;

  const background = [rgba[0], rgba[1], rgba[2], rgba[3]];
  const visited = new Uint8Array(width * height);
  const queue = [];

  for (let y = 0; y < height; y += 1) {
    queue.push(y * width);
    queue.push(y * width + width - 1);
  }
  for (let x = 0; x < width; x += 1) {
    queue.push(x);
    queue.push((height - 1) * width + x);
  }

  const threshold = 38;
  const indexDistance = (index) => {
    const offset = index * channels;
    return Math.sqrt(
      (rgba[offset] - background[0]) ** 2 +
      (rgba[offset + 1] - background[1]) ** 2 +
      (rgba[offset + 2] - background[2]) ** 2,
    );
  };

  while (queue.length) {
    const index = queue.pop();
    if (visited[index]) continue;
    visited[index] = 1;
    if (indexDistance(index) > threshold) continue;
    rgba[index * channels + 3] = 0;

    const x = index % width;
    const y = Math.floor(index / width);
    if (x > 0) queue.push(index - 1);
    if (x + 1 < width) queue.push(index + 1);
    if (y > 0) queue.push(index - width);
    if (y + 1 < height) queue.push(index + width);
  }

  return sharp(rgba, { raw: { width, height, channels } }).trim().resize({
    width: 256,
    height: 256,
    fit: "inside",
    withoutEnlargement: true,
  }).png({ compressionLevel: 9, palette: true, colours: 256 }).toBuffer();
}

for (const name of assets) {
  const path = new URL(`../assets/${name}`, import.meta.url);
  const input = Buffer.from(await fs.readFile(path));
  const optimized = await removeEdgeBackground(input);

  if (optimized.length >= 100 * 1024) {
    throw new Error(`${name} is ${optimized.length} bytes; reward assets must remain below 100 KB.`);
  }

  const metadata = await sharp(optimized).metadata();
  if (metadata.hasAlpha !== true) {
    throw new Error(`${name} did not retain transparency.`);
  }

  await fs.writeFile(path, optimized);
  console.log(`${name}: ${metadata.width}x${metadata.height}, ${optimized.length} bytes, transparent`);
}
