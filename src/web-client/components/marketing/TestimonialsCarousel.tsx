"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { HomepageContent } from "@/server/site-content/homepage";

type Testimonial = HomepageContent["testimonials"][number];

const FALLBACK_TESTIMONIALS: Testimonial[] = [
  {
    name: "Arnav Goel",
    quote:
      "The structured teaching and regular practice at SmartNumX helped me clear JEE with confidence.",
    learnerClass: "Class 12",
    relation: "Student",
    approved: true,
  },
  {
    name: "Jaydeep Kumar Verma",
    quote:
      "The concepts of Mathematics were explained so clearly, and the doubt support was excellent.",
    learnerClass: "Class 10",
    relation: "Student",
    approved: true,
  },
  {
    name: "Ananya Goel",
    quote:
      "The best test series and guidance! It helped me improve my rank significantly in JEE Advanced.",
    learnerClass: "Class 12",
    relation: "Student",
    approved: true,
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return (name.slice(0, 2) || "SN").toUpperCase();
}

function getCategoryMeta(item: Testimonial, index: number) {
  const text = `${item.quote} ${item.learnerClass}`.toLowerCase();
  let label = item.relation === "Parent" ? "Verified Parent" : "Verified Student";

  if (text.includes("iit kanpur")) label = "IIT Kanpur Student";
  else if (text.includes("iit") || text.includes("jee")) label = "IIT-JEE Alum";
  else if (text.includes("99%")) label = "99% in Mathematics";
  else if (text.includes("magician") || text.includes("smooth")) label = "Classroom Favorite";
  else if (item.learnerClass) label = item.learnerClass;

  const themes = [
    "bg-[#EAF5FF] text-[#09265F]",
    "bg-[#FFF2E6] text-[#09265F]",
    "bg-[#F2ECFF] text-[#09265F]",
  ];
  return {
    label,
    pillClass: themes[index % themes.length],
  };
}

function TestimonialCard({
  item,
  index,
}: {
  item: Testimonial;
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const category = getCategoryMeta(item, index);
  const rawQuote = item.quote.trim();
  const isLong = rawQuote.length > 165;
  const displayQuote =
    !isLong || expanded
      ? rawQuote
      : `${rawQuote.slice(0, 160).replace(/\s+\S*$/, "")}`;

  return (
    <article className="flex w-[88%] sm:w-[70%] md:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)] shrink-0 snap-start flex-col justify-between rounded-[24px] sm:rounded-[28px] border border-[#DCEAFF] bg-white p-5 sm:p-7 shadow-[0_14px_34px_-16px_rgba(9,38,95,0.12)] transition duration-200 hover:-translate-y-1 hover:border-[#0785F5]/40 hover:shadow-[0_20px_42px_-16px_rgba(9,38,95,0.18)]">
      <div>
        {/* 1. Rating & Category Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-0.5" aria-label="5 out of 5 stars">
            {Array.from({ length: 5 }).map((_, starIdx) => (
              <svg
                key={starIdx}
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="#FF7900"
                aria-hidden="true"
              >
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            ))}
          </div>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-slate-200 sm:inline-block"
          />

          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs sm:text-[13px] font-bold ${category.pillClass}`}
          >
            {category.label}
          </span>
        </div>

        {/* 2. Large Light-Blue Quote Icon */}
        <div className="mt-4 mb-2" aria-hidden="true">
          <svg
            width="42"
            height="32"
            viewBox="0 0 42 32"
            fill="none"
            className="text-[#CFE5FF]"
          >
            <path
              d="M17.5 2.5C10.5 5.5 6 11.2 6 18.2C6 24.4 10.2 29.5 15.6 29.5C19.8 29.5 23 26.2 23 22.1C23 18.1 20 15.1 16.2 15.1C14.8 15.1 13.7 15.5 12.8 16.1C13.4 11.9 16 8.3 20.1 5.9L17.5 2.5ZM36.5 2.5C29.5 5.5 25 11.2 25 18.2C25 24.4 29.2 29.5 34.6 29.5C38.8 29.5 42 26.2 42 22.1C42 18.1 39 15.1 35.2 15.1C33.8 15.1 32.7 15.5 31.8 16.1C32.4 11.9 35 8.3 39.1 5.9L36.5 2.5Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* 3. Testimonial Text */}
        <blockquote className="m-0">
          <p
            className="font-medium text-[#09265F]"
            style={{
              fontSize: "clamp(1rem, 1.25vw, 1.2rem)",
              lineHeight: 1.5,
            }}
          >
            {displayQuote}
            {isLong && !expanded && (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="ml-1.5 inline font-bold text-[#0755B5] underline underline-offset-2 hover:text-[#09265F]"
              >
                Read more
              </button>
            )}
            {isLong && expanded && (
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="ml-1.5 inline font-bold text-[#0755B5] underline underline-offset-2 hover:text-[#09265F]"
              >
                Show less
              </button>
            )}
          </p>
        </blockquote>
      </div>

      {/* 4. Student Identity Row + Verified Green Badge */}
      <div className="mt-6 flex items-center justify-between gap-3 pt-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#09265F] text-sm font-bold text-white">
            {getInitials(item.name)}
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm sm:text-base font-bold text-[#09265F]">
              {item.name}
            </div>
            <div className="truncate text-xs sm:text-[13px] font-medium text-[#53677F]">
              {item.learnerClass || item.relation}
            </div>
          </div>
        </div>

        {item.approved && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#16A34A]">
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span>Verified</span>
          </span>
        )}
      </div>
    </article>
  );
}

export function TestimonialsCarousel({ testimonials }: { testimonials: Testimonial[] }) {
  const approvedList = testimonials.filter((t) => t.approved);
  const items = approvedList.length > 0 ? approvedList : FALLBACK_TESTIMONIALS;

  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  // Mouse drag support
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);

  const checkScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8);

    const firstCard = el.firstElementChild as HTMLElement | null;
    const step = firstCard ? firstCard.offsetWidth + 24 : 380;
    const current = Math.round(el.scrollLeft / step);
    setActiveIndex(Math.min(Math.max(0, current), Math.max(0, items.length - 1)));
  }, [items.length]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    checkScroll();
    el.addEventListener("scroll", checkScroll, { passive: true });
    window.addEventListener("resize", checkScroll);
    return () => {
      el.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
    };
  }, [checkScroll]);

  const scrollByDirection = (direction: "left" | "right") => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const step = firstCard ? firstCard.offsetWidth + 24 : 380;
    el.scrollBy({
      left: direction === "left" ? -step : step,
      behavior: "smooth",
    });
  };

  const scrollToIndex = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const step = firstCard ? firstCard.offsetWidth + 24 : 380;
    el.scrollTo({
      left: index * step,
      behavior: "smooth",
    });
    setActiveIndex(index);
  };

  return (
    <div className="relative z-10 w-full">
      {/* Carousel Row with Outer Circular Prev / Next Buttons */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => scrollByDirection("left")}
          disabled={!canScrollLeft}
          aria-label="Previous student testimonial"
          className={`hidden md:inline-flex absolute -left-5 lg:-left-7 z-20 h-12 w-12 lg:h-14 lg:w-14 items-center justify-center rounded-full border border-[#DCEAFF] bg-white text-[#09265F] shadow-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0785F5] ${
            canScrollLeft
              ? "hover:border-[#0785F5] hover:bg-[#EAF5FF]"
              : "opacity-45 cursor-not-allowed"
          }`}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        {/* Horizontal Scroll Track */}
        <div
          ref={trackRef}
          onMouseDown={(e) => {
            if (!trackRef.current) return;
            isDraggingRef.current = true;
            startXRef.current = e.pageX - trackRef.current.offsetLeft;
            scrollLeftRef.current = trackRef.current.scrollLeft;
          }}
          onMouseMove={(e) => {
            if (!isDraggingRef.current || !trackRef.current) return;
            const x = e.pageX - trackRef.current.offsetLeft;
            trackRef.current.scrollLeft = scrollLeftRef.current - (x - startXRef.current);
          }}
          onMouseUp={() => {
            isDraggingRef.current = false;
          }}
          onMouseLeave={() => {
            isDraggingRef.current = false;
          }}
          className="flex w-full cursor-grab active:cursor-grabbing gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, idx) => (
            <TestimonialCard
              key={`${item.name}-${idx}`}
              item={item}
              index={idx}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => scrollByDirection("right")}
          disabled={!canScrollRight}
          aria-label="Next student testimonial"
          className={`hidden md:inline-flex absolute -right-5 lg:-right-7 z-20 h-12 w-12 lg:h-14 lg:w-14 items-center justify-center rounded-full border border-[#DCEAFF] bg-white text-[#09265F] shadow-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0785F5] ${
            canScrollRight
              ? "hover:border-[#0785F5] hover:bg-[#EAF5FF]"
              : "opacity-45 cursor-not-allowed"
          }`}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      {/* Pagination Indicators */}
      <div
        className="mt-6 flex items-center justify-center gap-2"
        role="tablist"
        aria-label="Student testimonial slides"
      >
        {items.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={`dot-res-${item.name}-${idx}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Jump to review ${idx + 1} by ${item.name}`}
              onClick={() => scrollToIndex(idx)}
              className={`h-2.5 rounded-full transition-all duration-200 ${
                isActive ? "w-7 bg-[#FF7900]" : "w-2.5 bg-[#BFD9F8] hover:bg-[#8BB9F0]"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
