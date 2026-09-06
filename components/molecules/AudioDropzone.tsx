"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Label } from "@/components/atoms/Label";
import { cn } from "@/lib/cn";

interface AudioDropzoneProps {
  /** Etiqueta visible del campo. */
  label: string;
  /** Mensaje de error a mostrar (validación Zod, etc). */
  error?: string;
  /** Texto de ayuda debajo del campo. */
  hint?: string;
  /** Tipos MIME aceptados (atributo `accept` del input). */
  accept?: string;
  /** Callback cuando el usuario selecciona / limpia un archivo. */
  onFileChange: (file: File | null) => void;
  /** Archivo actualmente seleccionado (controlado). */
  selectedFile: File | null;
}

const DEFAULT_ACCEPT = "audio/*";
const DEFAULT_HINT =
  "Cualquier formato de audio (WAV, M4A, OGG, FLAC, AAC, OPUS, etc.). Máximo 25 MB.";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AudioDropzone({
  label,
  error,
  hint,
  accept = DEFAULT_ACCEPT,
  onFileChange,
  selectedFile,
}: AudioDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Si el archivo seleccionado se "limpia" desde fuera, sincronizamos
  // el `<input type="file">` para que el form no arrastre datos viejos.
  useEffect(() => {
    if (!selectedFile && inputRef.current) {
      inputRef.current.value = "";
    }
  }, [selectedFile]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    onFileChange(file);
  };

  const handleClear = () => {
    if (inputRef.current) inputRef.current.value = "";
    onFileChange(null);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    if (file) onFileChange(file);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={inputId}>{label}</Label>

      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-md border border-dashed bg-zinc-900/50 px-4 py-8 text-center transition-colors",
          error
            ? "border-red-500"
            : isDragging
              ? "border-indigo-500 bg-indigo-500/5"
              : "border-zinc-700 hover:border-zinc-600",
        )}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="text-zinc-500"
        >
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>

        {selectedFile ? (
          <div className="flex flex-col items-center gap-2">
            <p className="text-sm font-medium text-zinc-200">
              {selectedFile.name}
            </p>
            <p className="text-xs text-zinc-500">
              {formatBytes(selectedFile.size)}
              {selectedFile.type ? ` · ${selectedFile.type}` : ""}
            </p>
          </div>
        ) : (
          <p className="text-sm text-zinc-400">
            Arrastrá un archivo de audio aquí o hacé clic en{" "}
            <span className="font-medium text-zinc-200">seleccionar</span>.
          </p>
        )}

        <input
          ref={inputRef}
          id={inputId}
          name="file"
          type="file"
          accept={accept}
          onChange={handleChange}
          className="block w-full max-w-xs text-sm text-zinc-300
            file:mr-3 file:rounded-md file:border-0
            file:bg-indigo-500 file:px-3 file:py-1.5
            file:text-sm file:font-medium file:text-white
            hover:file:bg-indigo-400 file:cursor-pointer
            focus-visible:outline-none"
        />
      </div>

      {selectedFile ? (
        <button
          type="button"
          onClick={handleClear}
          className="self-start rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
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

      {error ? (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="text-xs font-medium text-red-400"
        >
          {error}
        </p>
      ) : (
        <p className="text-xs text-zinc-500">{hint ?? DEFAULT_HINT}</p>
      )}
    </div>
  );
}