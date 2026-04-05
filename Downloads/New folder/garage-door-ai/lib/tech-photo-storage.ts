import path from "path";
import { promises as fs } from "fs";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { TechPhotoInput, TechStoredPhoto } from "@/types";

const TECH_PHOTO_STORAGE_PROVIDER =
  (process.env.TECH_PHOTO_STORAGE_PROVIDER || "local").trim().toLowerCase() || "local";
const TECH_UPLOADS_DIR =
  process.env.TECH_UPLOADS_DIR || path.join(process.cwd(), "data", "tech-uploads");
const TECH_S3_BUCKET = process.env.TECH_S3_BUCKET || "";
const TECH_S3_REGION = process.env.TECH_S3_REGION || "us-east-1";
const TECH_S3_ENDPOINT = process.env.TECH_S3_ENDPOINT || undefined;
const TECH_S3_ACCESS_KEY_ID = process.env.TECH_S3_ACCESS_KEY_ID || "";
const TECH_S3_SECRET_ACCESS_KEY = process.env.TECH_S3_SECRET_ACCESS_KEY || "";
const TECH_S3_SESSION_TOKEN = process.env.TECH_S3_SESSION_TOKEN || undefined;
const TECH_S3_PREFIX = (process.env.TECH_S3_PREFIX || "tech-uploads").replace(/^\/+|\/+$/g, "");
const TECH_S3_FORCE_PATH_STYLE = process.env.TECH_S3_FORCE_PATH_STYLE === "true";

let cachedS3Client: S3Client | null | undefined;

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `photo_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeFileSegment(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "photo"
  );
}

function getExtensionFromMimeType(type: string) {
  if (type === "image/png") {
    return "png";
  }
  if (type === "image/webp") {
    return "webp";
  }
  return "jpg";
}

function decodeDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Invalid photo data.");
  }
  return {
    type: match[1],
    buffer: Buffer.from(match[2], "base64"),
  };
}

function getNormalizedProvider(provider?: string) {
  const normalized = (provider || TECH_PHOTO_STORAGE_PROVIDER).trim().toLowerCase();
  return normalized === "s3" ? "s3" : "local";
}

function getStorageKey(submissionId: string, fileName: string, provider: "local" | "s3") {
  if (provider === "s3") {
    return `${TECH_S3_PREFIX}/${submissionId}/${fileName}`;
  }
  return `${submissionId}/${fileName}`;
}

function getLocalFilePath(storageKey: string) {
  const relativePath = storageKey.replace(/^\/+/, "");
  return path.join(TECH_UPLOADS_DIR, relativePath);
}

function hasS3Config() {
  return Boolean(
    TECH_S3_BUCKET &&
      TECH_S3_REGION &&
      TECH_S3_ACCESS_KEY_ID &&
      TECH_S3_SECRET_ACCESS_KEY,
  );
}

function getS3Client() {
  if (cachedS3Client !== undefined) {
    return cachedS3Client;
  }

  if (!hasS3Config()) {
    cachedS3Client = null;
    return cachedS3Client;
  }

  cachedS3Client = new S3Client({
    region: TECH_S3_REGION,
    endpoint: TECH_S3_ENDPOINT,
    forcePathStyle: TECH_S3_FORCE_PATH_STYLE,
    credentials: {
      accessKeyId: TECH_S3_ACCESS_KEY_ID,
      secretAccessKey: TECH_S3_SECRET_ACCESS_KEY,
      sessionToken: TECH_S3_SESSION_TOKEN,
    },
  });
  return cachedS3Client;
}

async function storePhotoLocally(storageKey: string, buffer: Buffer) {
  const outputPath = getLocalFilePath(storageKey);
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, buffer);
}

async function storePhotoInS3(storageKey: string, buffer: Buffer, type: string) {
  const client = getS3Client();
  if (!client || !TECH_S3_BUCKET) {
    throw new Error("S3 photo storage is not configured.");
  }

  await client.send(
    new PutObjectCommand({
      Bucket: TECH_S3_BUCKET,
      Key: storageKey,
      Body: buffer,
      ContentType: type,
    }),
  );
}

async function readLocalPhoto(storageKey: string) {
  return fs.readFile(getLocalFilePath(storageKey));
}

async function readS3Photo(storageKey: string) {
  const client = getS3Client();
  if (!client || !TECH_S3_BUCKET) {
    throw new Error("S3 photo storage is not configured.");
  }

  const response = await client.send(
    new GetObjectCommand({
      Bucket: TECH_S3_BUCKET,
      Key: storageKey,
    }),
  );

  if (!response.Body) {
    throw new Error("S3 photo body was empty.");
  }

  const bytes = await response.Body.transformToByteArray();
  return Buffer.from(bytes);
}

export function getTechPhotoStorageProvider() {
  return getNormalizedProvider();
}

export function isTechPhotoStorageReady() {
  const provider = getNormalizedProvider();
  if (provider === "s3") {
    return hasS3Config();
  }
  return true;
}

export async function persistTechSubmissionPhotos(submissionId: string, photos: TechPhotoInput[]) {
  const provider = getNormalizedProvider();
  const storedPhotos: TechStoredPhoto[] = [];

  for (const photo of photos) {
    const id = makeId();
    const parsed = decodeDataUrl(photo.dataUrl);
    const type = photo.type || parsed.type;
    const extension = getExtensionFromMimeType(type);
    const safeBaseName = sanitizeFileSegment(photo.name.replace(/\.[^.]+$/, ""));
    const fileName = `${safeBaseName}-${id}.${extension}`;
    const storageKey = getStorageKey(submissionId, fileName, provider);

    if (provider === "s3") {
      await storePhotoInS3(storageKey, parsed.buffer, type);
    } else {
      await storePhotoLocally(storageKey, parsed.buffer);
    }

    storedPhotos.push({
      id,
      name: photo.name,
      type,
      size: parsed.buffer.byteLength,
      fileName,
      storageKey,
      storageProvider: provider,
    });
  }

  return storedPhotos;
}

export async function readTechSubmissionPhoto(submissionId: string, photo: TechStoredPhoto) {
  const provider = getNormalizedProvider(photo.storageProvider);
  const storageKey =
    photo.storageKey ||
    (photo.fileName ? getStorageKey(submissionId, photo.fileName, provider) : "");
  if (!storageKey) {
    throw new Error("Photo storage key is missing.");
  }

  if (provider === "s3") {
    return readS3Photo(storageKey);
  }

  return readLocalPhoto(storageKey);
}
