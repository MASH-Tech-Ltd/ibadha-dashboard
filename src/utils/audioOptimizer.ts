export interface OptimizedAudioResult {
  file: File;
  durationSeconds: number;
  originalBytes: number;
  optimizedBytes: number;
  wasReencoded: boolean;
}

export const getAudioDuration = (file: File): Promise<number> => {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 60;
      URL.revokeObjectURL(url);
      resolve(Math.max(1, dur));
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(60);
    };
    audio.src = url;
  });
};

/**
 * Optimizes uncompressed/large audio files in the browser when feasible
 * (e.g., WAV -> 96kbps Opus WebM), and extracts exact durationSeconds.
 * Already-compressed MP3/M4A files are forwarded directly for Cloudinary 96k MP3 transcoding.
 */
export async function optimizeAudioFile(file: File): Promise<OptimizedAudioResult> {
  const originalBytes = file.size;
  const durationSeconds = await getAudioDuration(file);

  const isUncompressedWav =
    file.type === "audio/wav" ||
    file.type === "audio/x-wav" ||
    file.name.toLowerCase().endsWith(".wav");

  const canRecordOpus =
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    (MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ||
      MediaRecorder.isTypeSupported("audio/ogg;codecs=opus"));

  // Only re-encode WAV/uncompressed files <= 90s in-browser so UI stays snappy
  if (!isUncompressedWav || !canRecordOpus || durationSeconds > 90) {
    return {
      file,
      durationSeconds,
      originalBytes,
      optimizedBytes: originalBytes,
      wasReencoded: false,
    };
  }

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

    const dest = ctx.createMediaStreamDestination();
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(dest);

    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : "audio/ogg;codecs=opus";

    const recorder = new MediaRecorder(dest.stream, {
      mimeType,
      audioBitsPerSecond: 96000,
    });

    const chunks: Blob[] = [];
    const blobPromise = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder.onerror = () => reject(new Error("Audio compression failed"));
    });

    recorder.start();
    source.start(0);
    source.onended = () => {
      if (recorder.state !== "inactive") recorder.stop();
    };

    const compressedBlob = await blobPromise;
    await ctx.close();

    if (compressedBlob.size > 0 && compressedBlob.size < originalBytes) {
      const ext = mimeType.includes("webm") ? "webm" : "ogg";
      const baseName = file.name.replace(/\.[^.]+$/, "");
      const optimizedFile = new File([compressedBlob], `${baseName}.${ext}`, {
        type: mimeType,
      });
      return {
        file: optimizedFile,
        durationSeconds,
        originalBytes,
        optimizedBytes: optimizedFile.size,
        wasReencoded: true,
      };
    }
  } catch {
    // Fallback to original file if browser audio re-encoding fails
  }

  return {
    file,
    durationSeconds,
    originalBytes,
    optimizedBytes: originalBytes,
    wasReencoded: false,
  };
}
