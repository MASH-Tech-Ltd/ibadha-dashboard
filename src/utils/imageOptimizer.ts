export interface OptimizedImageResult {
  file: File;
  originalBytes: number;
  optimizedBytes: number;
  previewUrl: string;
}

/**
 * Resizes (max 800x800) and converts an image File to WebP in the browser
 * before uploading to backend/Cloudinary.
 */
export async function optimizeImageToWebp(
  file: File,
  maxDimension = 800,
  quality = 0.82,
): Promise<OptimizedImageResult> {
  const originalBytes = file.size;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to decode image"));
    };
    image.src = url;
  });

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      file,
      originalBytes,
      optimizedBytes: originalBytes,
      previewUrl: URL.createObjectURL(file),
    };
  }

  ctx.drawImage(img, 0, 0, width, height);

  const webpBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((blob) => resolve(blob), "image/webp", quality),
  );

  if (!webpBlob) {
    return {
      file,
      originalBytes,
      optimizedBytes: originalBytes,
      previewUrl: URL.createObjectURL(file),
    };
  }

  const baseName = file.name.replace(/\.[^.]+$/, "");
  const webpFile = new File([webpBlob], `${baseName}.webp`, {
    type: "image/webp",
  });

  return {
    file: webpFile,
    originalBytes,
    optimizedBytes: webpFile.size,
    previewUrl: URL.createObjectURL(webpFile),
  };
}
