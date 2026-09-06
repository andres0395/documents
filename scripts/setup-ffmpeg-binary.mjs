/**
 * Copia el binario estático de FFmpeg a una ruta estable del repo
 * (`.bin/ffmpeg`) para entornos de deploy donde `node_modules/.pnpm/...`
 * puede no sobrevivir al bundling (ej. Vercel).
 *
 * Pensado para correr en `postinstall` y `prebuild`:
 *
 *   "scripts": {
 *     "postinstall": "node scripts/setup-ffmpeg-binary.mjs",
 *     "prebuild":    "node scripts/setup-ffmpeg-binary.mjs"
 *   }
 *
 * El binario está excluido de git (`.gitignore` lo cubre) y se regenera
 * en cada install / build a partir de `ffmpeg-static`.
 *
 * Si por algún motivo no se encuentra el binario, NO fallamos el
 * install: sólo logueamos. La conversión de audio fallará en runtime
 * con un mensaje claro en vez de romper el deploy entero.
 */
import { existsSync, mkdirSync, copyFileSync, chmodSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const TARGET_DIR = path.join(REPO_ROOT, ".bin");
const TARGET_PATH = path.join(TARGET_DIR, process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");

function locateSourceBinary() {
  // 1. Lo que devuelva `ffmpeg-static` (resuelve a `node_modules/.../ffmpeg`).
  try {
    const requireFromHere = createRequire(import.meta.url);
    const pkgPath = requireFromHere.resolve("ffmpeg-static/package.json");
    const resolved = path.join(path.dirname(pkgPath), "ffmpeg");
    if (existsSync(resolved)) return resolved;
  } catch {
    // ignore
  }
  return null;
}

function main() {
  const source = locateSourceBinary();
  if (!source) {
    console.warn(
      "[setup-ffmpeg] ⚠️  No se encontró el binario de ffmpeg-static. " +
        "La conversión de audio no funcionará hasta que se instale correctamente.",
    );
    return;
  }

  if (!existsSync(TARGET_DIR)) {
    mkdirSync(TARGET_DIR, { recursive: true });
  }

  // Si ya existe y el source no cambió de tamaño/mtime, no copiamos de nuevo.
  if (existsSync(TARGET_PATH)) {
    try {
      const a = statSync(source);
      const b = statSync(TARGET_PATH);
      if (a.size === b.size && Math.abs(a.mtimeMs - b.mtimeMs) < 1000) {
        console.log(`[setup-ffmpeg] ✓ Binario actualizado en ${TARGET_PATH}`);
        return;
      }
    } catch {
      // ignore y copiamos de nuevo
    }
  }

  copyFileSync(source, TARGET_PATH);
  // Forzamos el bit +x. Algunos sistemas (especialmente Windows en
  // cross-dev) lo pierden al copiar. Es un no-op en Windows.
  try {
    chmodSync(TARGET_PATH, 0o755);
  } catch {
    // ignore
  }

  console.log(`[setup-ffmpeg] ✓ Binario copiado: ${source} → ${TARGET_PATH}`);
}

main();