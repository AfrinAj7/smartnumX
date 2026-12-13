"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HomepageContent } from "@/server/site-content/homepage";

type DemoVideo = HomepageContent["demoVideos"][number];

function getYoutubeEmbedUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, "");
    let videoId = "";
    if (host === "youtu.be") videoId = url.pathname.slice(1);
    if (host === "youtube.com" || host === "m.youtube.com") {
      if (url.pathname === "/watch") videoId = url.searchParams.get("v") ?? "";
      if (/^\/(embed|shorts)\//.test(url.pathname)) videoId = url.pathname.split("/")[2] ?? "";
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(videoId)
      ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`
      : "";
  } catch {
    return "";
  }
}

function getSubjectBadgeColor(subject: string, index: number): string {
  const s = subject.toLowerCase();
  if (s.includes("math")) return "bg-[#0755B5]";
  if (s.includes("phys")) return "bg-[#FF8500]";
  if (s.includes("chem")) return "bg-[#7C3AED]";
  if (s.includes("reason")) return "bg-[#0D9488]";
  if (s.includes("olymp") || s.includes("jee")) return "bg-[#DB2777]";

  const palette = [
    "bg-[#0755B5]",
    "bg-[#FF8500]",
    "bg-[#7C3AED]",
    "bg-[#0D9488]",
    "bg-[#DB2777]",
  ];
  return palette[index % palette.length];
}

export function DemoVideoGallery({ videos }: { videos: DemoVideo[] }) {
  const [activeVideo, setActiveVideo] = useState<DemoVideo | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const trackRef = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  // Mouse drag-to-scroll support
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);
  const movedRef = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (activeVideo && !element.open) {
      element.showModal();
    }
    if (!activeVideo && element.open) {
      element.close();
    }
  }, [activeVideo]);

  const checkScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    checkScrollState();
    el.addEventListener("scroll", checkScrollState, { passive: true });
    window.addEventListener("resize", checkScrollState);
    return () => {
      el.removeEventListener("scroll", checkScrollState);
      window.removeEventListener("resize", checkScrollState);
    };
  }, [checkScrollState, videos.length]);

  const scrollByDirection = (direction: "left" | "right") => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const cardWidth = firstCard ? firstCard.offsetWidth + 16 : 291;
    el.scrollBy({
      left: direction === "left" ? -cardWidth : cardWidth,
      behavior: "smooth",
    });
  };

  function handleMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    const el = trackRef.current;
    if (!el) return;
    isDraggingRef.current = true;
    movedRef.current = false;
    startXRef.current = e.pageX - el.offsetLeft;
    scrollLeftRef.current = el.scrollLeft;
  }

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!isDraggingRef.current || !trackRef.current) return;
    const x = e.pageX - trackRef.current.offsetLeft;
    const walk = x - startXRef.current;
    if (Math.abs(walk) > 6) movedRef.current = true;
    trackRef.current.scrollLeft = scrollLeftRef.current - walk;
  }

  function handleMouseUpOrLeave() {
    isDraggingRef.current = false;
  }

  function renderPlayer(video: DemoVideo) {
    const youtubeUrl = getYoutubeEmbedUrl(video.videoUrl);
    if (youtubeUrl) {
      return (
        <iframe
          src={youtubeUrl}
          title={`${video.title} demo class player`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="demo-video-iframe"
        />
      );
    }
    return (
      <video
        src={video.videoUrl}
        controls
        autoPlay
        preload="metadata"
        aria-label={video.title}
        className="demo-video-native"
      />
    );
  }

  if (videos.length === 0) return null;

  return (
    <div className="w-full" role="region" aria-label="Sample Class Lectures">
      {/* Header Row: Orange Dash + "Sample Class Lectures" + Circular Arrows */}
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="inline-block h-[3px] w-7 shrink-0 rounded-full bg-[#FF8500]"
          />
          <h3
            className="font-bold tracking-tight text-[#09265F]"
            style={{ fontSize: "clamp(1.25rem, 2.2vw, 2rem)", lineHeight: 1.2 }}
          >
            Sample Class Lectures
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByDirection("left")}
            disabled={!canScrollLeft}
            aria-label="Previous lecture"
            className={`inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border transition ${
              canScrollLeft
                ? "border-slate-300 bg-white text-[#09265F] hover:border-[#09265F] hover:bg-slate-50"
                : "cursor-not-allowed border-slate-200 bg-white/60 text-slate-300"
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => scrollByDirection("right")}
            disabled={!canScrollRight}
            aria-label="Next lecture"
            className={`inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border transition ${
              canScrollRight
                ? "border-[#09265F] bg-[#09265F] text-white hover:bg-[#061D49]"
                : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Horizontally Scrollable Video Carousel */}
      <div
        ref={trackRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        className="flex cursor-grab active:cursor-grabbing gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {videos.map((video, idx) => {
          const badgeColor = getSubjectBadgeColor(video.subject, idx);
          return (
            <button
              key={`${video.title}-${video.videoUrl}-${idx}`}
              type="button"
              onClick={() => {
                if (!movedRef.current) setActiveVideo(video);
              }}
              aria-label={`Play ${video.subject}: ${video.title}`}
              className="group relative aspect-video w-[85%] max-w-[295px] sm:w-[275px] shrink-0 snap-start overflow-hidden rounded-xl bg-slate-900 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0785F5] focus-visible:ring-offset-2"
            >
              {video.thumbnailUrl ? (
                <Image
                  src={video.thumbnailUrl}
                  alt={video.altText || video.title}
                  fill
                  sizes="(max-width: 640px) 85vw, 275px"
                  className="object-cover transition duration-300 group-hover:scale-105"
                  unoptimized
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-[#09265F] to-[#0755B5]" />
              )}

              {/* Subtle Dark Scrim */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
              />

              {/* Centered Play Button */}
              <span
                aria-hidden="true"
                className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/90 bg-black/45 text-white backdrop-blur-xs transition duration-200 group-hover:scale-110 group-hover:bg-[#FF8500] group-hover:border-[#FF8500]"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="ml-0.5"
                >
                  <polygon points="6 4 20 12 6 20 6 4" />
                </svg>
              </span>

              {/* Bottom Subject Overlay Pill + Optional Class Label */}
              <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold text-white shadow-xs ${badgeColor}`}
                >
                  {video.subject || "Lecture"}
                </span>
                {video.classLabel && (
                  <span className="truncate rounded bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/90">
                    {video.classLabel}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Video Player Modal */}
      <dialog
        ref={dialog}
        className="demo-video-dialog"
        aria-label={activeVideo ? `${activeVideo.title} video` : "Demo class video"}
        onCancel={() => setActiveVideo(null)}
        onClick={(event) => {
          if (event.target === dialog.current) setActiveVideo(null);
        }}
      >
        {activeVideo && (
          <div className="demo-dialog-frame">
            <div className="demo-dialog-head">
              <div>
                <span className="section-kicker">
                  {activeVideo.subject} · {activeVideo.classLabel}
                </span>
                <h3>{activeVideo.title}</h3>
              </div>
              <button
                type="button"
                className="demo-dialog-close"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video player"
              >
                Close
              </button>
            </div>
            <div className="demo-dialog-stage">{renderPlayer(activeVideo)}</div>
          </div>
        )}
      </dialog>
    </div>
  );
}
