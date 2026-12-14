import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { GetObjectCommand } from "@aws-sdk/client-s3";

type CloudflareR2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  endpoint: string;
  publicBaseUrl: string | null;
};

type UploadClientDocumentParams = {
  clientFolderName: string;
  document: Buffer;
  documentFilename: string;
  contentType: string;
};

type UploadClientDocumentResult = {
  key: string;
  bucket: string;
  fileName: string;
  contentType: string;
  url: string;
};

export class R2ConfigurationError extends Error {
  constructor(public readonly variable: string) {
    super(`Missing environment variable: ${variable}`);
    this.name = "R2ConfigurationError";
  }
}

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new R2ConfigurationError(name);
  return value;
}

function getCloudflareR2Config(): CloudflareR2Config {
  const accountId = getRequiredEnv("CLOUDFLARE_R2_ACCOUNT_ID");
  const explicitEndpoint = process.env.CLOUDFLARE_R2_ENDPOINT?.trim();
  return {
    accountId,
    accessKeyId: getRequiredEnv("CLOUDFLARE_R2_ACCESS_KEY_ID"),
    secretAccessKey: getRequiredEnv("CLOUDFLARE_R2_SECRET_ACCESS_KEY"),
    bucketName: getRequiredEnv("CLOUDFLARE_R2_BUCKET_NAME"),
    endpoint:
      explicitEndpoint && explicitEndpoint.length > 0
        ? explicitEndpoint.replace(/\/$/, "")
        : `https://${accountId}.r2.cloudflarestorage.com`,
    publicBaseUrl: process.env.CLOUDFLARE_R2_PUBLIC_BASE_URL || null,
  };
}

function sanitizeObjectKeyPart(value: string): string {
  return value
    .trim()
    .replace(/[\\/\s]+/g, "-")
    .replace(/[^\w\-\.]/g, "")
    .slice(0, 120);
}

function guessContentType(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (!ext) return "application/octet-stream";
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  return "application/octet-stream";
}

function guessExtensionFromContentType(contentType: string, fallbackFilename: string): string {
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
  };
  if (map[contentType]) return map[contentType];
  const ext = fallbackFilename.split(".").pop()?.toLowerCase();
  return ext || "bin";
}

function buildObjectKey(params: {
  clientFolderName: string;
  documentFilename: string;
  contentType: string;
}): string {
  const folder = sanitizeObjectKeyPart(params.clientFolderName) || "client";
  const base = sanitizeObjectKeyPart(
    params.documentFilename.replace(/\.[^.]+$/, ""),
  ) || "file";
  const ext = guessExtensionFromContentType(params.contentType, params.documentFilename);

  const uniqueId = crypto.randomUUID();
  const safeBase = base.slice(0, 80);
  return `${folder}/${Date.now()}-${uniqueId}-${safeBase}.${ext}`;
}

let cachedClient: S3Client | null = null;

async function getR2Client(): Promise<S3Client> {
  if (cachedClient) return cachedClient;

  const config = getCloudflareR2Config();

  cachedClient = new S3Client({
    region: "auto",
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  return cachedClient;
}

export const cloudflareR2Service = {
  uploadClientDocument: async (
    params: UploadClientDocumentParams,
  ): Promise<UploadClientDocumentResult> => {
    const config = getCloudflareR2Config();
    const client = await getR2Client();

    const contentType = params.contentType || guessContentType(params.documentFilename);
    const key = buildObjectKey({
      clientFolderName: params.clientFolderName,
      documentFilename: params.documentFilename,
      contentType,
    });

    await client.send(
      new PutObjectCommand({
        Bucket: config.bucketName,
        Key: key,
        Body: params.document,
        ContentType: contentType,
        ContentLength: params.document.byteLength,
      }),
    );

    const url =
      config.publicBaseUrl
        ? `${config.publicBaseUrl.replace(/\/$/, "")}/${key}`
        : await getSignedUrl(
            client,
            new GetObjectCommand({ Bucket: config.bucketName, Key: key }),
            { expiresIn: 60 * 60 * 24 * 7 },
          );

    return {
      key,
      bucket: config.bucketName,
      fileName: params.documentFilename,
      contentType,
      url,
    };
  },
};
