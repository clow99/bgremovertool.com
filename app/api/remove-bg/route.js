import { removeBackground as processBackgroundRemoval } from "@/lib/backgroundRemoval";
import pool from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ensureUserWithLock } from "@/lib/users";
import sharp from "sharp";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const MAX_INPUT_PIXELS = 80_000_000;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png"]);
const SUPPORTED_FORMATS = new Set(["jpeg", "png"]);

function jsonError(message, status, headers = {}) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers,
  });
}

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return jsonError("Unauthorized", 401);
  }

  const { searchParams } = new URL(request.url);
  const quality = searchParams.get("quality") === "full" ? "full" : "preview";
  const backgroundChoice =
    searchParams.get("background") === "white" ? "white" : "transparent";
  const formatChoice = searchParams.get("format") === "jpg" ? "jpg" : "png";

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof Blob)) {
    return jsonError("No file uploaded", 400);
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return jsonError("Only JPG and PNG images are supported.", 400);
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return jsonError("The uploaded file is empty.", 400);
  }

  if (file.size > MAX_FILE_SIZE) {
    return jsonError("Files must be 25 MB or smaller.", 413);
  }

  let userRow;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    userRow = await ensureUserWithLock(conn, session.user);

    if (!userRow) {
      await conn.rollback();
      return jsonError("Unable to process this request right now.", 500);
    }

    if (userRow.credits <= 0) {
      await conn.rollback();
      return jsonError("Out of credits", 402, { "X-Credits-Remaining": "0" });
    }

    await conn.commit();
  } catch (error) {
    console.error("Failed to load account before background removal", error);
    try {
      await conn.rollback();
    } catch {}
    return jsonError("Unable to process this request right now.", 500);
  } finally {
    conn.release();
  }

  const inputArrayBuffer = await file.arrayBuffer();
  const inputBuffer = Buffer.from(inputArrayBuffer);

  try {
    const metadata = await sharp(inputBuffer, {
      limitInputPixels: MAX_INPUT_PIXELS,
    }).metadata();
    if (
      !metadata?.width ||
      !metadata?.height ||
      !SUPPORTED_FORMATS.has(metadata.format)
    ) {
      return jsonError("Only valid JPG and PNG images can be processed.", 400);
    }
  } catch (error) {
    console.error("Rejected invalid image upload", error);
    return jsonError("Only valid JPG and PNG images can be processed.", 400);
  }

  let finalBuffer;
  let finalContentType;
  try {
    const result = await processBackgroundRemoval(inputBuffer, {
      background: backgroundChoice,
      format: formatChoice,
      quality,
      model: quality === "preview" ? "small" : "medium",
    });
    finalBuffer = result.buffer;
    finalContentType = result.contentType;
  } catch (error) {
    console.error("Background removal failed", error);
    return jsonError(
      "We could not process that image. Please try another JPG or PNG.",
      500,
    );
  }

  const conn2 = await pool.getConnection();
  let remainingCredits = userRow.credits;
  try {
    await conn2.beginTransaction();
    const [updateResult] = await conn2.query(
      "UPDATE credits SET balance = balance - 1 WHERE user_id=? AND balance > 0",
      [userRow.id],
    );
    if (updateResult.affectedRows === 0) {
      await conn2.rollback();
      return jsonError("Out of credits", 402, { "X-Credits-Remaining": "0" });
    }

    const [creditRows] = await conn2.query(
      "SELECT balance FROM credits WHERE user_id=?",
      [userRow.id],
    );
    remainingCredits = Number(creditRows?.[0]?.balance ?? 0);

    await conn2.query(
      "INSERT INTO removals (user_id, input_size, output_size) VALUES (?, ?, ?)",
      [userRow.id, inputBuffer.length, finalBuffer.length],
    );
    await conn2.commit();
  } catch (error) {
    console.error("Failed to finalize background removal credits", error);
    try {
      await conn2.rollback();
    } catch {}
    return jsonError("Unable to finish processing this image right now.", 500);
  } finally {
    conn2.release();
  }

  const headers = {
    "Content-Type": finalContentType,
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "X-Credits-Remaining": String(Math.max(0, Number(remainingCredits ?? 0))),
  };

  if (quality === "full") {
    const extension = formatChoice === "jpg" ? "jpg" : "png";
    headers["Content-Disposition"] =
      `attachment; filename="bgremover-full.${extension}"`;
  }

  return new Response(finalBuffer, {
    status: 200,
    headers,
  });
}
