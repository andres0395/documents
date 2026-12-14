import { S3ServiceException } from "@aws-sdk/client-s3";
import { cloudflareR2Service, R2ConfigurationError } from "@/lib/cloudflare-r2/service";

export interface UploadedFile {
  key: string;
  fileName: string;
  url: string;
  mimeType: string;
}

export class CloudflareR2UploadError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "CloudflareR2UploadError";
  }
}

/**
 * Thin wrapper over the raw cloudflareR2Service. Translates infra-level
 * exceptions into a domain-level error so callers (services) don't depend
 * on the lib layer.
 */
export const cloudflareR2 = {
  async uploadAppointmentFile(params: {
    folderName: string;
    file: { buffer: Buffer; filename: string; mimeType?: string };
  }): Promise<UploadedFile> {
    try {
      const contentType =
        params.file.mimeType && params.file.mimeType.trim().length > 0
          ? params.file.mimeType
          : "application/octet-stream";

      const result = await cloudflareR2Service.uploadClientDocument({
        clientFolderName: params.folderName,
        document: params.file.buffer,
        documentFilename: params.file.filename,
        contentType,
      });
      return {
        key: result.key,
        fileName: result.fileName,
        url: result.url,
        mimeType: result.contentType,
      };
    } catch (err) {
      console.error("[r2:appointment-upload] Falló la carga del adjunto", {
        error: err instanceof Error ? err.name : "UnknownError",
        missingVariable: err instanceof R2ConfigurationError ? err.variable : undefined,
        status: err instanceof S3ServiceException ? err.$metadata.httpStatusCode : undefined,
        requestId: err instanceof S3ServiceException ? err.$metadata.requestId : undefined,
        sizeBytes: params.file.buffer.byteLength,
      });
      throw new CloudflareR2UploadError(
        "No se pudo subir la foto. Intenta otra vez o guarda la cita sin adjunto.",
        err,
      );
    }
  },
};
