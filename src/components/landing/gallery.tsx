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
      <div data-stagger className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {albums.map((a) => {
          const cover = a.photos[0];
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                setOpen(a);
                setIndex(0);
              }}
              disabled={!a.photos.length}
              className="group overflow-hidden rounded-xl bg-white text-left shadow-sm transition-[translate,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:shadow-lg focus-visible:ring-[3px] focus-visible:ring-brand-500/50 focus-visible:outline-none disabled:cursor-default disabled:hover:translate-y-0"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-brand-100">
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/media/${cover.path}`}
                    alt=""
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex size-full flex-col items-center justify-center gap-2 text-brand-600">
                    <ImagesIcon className="size-8" />
                    <span className="text-xs">Photos coming soon</span>
                  </div>
                )}
                <span className="absolute top-3 right-3 rounded-full bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white">
                  {a.photos.length} {a.photos.length === 1 ? "Photo" : "Photos"}
                </span>
              </div>
              <div className="p-4">
                <p className="font-semibold text-ink">{a.title}</p>
                {a.heldOn && <p className="mt-0.5 text-xs text-muted-foreground">{a.heldOn}</p>}
              </div>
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
                          className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white"
                        >
                          <ChevronLeftIcon className="size-5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next photo"
                          onClick={() => setIndex((i) => (i + 1) % open.photos.length)}
                          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white"
                        >
                          <ChevronRightIcon className="size-5" />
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
