/**
 * Route Handler para convertir audio a MP3.
 *
 * Recibe `multipart/form-data` con:
 *   - `file`: archivo de audio en cualquier formato soportado por FFmpeg
 *   - `bitrate` (opcional): bitrate en kbps (64/96/128/192/256/320)
 *
 * Responde con el MP3 (`audio/mpeg`) y la cabecera
 * `Content-Disposition: attachment` para que el navegador descargue el
 * archivo directamente, sin persistirlo en R2 ni en ningún storage.
 *
 * Autenticación: el proxy excluye `/api/*` (ver `proxy.ts`), por lo
 * que validamos la sesión acá manualmente. Devolvemos 401 si el
 * request no trae cookie de sesión válida.
 *
 * El límite de tamaño está controlado por `next.config.ts`
 * (`serverActions.bodySizeLimit`). Este Route Handler usa el límite por
 * defecto de `route.ts` (4 MB). Si necesitás audios más grandes,
 * configurá `bodySize` para la ruta vía `route segment config`.
 */

import { NextResponse, type NextRequest } from "next/server";
import { convertAudioToMp3 } from "@/services/audio-converter";
import { getCurrentSession } from "@/lib/auth/get-current-session";

// Límite razonable para evitar timeouts de serverless y OOM.
const MAX_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60; // segundos

function sanitizeFilename(name: string): string {
  // Sólo nos quedamos con la "basename" y caracteres seguros para el header.
  const base = name.split(/[\\/]/).pop() ?? "audio";
  return base.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 100) || "audio";
}

export async function POST(request: NextRequest) {
  // Auth: `/api/*` está excluido del proxy, así que validamos la
  // sesión manualmente. 401 con cuerpo JSON para que el cliente pueda
  // distinguir "no autenticado" de "archivo inválido".
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Necesitás iniciar sesión para convertir audio." },
      { status: 401 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "No se pudo leer el cuerpo del request. Se esperaba multipart/form-data." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Falta el archivo de audio en el campo 'file'." },
      { status: 400 },
    );
  }

  if (file.size === 0) {
    return NextResponse.json(
      { error: "El archivo está vacío." },
      { status: 400 },
    );
  }

  if (file.size > MAX_INPUT_BYTES) {
    return NextResponse.json(
      {
        error: `El archivo supera el límite de ${MAX_INPUT_BYTES / 1024 / 1024} MB.`,
      },
      { status: 413 },
    );
  }

  const bitrateRaw = formData.get("bitrate");
  let bitrateKbps: number | undefined;
  if (typeof bitrateRaw === "string" && bitrateRaw.length > 0) {
    const parsed = Number.parseInt(bitrateRaw, 10);
    if (Number.isFinite(parsed) && parsed > 0) bitrateKbps = parsed;
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const originalName = sanitizeFilename(file.name || "audio");

    const { mp3Buffer, outputName } = await convertAudioToMp3({
      buffer,
      originalName,
      bitrateKbps,
    });

    // Convertimos el nombre a ASCII-safe para el header
    // (Content-Disposition sólo soporta ISO-8859-1 en su forma simple).
    const asciiName = sanitizeFilename(outputName);

    return new NextResponse(new Uint8Array(mp3Buffer), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": mp3Buffer.length.toString(),
        "Content-Disposition": `attachment; filename="${asciiName}"`,
        "Cache-Control": "no-store",
        "X-Output-Filename": encodeURIComponent(outputName),
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Error desconocido durante la conversión";
    console.error(`[convert-audio] ${message}`, err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}