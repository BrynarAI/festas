import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { put } from "@vercel/blob";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getEnv, hasS3Config } from "@/lib/env";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 2 * 1024 * 1024;

function validateImage(file: File) {
  if (!ALLOWED.has(file.type)) throw new Error("Use JPEG, PNG ou WebP.");
  if (file.size > MAX_BYTES) throw new Error("Imagem máx. 2MB.");
}

function extFor(file: File) {
  return file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
}

let s3: S3Client | null = null;

function getS3(): S3Client {
  const env = getEnv();
  if (!hasS3Config()) throw new Error("S3/MinIO não configurado (S3_ENDPOINT/KEYS).");
  if (!s3) {
    s3 = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY!,
        secretAccessKey: env.S3_SECRET_KEY!,
      },
    });
  }
  return s3;
}

async function uploadToS3(key: string, file: File): Promise<string> {
  const env = getEnv();
  const body = Buffer.from(await file.arrayBuffer());
  await getS3().send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      Body: body,
      ContentType: file.type,
    }),
  );
  const base = (env.S3_PUBLIC_URL || `${env.S3_ENDPOINT}/${env.S3_BUCKET}`).replace(
    /\/$/,
    "",
  );
  return `${base}/${key}`;
}

/** Upload genérico: pasta objects/ ou items/ */
export async function uploadImage(
  file: File,
  folder: "objects" | "items" = "objects",
): Promise<string> {
  validateImage(file);
  const filename = `${crypto.randomUUID()}.${extFor(file)}`;
  const key = `${folder}/${filename}`;
  const env = getEnv();

  if (env.UPLOAD_DRIVER === "s3") {
    return uploadToS3(key, file);
  }

  if (env.UPLOAD_DRIVER === "blob") {
    if (!env.BLOB_READ_WRITE_TOKEN) throw new Error("BLOB_READ_WRITE_TOKEN ausente.");
    const blob = await put(key, file, {
      access: "public",
      token: env.BLOB_READ_WRITE_TOKEN,
    });
    return blob.url;
  }

  const dir = path.join(process.cwd(), "public", "uploads", folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${folder}/${filename}`;
}

export async function uploadObjectImage(file: File): Promise<string> {
  return uploadImage(file, "objects");
}

export async function uploadItemImage(file: File): Promise<string> {
  return uploadImage(file, "items");
}
