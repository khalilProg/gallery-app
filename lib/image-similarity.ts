import { CLIP_VECTOR_SIZE } from "./indexing";

export function validImageEmbedding(value: unknown): value is number[] {
  return Array.isArray(value) && value.length === CLIP_VECTOR_SIZE &&
    value.every(Number.isFinite) && value.some((number) => number !== 0);
}

export function cosineSimilarity(left: number[], right: number[]) {
  let dot = 0;
  let leftSquared = 0;
  let rightSquared = 0;
  for (let index = 0; index < left.length; index++) {
    dot += left[index] * right[index];
    leftSquared += left[index] ** 2;
    rightSquared += right[index] ** 2;
  }
  return dot / Math.sqrt(leftSquared) / Math.sqrt(rightSquared);
}
