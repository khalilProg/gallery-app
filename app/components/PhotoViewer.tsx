"use client";

import { useEffect, useRef, useState } from "react";
import type { GalleryImage, GalleryPage } from "@/lib/image-response";

export default function PhotoViewer({
  id,
  url,
  title,
  onClose,
}: {
  id: string;
  url: string;
  title: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [photo, setPhoto] = useState({ id, url, title });
  const [similar, setSimilar] = useState<GalleryImage[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      request.current?.abort();
      element?.close();
    };
  }, []);

  async function findSimilar() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    setSimilar(null);
    try {
      const response = await fetch(`/api/images/${photo.id}/similar`, {
        signal: controller.signal, cache: "no-store",
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? "Could not find similar photos.");
      }
      const page: GalleryPage = await response.json();
      if (!controller.signal.aborted) setSimilar(page.images);
    } catch (error) {
      if (!controller.signal.aborted) {
        setError(error instanceof Error ? error.message : "Could not find similar photos.");
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function viewPhoto(image: GalleryImage) {
    request.current?.abort();
    setPhoto({ id: image._id, url: image.url, title: image.filename ?? "Original photo" });
    setFailed(false);
    setSimilar(null);
    setError(null);
    setLoading(false);
    closeButton.current?.focus();
    if (dialog.current) dialog.current.scrollTop = 0;
  }

  function closeViewer() {
    dialog.current?.close();
    onClose();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="photo-viewer-title"
      onCancel={(event) => {
        event.preventDefault();
        closeViewer();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeViewer();
      }}
      className="m-auto w-fit min-w-[min(22rem,calc(100dvw_-_2rem))] max-h-[calc(100dvh_-_2rem)] max-w-[calc(100dvw_-_2rem)] overflow-x-hidden overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900 text-zinc-100 shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-md"
    >
      <div className="sticky top-0 z-10 flex items-center gap-2 bg-zinc-900 px-3 py-1.5 [contain:inline-size]">
        <h2 id="photo-viewer-title" className="min-w-0 flex-1 truncate text-sm font-medium" title={photo.title}>{photo.title}</h2>
        <button
          type="button"
          onClick={findSimilar}
          disabled={loading}
          className="shrink-0 rounded-lg bg-indigo-400/15 px-3 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-400/25 focus-visible:outline-2 focus-visible:outline-indigo-400 disabled:opacity-60"
        >
          Find similar
        </button>
        <button
          ref={closeButton}
          type="button"
          aria-label="Close photo"
          onClick={closeViewer}
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/5 text-lg text-zinc-300 hover:bg-white/10 hover:text-white"
        >
          ×
        </button>
      </div>

      <div className="p-1.5 pt-0">
        {failed ? (
          <p role="alert" className="w-64 max-w-[calc(100dvw_-_3rem)] p-4 text-center text-sm text-zinc-300">Could not load the original photo.</p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={photo.id}
            src={photo.url}
            alt={photo.title}
            onError={() => setFailed(true)}
            className={`mx-auto block h-auto w-auto max-w-[min(64rem,calc(100%_-_0.25rem),calc(100dvw_-_3rem))] rounded-xl object-contain ${
              similar?.length ? "max-h-[max(8rem,calc(100dvh_-_13rem))]" : "max-h-[max(8rem,calc(100dvh_-_7rem))]"
            }`}
          />
        )}
      </div>
      {(loading || error || similar) && (
        <div className="border-t border-white/10 px-3 py-2.5 [contain:inline-size]">
          {loading && <p role="status" className="text-sm text-zinc-400">Finding similar photos…</p>}
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
          {similar?.length === 0 && <p role="status" className="text-sm text-zinc-400">No similar photos found.</p>}
          {similar && similar.length > 0 && (
            <>
              <p id="similar-photos-title" role="status" className="mb-2 text-sm font-medium text-zinc-200">Similar photos</p>
              <ul aria-labelledby="similar-photos-title" className="flex gap-2 overflow-x-auto px-1 py-1">
                {similar.map((image) => (
                  <li key={image._id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => viewPhoto(image)}
                      aria-label={`View ${image.filename ?? "similar photo"}`}
                      title={image.filename}
                      className="block size-20 overflow-hidden rounded-lg bg-zinc-800 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-indigo-400"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={image.thumbnailUrl ?? image.url}
                        alt=""
                        loading="lazy"
                        onError={({ currentTarget }) => {
                          if (currentTarget.getAttribute("src") === image.thumbnailUrl) currentTarget.src = image.url;
                        }}
                        className="size-full object-cover"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </dialog>
  );
}
