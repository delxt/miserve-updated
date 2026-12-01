"use client";

import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, ImagesIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Album = {
  id: number;
  title: string;
  description: string | null;
  heldOn: string | null;
  photos: { id: number; path: string; caption: string | null }[];
};

export function Gallery({ albums }: { albums: Album[] }) {
  const [open, setOpen] = useState<Album | null>(null);
  const [index, setIndex] = useState(0);
  if (!albums.length) return null;
  const photo = open?.photos[index];

  return (
    <>
      {/* Bento grid: the newest album is the big tile; photos fill each tile with the title on top. */}
      <div data-stagger className="grid auto-rows-[220px] gap-4 sm:grid-cols-2 lg:auto-rows-[200px] lg:grid-cols-4">
        {albums.map((a, i) => {
          const cover = a.photos[0];
          // The newest album is the big tile (unless there are exactly two, which sit side by side).
          const big = i === 0 && albums.length !== 2;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                setOpen(a);
                setIndex(0);
              }}
              disabled={!a.photos.length}
              className={`group relative overflow-hidden rounded-2xl bg-brand-midnight text-left shadow-[0_8px_30px_-12px_rgba(16,24,40,0.25)] ring-1 ring-black/[0.04] transition-[translate,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-default disabled:hover:translate-y-0 ${big ? "sm:col-span-2 lg:row-span-2" : ""}`}
            >
              {cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/media/${cover.path}`}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center gap-2 bg-linear-to-br from-brand-purple to-brand-purple-400 pt-[18%] text-white/80">
                  <ImagesIcon className="size-8" aria-hidden />
                  <span className="text-xs">Photos coming soon</span>
                </div>
              )}
              <span aria-hidden className="absolute inset-0 bg-linear-to-t from-brand-midnight/90 via-brand-midnight/20 to-transparent" />
              <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-brand-midnight backdrop-blur">
                <ImagesIcon className="size-3.5" aria-hidden /> {a.photos.length}
              </span>
              <span className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-4 text-white sm:p-5">
                {a.heldOn && <span className="text-xs font-medium text-brand-gold">{a.heldOn}</span>}
                <span className={`font-bold leading-snug ${big ? "text-xl sm:text-2xl" : "text-base"}`}>{a.title}</span>
                {big && a.description && <span className="line-clamp-2 max-w-md text-sm text-white/80">{a.description}</span>}
                {a.photos.length > 0 && (
                  <span className="mt-1 inline-flex w-fit translate-y-2 items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold opacity-0 ring-1 ring-white/30 backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                    View photos →
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-3xl sm:max-w-3xl">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.title}</DialogTitle>
                <DialogDescription>
                  {open.description || open.heldOn || `${open.photos.length} photos`}
                </DialogDescription>
              </DialogHeader>
              {photo && (
                <figure className="flex flex-col gap-2">
                  <div className="relative overflow-hidden rounded-lg bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/media/${photo.path}`}
                      alt={photo.caption ?? `${open.title} photo ${index + 1}`}
                      className="mx-auto max-h-[60vh] object-contain"
                    />
                    {open.photos.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label="Previous photo"
                          onClick={() => setIndex((i) => (i - 1 + open.photos.length) % open.photos.length)}
                          className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-card/90 p-2 shadow hover:bg-card"
                        >
                          <ChevronLeftIcon className="size-5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          aria-label="Next photo"
                          onClick={() => setIndex((i) => (i + 1) % open.photos.length)}
                          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-card/90 p-2 shadow hover:bg-card"
                        >
                          <ChevronRightIcon className="size-5" aria-hidden />
                        </button>
                      </>
                    )}
                  </div>
                  <figcaption className="flex justify-between text-sm text-muted-foreground">
                    <span>{photo.caption}</span>
                    <span>
                      {index + 1} / {open.photos.length}
                    </span>
                  </figcaption>
                </figure>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
