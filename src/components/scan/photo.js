import { cleanUp, isFullFrame, straighten } from "./straighten";

// Enough for sharp print on A4 (about 200 dots per inch) without exhausting a phone's memory.
const MAX_SIDE = 2400;
const QUALITY = 0.85;

function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const toJpeg = (canvas) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no picture"))), "image/jpeg", QUALITY));

/** Draws a photo upright on white, turned by quarter turns and no larger than needed. */
async function draw(blob, quarterTurns = 0) {
  const image = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const w = Math.round(image.width * scale);
  const h = Math.round(image.height * scale);
  const canvas = quarterTurns % 2 ? newCanvas(h, w) : newCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((quarterTurns * Math.PI) / 2);
  ctx.drawImage(image, -w / 2, -h / 2, w, h);
  image.close();
  return canvas;
}

export const preparePhoto = async (file) => toJpeg(await draw(file));
export const turnPhoto = async (blob) => toJpeg(await draw(blob, 1));

/** The finished page: straightened, and cleaned up when asked. */
export async function makePage(photo, corners, clean) {
  let canvas = await draw(photo);
  if (!isFullFrame(corners) || clean) {
    let picture = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    if (!isFullFrame(corners)) {
      picture = straighten(picture, corners.map(({ x, y }) => ({ x: x * canvas.width, y: y * canvas.height })));
    }
    if (clean) cleanUp(picture);
    canvas = newCanvas(picture.width, picture.height);
    canvas.getContext("2d").putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
  }
  return { blob: await toJpeg(canvas), width: canvas.width, height: canvas.height };
}
