"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { Label } from "@/components/atoms/Label";
import { cn } from "@/lib/cn";

interface FileUploadProps {
  name: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  defaultFileName?: string;
  defaultFileUrl?: string | null;
  defaultFileMime?: string | null;
  accept?: string;
  maxFileSizeBytes: number;
}

const IMAGE_MIME_PREFIX = "image/";

function looksLikeImage(mime: string | null | undefined): boolean {
  return typeof mime === "string" && mime.startsWith(IMAGE_MIME_PREFIX);
}

export function FileUpload({
  name,
  label,
  required,
  error,
  hint,
  defaultFileName,
  defaultFileUrl,
  defaultFileMime,
  maxFileSizeBytes,
  accept = "image/png,image/jpeg,image/webp",
}: FileUploadProps) {
  const inputId = useId();
  const [fileName, setFileName] = useState<string | null>(
    defaultFileName ?? null,
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sizeError, setSizeError] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const maxFileSizeMb = maxFileSizeBytes / (1024 * 1024);
  const fileError = sizeError || error;

  // Local object URL for the freshly picked file. Revoked on unmount or
  // when the user picks a different file so we never leak memory.
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    const message = file && file.size > maxFileSizeBytes
      ? `El archivo no puede superar los ${maxFileSizeMb} MB`
      : "";
    event.currentTarget.setCustomValidity(message);
    setSizeError(message);

    if (!file) {
      setFileName(defaultFileName ?? null);
      setPreviewUrl(null);
      return;
    }

    setFileName(file.name);
    setPreviewUrl(!message && looksLikeImage(file.type) ? URL.createObjectURL(file) : null);
  };

  const handleClear = () => {
    if (inputRef.current) {
      inputRef.current.value = "";
      inputRef.current.setCustomValidity("");
    }
    setSizeError("");
    setFileName(defaultFileName ?? null);
    setPreviewUrl(null);
  };

  // Show the freshly picked file if there is one; otherwise show whatever
  // was already stored on the cita (only when it's an image).
  const shownPreviewUrl = previewUrl ?? (looksLikeImage(defaultFileMime) ? defaultFileUrl ?? null : null);
  const hasPreview = Boolean(shownPreviewUrl);

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={inputId} required={required}>
        {label}
      </Label>

      <div
        className={cn(
          "flex items-center gap-3 rounded-md border border-dashed bg-zinc-900/50 px-3 py-2.5",
          fileError
            ? "border-red-500"
            : "border-zinc-700 hover:border-zinc-600",
        )}
      >
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          aria-invalid={Boolean(fileError)}
          aria-describedby={`${inputId}-feedback`}
          className="block w-full text-sm text-zinc-300
            file:mr-3 file:rounded-md file:border-0
            file:bg-indigo-500 file:px-3 file:py-1.5
            file:text-sm file:font-medium file:text-white
            hover:file:bg-indigo-400 file:cursor-pointer
            focus-visible:outline-none"
        />
        {fileName ? (
          <button
            type="button"
            onClick={handleClear}
            className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
            aria-label="Quitar archivo seleccionado"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        ) : null}
      </div>

      {hasPreview ? (
        <a
          href={shownPreviewUrl!}
          target="_blank"
          rel="noopener noreferrer"
          className="group block w-fit overflow-hidden rounded-md border border-zinc-800 bg-zinc-900/60 transition-colors hover:border-indigo-500"
          title="Clic para ver en tamaño completo"
        >
          <Image
            src={shownPreviewUrl!}
            alt={fileName ?? "Vista previa"}
            width={320}
            height={128}
            className="block h-32 w-auto max-w-xs object-cover transition-transform group-hover:scale-[1.02]"
            unoptimized
          />
        </a>
      ) : null}

      {fileName && defaultFileUrl && !previewUrl ? (
        <p className="text-xs text-zinc-500">
          Archivo actual: <span className="text-zinc-300">{fileName}</span>.
          Sube uno nuevo para reemplazarlo.
        </p>
      ) : null}

      {fileError ? (
        <p
          id={`${inputId}-feedback`}
          role="alert"
          className="text-xs font-medium text-red-400"
        >
          {fileError}
        </p>
      ) : (
        <p id={`${inputId}-feedback`} className="text-xs text-zinc-500">
          {hint ?? `Imágenes (PNG, JPG, WEBP). Máximo ${maxFileSizeMb} MB.`}
        </p>
      )}
    </div>
  );
}
