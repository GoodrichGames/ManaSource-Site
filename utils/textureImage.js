/**
 * Downloads an image and decodes it off the main thread, ready to upload as a WebGL texture.
 * Uploading an <img> element instead makes the browser decode it again on the main thread.
 *
 * Set isColour to false for data images such as normal maps, whose values must stay exact.
 */
export async function loadTextureImage(src, { isColour = true } = {}) {
  const response = await fetch(src);
  if (!response.ok) throw new Error(`${response.status} ${src}`);
  return createImageBitmap(await response.blob(), {
    premultiplyAlpha: 'none',
    colorSpaceConversion: isColour ? 'default' : 'none',
  });
}
