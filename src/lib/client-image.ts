"use client";

/** Kompres gambar dari File atau HTMLVideoElement ke base64 JPEG ringan (<250 KB). */
export async function compressFileToDataUrl(
  file: File,
  maxSide = 960,
  quality = 0.78
): Promise<string> {
  if (file.type === "application/pdf") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Gagal membaca berkas PDF."));
      reader.readAsDataURL(file);
    });
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", quality);
}

/** Tangkap frame dari kamera depan dengan watermark waktu WIB & nama lokasi. */
export function captureVideoFrameWithWatermark(
  video: HTMLVideoElement,
  watermarkText: string,
  subText: string
): string {
  const size = Math.min(video.videoWidth || 640, video.videoHeight || 640);
  const sx = ((video.videoWidth || 640) - size) / 2;
  const sy = ((video.videoHeight || 640) - size) / 2;

  const target = 720;
  const canvas = document.createElement("canvas");
  canvas.width = target;
  canvas.height = target;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas kamera gagal diinisialisasi.");

  // Mirror horizontal untuk kamera depan agar natural seperti cermin
  ctx.save();
  ctx.translate(target, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, sx, sy, size, size, 0, 0, target, target);
  ctx.restore();

  // Watermark bar bawah
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fillRect(0, target - 84, target, 84);

  ctx.fillStyle = "#6ffbbe";
  ctx.font = "bold 22px monospace";
  ctx.fillText(watermarkText, 22, target - 48);

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "600 17px sans-serif";
  ctx.fillText(subText.slice(0, 56), 22, target - 20);

  return canvas.toDataURL("image/jpeg", 0.8);
}
