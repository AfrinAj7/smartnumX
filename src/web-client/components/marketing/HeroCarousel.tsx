"use client";

import Link from "next/link";
import Image from "next/image";
import type { HomepageContent } from "@/server/site-content/homepage";

type HeroSlide = HomepageContent["heroSlides"][number];

const DEFAULT_HERO_IMAGE =
  "https://raw.githubusercontent.com/AfrinAj7/Media-Files/main/Dreamy%20Student%20with%20Open%20Notebook.png";

export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const firstSlide = slides?.[0];
  const heroImageUrl =
    firstSlide?.imageUrl && firstSlide.imageUrl.trim().length > 0
      ? firstSlide.imageUrl
      : DEFAULT_HERO_IMAGE;

  return (
    <section
      className="relative isolate overflow-hidden bg-white border-b border-slate-100"
      aria-label="SmartNumX learning programmes"
    >
      {/* Full-Bleed Background Image across the entire Hero Container */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <Image
          src={heroImageUrl}
          alt={
            firstSlide?.imageAlt ||
            "SmartNumX student studying with open notebook"
          }
          fill
          priority
          sizes="100vw"
          className="object-cover object-[72%_20%] sm:object-[75%_22%] md:object-right"
          unoptimized
        />
        {/* Soft readability scrim on left/mobile so navy & orange text always stays crisp */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-white/92 via-white/85 to-white/55 md:bg-gradient-to-r md:from-white/95 md:via-white/65 md:to-transparent"
        />
      </div>

      {/* Foreground Content Container */}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14 md:py-16 lg:py-20">
        <div className="mx-auto max-w-2xl flex flex-col items-center text-center md:mx-0 md:items-start md:text-left">
          {/* Small Pill Above Heading */}
          <span className="mb-3.5 inline-flex items-center gap-1.5 rounded-full border border-[#0866D8]/20 bg-[#F5F9FF] px-3.5 py-1 text-xs font-semibold tracking-wide text-[#09265F] shadow-xs sm:text-sm">
            <span className="h-2 w-2 rounded-full bg-[#FF8500]" aria-hidden="true" />
            Your Best Math Tuition Center in Ghaziabad!
          </span>

          <h1
            className="font-extrabold tracking-tight text-[#09265F]"
            style={{
              fontSize: "clamp(1.9rem, 8vw, 3.9rem)",
              lineHeight: 1.08,
            }}
          >
            <span className="whitespace-nowrap">Maths &amp; Science</span>
            <br />
            Made{" "}
            <span className="relative inline-block text-[#FF8500]">
              Clearer
              <svg
                aria-hidden="true"
                viewBox="0 0 220 18"
                fill="none"
                className="absolute -bottom-2 left-0 h-3.5 w-full text-[#FF8500]"
                preserveAspectRatio="none"
              >
                <path
                  d="M4 12C58 4 148 3 216 11"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p
            className="mt-4 font-medium tracking-wide text-[#09265F]/90 sm:mt-5"
            style={{ fontSize: "clamp(1rem, 1.3vw, 1.25rem)" }}
          >
            Concepts &middot; Practice &middot; Test &middot; Growth
          </p>

          {/* CTA Buttons - Always in a single line on mobile and desktop */}
          <div className="mt-6 flex w-full flex-row items-center gap-2.5 sm:mt-8 sm:w-auto sm:gap-4">
            <Link
              href="/batches"
              className="inline-flex min-h-[44px] sm:min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap rounded-[12px] sm:rounded-[14px] bg-[#FF8500] px-3.5 py-2.5 sm:px-7 sm:py-3 text-xs sm:text-base font-bold text-white shadow-[0_10px_24px_-6px_rgba(255,133,0,0.5)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#e87900] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8500] focus-visible:ring-offset-2 active:translate-y-0"
            >
              <span>Explore Batches</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>

            <Link
              href="/test-series"
              className="inline-flex min-h-[44px] sm:min-h-[48px] flex-1 sm:flex-none items-center justify-center whitespace-nowrap rounded-[12px] sm:rounded-[14px] border-2 border-[#09265F] bg-white/90 px-3.5 py-2 sm:px-7 sm:py-2.5 text-xs sm:text-base font-bold text-[#09265F] backdrop-blur-xs transition duration-200 hover:-translate-y-0.5 hover:bg-[#F5F9FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09265F] focus-visible:ring-offset-2 active:translate-y-0"
            >
              Try a Free Test
            </Link>
          </div>

          {/* 3 Quick Academic Highlights */}
          <div className="mt-8 w-full border-t border-slate-200/80 pt-5 sm:mt-10">
            <div className="grid grid-cols-3 divide-x divide-slate-300/70">
              {/* Highlight 1: Graduation Cap - Classes 9-12 */}
              <div className="flex flex-col items-center gap-1.5 pr-2 text-center sm:items-start sm:gap-2 sm:pr-4 sm:text-left">
                <span className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF8500]/12 text-[#FF8500]">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                    <path d="M6 12v5c3 3 9 3 12 0v-5" />
                  </svg>
                </span>
                <span className="text-[11px] leading-tight sm:text-sm font-bold text-[#09265F]">
                  Classes 9–12
                </span>
              </div>

              {/* Highlight 2: Trophy - JEE & Olympiads */}
              <div className="flex flex-col items-center gap-1.5 px-2 text-center sm:items-start sm:gap-2 sm:px-4 sm:text-left">
                <span className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF8500]/12 text-[#FF8500]">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                    <path d="M4 22h16" />
                    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                  </svg>
                </span>
                <span className="text-[11px] leading-tight sm:text-sm font-bold text-[#09265F]">
                  JEE &amp; Olympiads
                </span>
              </div>

              {/* Highlight 3: Computer Monitor - CBT Test Series */}
              <div className="flex flex-col items-center gap-1.5 pl-2 text-center sm:items-start sm:gap-2 sm:pl-4 sm:text-left">
                <span className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF8500]/12 text-[#FF8500]">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="20" height="14" x="2" y="3" rx="2" />
                    <line x1="8" x2="16" y1="21" y2="21" />
                    <line x1="12" x2="12" y1="17" y2="21" />
                  </svg>
                </span>
                <span className="text-[11px] leading-tight sm:text-sm font-bold text-[#09265F]">
                  CBT Test Series
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
