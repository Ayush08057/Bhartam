// Keep embedded images small even when a user selects a high-resolution photo.
// The limit applies to the encoded string that will actually go into Firestore.
const maxEncodedLength = 96 * 1024;

export async function prepareCreationImage(file, maxSide) {
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const largest = Math.max(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!largest || !context) throw Error('Image unavailable');
    for (let side = maxSide; side >= 128; side = Math.floor(side * 0.75)) {
      const ratio = Math.min(side / largest, 1);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const encoded = canvas.toDataURL('image/jpeg', 0.85);
      if (encoded.startsWith('data:image/jpeg;base64,') && encoded.length <= maxEncodedLength) {
        return encoded;
      }
    }
    throw Error('Image too large');
  } finally {
    URL.revokeObjectURL(source);
  }
}

export async function courseThumbnail({ thumbnailFile, thumbnail }, upload) {
  if (!thumbnailFile) return thumbnail || '';
  try {
    const { cdnUrl } = await upload(thumbnailFile, 'bharatm_library/thumbnails');
    if (!cdnUrl) throw Error('Storage did not return a thumbnail URL.');
    return cdnUrl;
  } catch (error) {
    // Only recover a storage authorization failure. Firestore access is still required.
    if (![401, 403].includes(error.status) || !thumbnail?.startsWith('data:image/jpeg;base64,') ||
        thumbnail.length > maxEncodedLength) throw error;
    return thumbnail;
  }
}
