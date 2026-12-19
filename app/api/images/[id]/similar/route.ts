import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { CLIP_MODEL } from "@/lib/indexing";
import { IMAGE_PROJECTION, imageResponse, type ImageRecord } from "@/lib/image-record";
import { cosineSimilarity, validImageEmbedding } from "@/lib/image-similarity";
import type { GalleryPage } from "@/lib/image-response";

const RESULT_LIMIT = 12;
const MIN_SIMILARITY = 0.7;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ObjectId.isValid(id)) {
    return Response.json({ error: "Invalid photo ID." }, { status: 400 });
  }

  try {
    req.signal.throwIfAborted();
    const images = (await getDb()).collection<ImageRecord & { embeddingModel?: string }>("images");
    const source = await images.findOne({ _id: new ObjectId(id) }, {
      projection: { embedding: 1, embeddingModel: 1, "indexing.state": 1 },
    });
    if (!source) return Response.json({ error: "Photo not found." }, { status: 404 });
    if (source.embeddingModel !== CLIP_MODEL || !validImageEmbedding(source.embedding)) {
      const error = source.indexing?.state === "pending"
        ? "This photo is still being indexed. Try again in a moment."
        : "This photo needs to be indexed for similarity search.";
      return Response.json({ error }, { status: 409 });
    }

    const candidates = images.find({
      _id: { $ne: source._id },
      embeddingModel: CLIP_MODEL,
      "embedding.0": { $exists: true },
    }, { projection: { ...IMAGE_PROJECTION, embedding: 1 } });
    const best: Array<{ image: ImageRecord; score: number }> = [];
    try {
      for await (const image of candidates) {
        req.signal.throwIfAborted();
        if (!validImageEmbedding(image.embedding)) continue;
        const score = cosineSimilarity(source.embedding, image.embedding);
        if (!Number.isFinite(score) || score < MIN_SIMILARITY) continue;
        best.push({ image, score });
        best.sort((a, b) => b.score - a.score ||
          b.image._id.toHexString().localeCompare(a.image._id.toHexString()));
        if (best.length > RESULT_LIMIT) best.pop();
      }
    } finally {
      await candidates.close();
    }

    const response: GalleryPage = {
      images: best.map(({ image }) => imageResponse(image)),
      nextCursor: null,
    };
    return Response.json(response, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (req.signal.aborted) return new Response(null, { status: 499 });
    console.error("Similarity search failed", error);
    return Response.json({ error: "Could not find similar photos. Try again." }, { status: 503 });
  }
}
