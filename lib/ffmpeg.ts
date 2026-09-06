/**
 * Singleton que inicializa `fluent-ffmpeg` con el binario estático
 * provisto por `ffmpeg-static`. Se reusa durante toda la vida del
 * proceso para evitar overhead de reconfigurar el path del binario.
 *
 * Debe importarse sólo desde el runtime `nodejs` (no desde middleware /
 * edge). El binario estático se empaqueta dentro de `node_modules`
 * gracias a `pnpm-workspace.yaml` (`allowBuilds.ffmpeg-static: true`).
 */
import { existsSync } from "node:fs";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";
import ffmpeg from "fluent-ffmpeg";

const globalForFfmpeg = globalThis as unknown as {
  __ffmpegConfigured?: boolean;
  __ffmpegPath?: string;
};

const EXECUTABLE_NAME =
  process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";

/**
 * Resuelve la ruta del binario de FFmpeg probando distintas
 * ubicaciones. La primera que exista y sea ejecutable gana. Esto da
 * robustez frente a diferencias entre entornos (Vercel, Docker, macOS,
 * distintas versiones de pnpm).
 *
 * Orden de búsqueda:
 *   1. `.bin/ffmpeg` — copia local gestionada por
 *      `scripts/setup-ffmpeg-binary.mjs` (la más confiable en deploy).
 *   2. Lo que devuelva `ffmpeg-static` (su `index.js` calcula la ruta
 *      con `path.join(__dirname, 'ffmpeg')`).
 *   3. Variable de entorno `FFMPEG_PATH`.
 *   4. Fallbacks relativos a `node_modules`.
 */
function resolveFfmpegBinary(): string {
  const candidates: string[] = [];

  // 1. Binario copiado a una ruta estable del repo (ver
  //    scripts/setup-ffmpeg-binary.mjs).
  candidates.push(
    path.resolve(process.cwd(), ".bin", EXECUTABLE_NAME),
  );

  // 2. Lo que devuelva `ffmpeg-static`.
  if (typeof ffmpegPath === "string" && ffmpegPath.length > 0) {
    candidates.push(ffmpegPath);
  }

  // 3. Variable de entorno (soportada por `ffmpeg-static`).
  if (process.env.FFMPEG_PATH) {
    candidates.push(process.env.FFMPEG_PATH);
  }

  // 4. Fallbacks relativos a `node_modules`.
  candidates.push(
    path.resolve(
      process.cwd(),
      "node_modules",
      "ffmpeg-static",
      EXECUTABLE_NAME,
    ),
  );
  candidates.push(
    path.resolve(
      process.cwd(),
      ".pnpm",
      "ffmpeg-static",
      EXECUTABLE_NAME,
    ),
  );

  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `No se encontró el binario de FFmpeg. Probamos:\n` +
      candidates.map((c) => `  - ${c}`).join("\n") +
      `\nVerificá que ffmpeg-static esté correctamente instalado y que ` +
      `scripts/setup-ffmpeg-binary.mjs se haya ejecutado (postinstall / ` +
      `prebuild). Si seguís en Vercel, asegurate de que el archivo ` +
      `.bin/ffmpeg no esté excluido por .vercelignore.`,
  );
}

function configure(): void {
  if (globalForFfmpeg.__ffmpegConfigured) return;

  const resolvedPath = resolveFfmpegBinary();
  ffmpeg.setFfmpegPath(resolvedPath);
  globalForFfmpeg.__ffmpegPath = resolvedPath;

  // Sólo logueamos la primera vez por proceso.
  console.log(`[ffmpeg] Using binary at: ${resolvedPath}`);

  globalForFfmpeg.__ffmpegConfigured = true;
}

export function getFfmpeg(): typeof ffmpeg {
  configure();
  return ffmpeg;
}

export function getFfmpegPath(): string {
  configure();
  // Devolvemos la ruta que efectivamente se configuró.
  return globalForFfmpeg.__ffmpegPath ?? resolveFfmpegBinary();
}