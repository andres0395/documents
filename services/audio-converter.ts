/**
 * Servicio de conversión de audio. Aísla toda la lógica de FFmpeg de los
 * Route Handlers / Server Actions, manteniendo la arquitectura en
 * capas: UI → Route Handler → Service → FFmpeg.
 */
import { Readable } from "node:stream";
import { getFfmpeg } from "@/lib/ffmpeg";

export interface ConvertToMp3Input {
  buffer: Buffer;
  originalName: string;
  bitrateKbps?: number;
}

export interface ConvertToMp3Result {
  mp3Buffer: Buffer;
  outputName: string;
}

/**
 * Bitrates permitidos (en kbps). MP3 sólo define CBR de forma nativa;
 * mantenemos un set razonable para evitar audios absurdamente grandes o
 * de muy baja calidad.
 */
const ALLOWED_BITRATES = [64, 96, 128, 192, 256, 320] as const;
const DEFAULT_BITRATE_KBPS = 192;

function normalizeBitrate(value: number | undefined): number {
  if (value === undefined) return DEFAULT_BITRATE_KBPS;
  if (ALLOWED_BITRATES.includes(value as (typeof ALLOWED_BITRATES)[number])) {
    return value;
  }
  return DEFAULT_BITRATE_KBPS;
}

/**
 * Quita la extensión del nombre y la reemplaza por `.mp3`. Si el
 * nombre no tenía extensión, simplemente lo agrega.
 */
function buildMp3FileName(originalName: string): string {
  const lastDot = originalName.lastIndexOf(".");
  const base = lastDot > 0 ? originalName.slice(0, lastDot) : originalName;
  const cleaned = base.trim() || "audio";
  return `${cleaned}.mp3`;
}

/**
 * Convierte cualquier formato de audio soportado por FFmpeg (WAV, M4A,
 * OGG, FLAC, AAC, OPUS, WMA, AIFF, etc.) a MP3 (libmp3lame).
 *
 * Implementación en memoria: el archivo llega como Buffer, lo
 * escribimos a un pipe de stdin de FFmpeg y capturamos el MP3 desde
 * stdout. Esto evita tocar el filesystem.
 */
export async function convertAudioToMp3(
  input: ConvertToMp3Input,
): Promise<ConvertToMp3Result> {
  const bitrate = normalizeBitrate(input.bitrateKbps);
  const ffmpeg = getFfmpeg();

  const chunks: Buffer[] = [];

  await new Promise<void>((resolve, reject) => {
    const command = ffmpeg()
      // `-f` se omite: FFmpeg detecta el formato por contenido (probing).
      // `-i pipe:0` lee desde stdin (un Buffer pasado como Readable).
      .input(Readable.from(input.buffer))
      .audioCodec("libmp3lame")
      .audioBitrate(`${bitrate}k`)
      .audioChannels(2)
      .audioFrequency(44100)
      .format("mp3")
      .on("error", (err: Error) => {
        reject(
          new Error(
            `No se pudo convertir el audio a MP3: ${err.message}`,
          ),
        );
      })
      .on("end", () => resolve())
      .pipe();

    command.on("data", (chunk: Buffer) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    command.on("end", () => resolve());
  });

  const mp3Buffer = Buffer.concat(chunks);

  if (mp3Buffer.length === 0) {
    throw new Error(
      "La conversión produjo un archivo vacío. Verificá que el formato de entrada sea válido.",
    );
  }

  return {
    mp3Buffer,
    outputName: buildMp3FileName(input.originalName),
  };
}