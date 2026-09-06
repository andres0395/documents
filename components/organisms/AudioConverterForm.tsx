"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AudioDropzone } from "@/components/molecules/AudioDropzone";
import { Button } from "@/components/atoms/Button";
import { Label } from "@/components/atoms/Label";
import { cn } from "@/lib/cn";

const BITRATE_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 64, label: "64 kbps — Bajo (voz)" },
  { value: 96, label: "96 kbps — Bajo (voz)" },
  { value: 128, label: "128 kbps — Estándar" },
  { value: 192, label: "192 kbps — Buena calidad" },
  { value: 256, label: "256 kbps — Alta calidad" },
  { value: 320, label: "320 kbps — Máxima calidad" },
];

const MAX_BYTES = 25 * 1024 * 1024;

type Status =
  | { kind: "idle" }
  | { kind: "converting" }
  | { kind: "done"; fileName: string }
  | { kind: "error"; message: string };

function safeFileNameFromHeader(
  contentDisposition: string | null,
  fallback: string,
): string {
  if (!contentDisposition) return fallback;
  // Server puede mandar `filename="..."` o `filename*=UTF-8''...`
  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      // ignore
    }
  }
  const plain = contentDisposition.match(/filename="?([^";]+)"?/i);
  return plain?.[1] ?? fallback;
}

function fallbackName(original: string): string {
  const lastDot = original.lastIndexOf(".");
  const base = lastDot > 0 ? original.slice(0, lastDot) : original;
  return `${base || "audio"}.mp3`;
}

export function AudioConverterForm() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [bitrate, setBitrate] = useState<number>(192);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [fileError, setFileError] = useState<string | undefined>();

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!file) {
      setFileError("Seleccioná un archivo de audio");
      return;
    }

    if (file.size > MAX_BYTES) {
      setFileError(`El archivo supera los ${MAX_BYTES / 1024 / 1024} MB`);
      return;
    }

    setFileError(undefined);
    setStatus({ kind: "converting" });

    const formData = new FormData();
    formData.append("file", file);
    formData.append("bitrate", String(bitrate));

    try {
      const response = await fetch("/api/convert-audio", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        // 401 = sesión expirada / cookie inválida. Mandamos al login
        // preservando el path de retorno para no perder el flujo del usuario.
        if (response.status === 401) {
          router.push(`/login?next=${encodeURIComponent("/convertir")}`);
          return;
        }
        let message = `Error ${response.status}`;
        try {
          const data = (await response.json()) as { error?: string };
          if (data?.error) message = data.error;
        } catch {
          // ignore
        }
        setStatus({ kind: "error", message });
        return;
      }

      const outputName = safeFileNameFromHeader(
        response.headers.get("Content-Disposition"),
        fallbackName(file.name),
      );

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = outputName;
      document.body.appendChild(a);
      a.click();
      a.remove();

      // Liberamos el object URL después de un tick para asegurar que la
      // descarga se haya disparado en todos los navegadores.
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      setStatus({ kind: "done", fileName: outputName });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error desconocido";
      setStatus({ kind: "error", message });
    }
  };

  const isConverting = status.kind === "converting";

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-5 rounded-lg border border-zinc-800 bg-zinc-900/40 p-5 sm:p-6"
    >
      <AudioDropzone
        label="Archivo de audio"
        selectedFile={file}
        onFileChange={(next) => {
          setFile(next);
          if (fileError) setFileError(undefined);
          if (status.kind === "error" || status.kind === "done") {
            setStatus({ kind: "idle" });
          }
        }}
        error={fileError}
      />

      <div className="flex flex-col gap-2">
        <Label htmlFor="bitrate">Calidad (bitrate)</Label>
        <select
          id="bitrate"
          name="bitrate"
          value={bitrate}
          onChange={(event) => setBitrate(Number(event.target.value))}
          disabled={isConverting}
          className={cn(
            "h-10 rounded-md border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400",
            "disabled:cursor-not-allowed disabled:opacity-70",
          )}
        >
          {BITRATE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        disabled={isConverting || !file}
      >
        {isConverting ? "Convirtiendo…" : "Convertir a MP3"}
      </Button>

      {status.kind === "done" ? (
        <p
          role="status"
          className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300"
        >
          ✓ Conversión exitosa. <strong>{status.fileName}</strong>{" "}
          debería estar en tu carpeta de descargas.
        </p>
      ) : null}

      {status.kind === "error" ? (
        <p
          role="alert"
          className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
        >
          {status.message}
        </p>
      ) : null}
    </form>
  );
}