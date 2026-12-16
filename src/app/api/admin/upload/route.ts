import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { getCurrentUser } from "@/lib/auth";
import { blobStorageConfigured, MAX_UPLOAD_BYTES, UPLOAD_DIR, UPLOAD_TYPES } from "@/lib/admin/uploads";

/** A 5 MB image reaches Blob in a few seconds; past this, report a failure instead of spinning. */
const BLOB_TIMEOUT_MS = 30_000;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return Response.json({ error: "Unauthorized" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file received." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "File is larger than 5 MB." }, { status: 413 });

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const type = UPLOAD_TYPES[ext];
  if (!type || (file.type && file.type !== type)) {
    return Response.json({ error: "Only PNG, JPG, WebP or AVIF images are allowed." }, { status: 415 });
  }

  const name = `${randomBytes(16).toString("hex")}.${ext === "jpeg" ? "jpg" : ext}`;
  const body = Buffer.from(await file.arrayBuffer());

  // Production (Vercel): the deployment filesystem is read-only, so store the image in Vercel Blob
  // and hand back its public https URL.
  if (blobStorageConfigured()) {
    // put() retries network errors with growing backoff for many minutes. Aborting makes it give up at
    // its next attempt (it stops only on an AbortError, so not AbortSignal.timeout), and the race
    // answers the admin at the deadline rather than after that attempt.
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), BLOB_TIMEOUT_MS);
    const timedOut = new Promise<never>((_, reject) => {
      abort.signal.addEventListener("abort", () => reject(new Error("Timed out waiting for Vercel Blob")), { once: true });
    });
    try {
      // The name is already random, so no extra suffix. `type` is the validated type, not the browser's claim.
      const blob = await Promise.race([
        put(`uploads/${name}`, body, { access: "public", contentType: type, abortSignal: abort.signal }),
        timedOut,
      ]);
      return Response.json({ url: blob.url });
    } catch (error) {
      console.error("[upload] Vercel Blob put failed", error);
      return Response.json({ error: "Couldn't save the image to storage. Try again." }, { status: 502 });
    } finally {
      clearTimeout(timer);
    }
  }

  // Local development without Blob credentials: write to ./uploads, served back by /api/uploads/[name].
  try {
    await mkdir(UPLOAD_DIR, { recursive: true });
    // Runtime-only location, so keep the bundler from tracing the whole project into the function.
    await writeFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, name), body);
  } catch (error) {
    console.error("[upload] Writing to the uploads folder failed", error);
    return Response.json(
      { error: "Couldn't save the image. On a hosted site, connect a Vercel Blob store (see README)." },
      { status: 500 },
    );
  }

  return Response.json({ url: `/api/uploads/${name}` });
}
