"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HomepageContent } from "@/server/site-content/homepage";

type Faculty = HomepageContent["faculty"][number];
type DemoVideo = HomepageContent["demoVideos"][number];

const DEFAULT_COMPANION_FACULTY: Faculty[] = [
  {
    name: "Dr. Shweta Agrawal",
    subject: "Mathematics",
    qualification: "Ph.D. Mathematics",
    experience: "",
    photoUrl: "/images/editorial/Confident Mathematics Teacher Portrait.png",
    approved: true,
  },
  {
    name: "Senior JEE Specialist",
    subject: "Advanced Maths",
    qualification: "IIT-JEE Mentorship",
    experience: "",
    photoUrl: "/images/editorial/Senior JEE Specialist.png",
    approved: true,
  },
  {
    name: "Foundation & Olympiad Mentor",
    subject: "Olympiad Maths",
    qualification: "Olympiad & Foundation",
    experience: "",
    photoUrl: "/images/why-smartnum-tutor.jpg",
    approved: true,
  },
];

function resolveFacultyPhoto(person: Faculty, index: number): string {
  const url = person.photoUrl?.trim() || "";
  if (
    !url ||
    url.includes("jdmagicbox.com") ||
    url === "/images/Confident Mathematics Teacher Portrait.png"
  ) {
    return DEFAULT_COMPANION_FACULTY[index % DEFAULT_COMPANION_FACULTY.length]
      .photoUrl;
  }
  return url;
}

function getSubjectBadgeMeta(subject: string, index: number) {
  const lower = subject.toLowerCase();
  if (lower.includes("olymp") || index % 3 === 2) {
    return {
      label: lower.includes("olymp") ? "Olympiad Maths" : subject || "Olympiad Maths",
      bg: "bg-[#F2ECFF]",
      iconType: "olympiad" as const,
    };
  }
  if (lower.includes("jee") || lower.includes("adv") || index % 3 === 1) {
    return {
      label: lower.includes("adv") ? "Advanced Maths" : subject || "Advanced Maths",
      bg: "bg-[#FFF2E6]",
      iconType: "advanced" as const,
    };
  }
  return {
    label: lower === "mathematics" ? "Mathematics" : subject || "Mathematics",
    bg: "bg-[#EAF5FF]",
    iconType: "math" as const,
  };
}

function SubjectBadgeIcon({ type }: { type: "math" | "advanced" | "olympiad" }) {
  if (type === "math") {
    return (
      <span
        aria-hidden="true"
        className="text-sm font-extrabold leading-none text-[#FF7900]"
      >
        &Sigma;
      </span>
    );
  }
  if (type === "advanced") {
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#FF7900"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 3h6" />
        <path d="M10 3v6l-5 8.5A2 2 0 0 0 6.7 20h10.6a2 2 0 0 0 1.7-2.5L14 9V3" />
        <path d="M7.5 15h9" />
      </svg>
    );
  }
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#E11D48"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="9" r="5" />
      <path d="m8.5 13.5-1.5 7 5-2.5 5 2.5-1.5-7" />
    </svg>
  );
}

function FacultyCard({
  person,
  index,
  onViewLectures,
}: {
  person: Faculty;
  index: number;
  onViewLectures: () => void;
}) {
  const photoUrl = resolveFacultyPhoto(person, index);
  const badge = getSubjectBadgeMeta(person.subject, index);

  return (
    <article className="flex w-[86%] sm:w-[70%] md:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)] shrink-0 snap-start flex-col overflow-hidden rounded-[24px] border border-[#E1ECF8] bg-white shadow-[0_14px_34px_-16px_rgba(9,38,95,0.14)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_20px_40px_-16px_rgba(9,38,95,0.2)]">
      {/* Large Faculty Portrait with Blue Diagonal Bottom-Right Accent */}
      <div className="relative h-[240px] sm:h-[280px] lg:h-[305px] w-full overflow-hidden bg-[#EAF5FF]">
        <Image
          src={photoUrl}
          alt={`Portrait of ${person.name}`}
          fill
          sizes="(max-width: 767px) 86vw, (max-width: 1199px) 48vw, 380px"
          className="object-cover object-top"
          loading="lazy"
          unoptimized
        />
        {/* Blue diagonal corner accent */}
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="pointer-events-none absolute right-0 bottom-0 h-14 w-14 sm:h-16 sm:w-16"
        >
          <polygon points="80,10 80,80 10,80" fill="#0785F5" />
        </svg>
      </div>

      {/* Minimal Card Body */}
      <div className="flex flex-1 flex-col items-center justify-between px-4 pt-5 pb-5 sm:px-5 sm:pb-6 text-center">
        <div className="flex flex-col items-center">
          <h3
            className="font-extrabold tracking-tight text-[#09265F]"
            style={{
              fontSize: "clamp(1.125rem, 1.45vw, 1.375rem)",
              lineHeight: 1.25,
            }}
          >
            {person.name}
          </h3>

          {/* Single Subject Specialty Badge */}
          <span
            className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs sm:text-[13px] font-bold text-[#09265F] ${badge.bg}`}
          >
            <SubjectBadgeIcon type={badge.iconType} />
            <span>{badge.label}</span>
          </span>
        </div>

        {/* Two Equal-Height Action Buttons Side-by-Side */}
        <div className="mt-5 flex w-full items-center gap-2.5">
          <button
            type="button"
            onClick={onViewLectures}
            className="inline-flex min-h-[44px] sm:min-h-[48px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#09265F] px-3 py-2 text-xs sm:text-[13px] font-bold text-white transition duration-200 hover:bg-[#061D49] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09265F] focus-visible:ring-offset-2"
          >
            <span>View Lectures</span>
            <span aria-hidden="true">&rarr;</span>
          </button>

          <Link
            href="#book-demo"
            className="inline-flex min-h-[44px] sm:min-h-[48px] flex-1 items-center justify-center whitespace-nowrap rounded-full border-2 border-[#FF7900] bg-white px-3 py-2 text-xs sm:text-[13px] font-bold text-[#FF7900] transition duration-200 hover:bg-[#FFF5EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7900] focus-visible:ring-offset-2"
          >
            Book a Demo
          </Link>
        </div>
      </div>
    </article>
  );
}

export function FacultyCarousel({
  faculty,
}: {
  faculty: Faculty[];
  videos?: DemoVideo[];
}) {
  const approvedFaculty = faculty.filter((f) => f.approved);
  const facultyList =
    approvedFaculty.length >= 3
      ? approvedFaculty
      : approvedFaculty.length > 0
      ? [
          ...approvedFaculty,
          ...DEFAULT_COMPANION_FACULTY.filter(
            (c) => !approvedFaculty.some((a) => a.name === c.name),
          ),
        ].slice(0, 3)
      : DEFAULT_COMPANION_FACULTY;

  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  // Mouse drag support
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);

  const checkScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8);

    const firstCard = el.firstElementChild as HTMLElement | null;
    const cardStep = firstCard ? firstCard.offsetWidth + 24 : 360;
    const idx = Math.round(el.scrollLeft / cardStep);
    setActiveIndex(Math.min(Math.max(0, idx), Math.max(0, facultyList.length - 1)));
  }, [facultyList.length]);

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
  }, [checkScrollState]);

  const scrollByDirection = (direction: "left" | "right") => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const step = firstCard ? firstCard.offsetWidth + 24 : 360;
    el.scrollBy({
      left: direction === "left" ? -step : step,
      behavior: "smooth",
    });
  };

  const scrollToIndex = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const step = firstCard ? firstCard.offsetWidth + 24 : 360;
    el.scrollTo({
      left: index * step,
      behavior: "smooth",
    });
    setActiveIndex(index);
  };

  const scrollToLectures = () => {
    const target = document.getElementById("demo-classes");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="relative z-10 w-full">
      {/* Top Row: Heading ("Our Faculty") + 3 Expertise Pill Badges */}
      <div className="mb-8 flex flex-col items-center justify-between gap-5 md:mb-10 lg:flex-row lg:items-center">
        <h2
          id="teachers-title"
          className="font-extrabold tracking-tight text-[#09265F] text-center lg:text-left"
          style={{
            fontSize: "clamp(2.375rem, 4.6vw, 4.4rem)",
            lineHeight: 1.06,
          }}
        >
          Our{" "}
          <span className="relative inline-block text-[#FF7900]">
            Faculty
            <svg
              aria-hidden="true"
              viewBox="0 0 220 16"
              fill="none"
              className="absolute -bottom-1.5 left-0 h-3 w-full text-[#FF7900]"
              preserveAspectRatio="none"
            >
              <path
                d="M4 11C64 4 156 3 216 10"
                stroke="currentColor"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </h2>

        {/* 3 Expertise Pill Badges (horizontally scrollable on narrow mobile without visible scrollbar) */}
        <div className="flex w-full max-w-full items-center gap-2.5 overflow-x-auto pb-1 sm:justify-center lg:w-auto lg:justify-end lg:overflow-visible lg:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#DCEAFF] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#09265F] shadow-xs">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#0785F5"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
            <span>Board Experts</span>
          </span>

          <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#DCEAFF] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#09265F] shadow-xs">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#FF7900"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
              <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
              <path d="M4 22h16" />
              <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
            </svg>
            <span>JEE Specialists</span>
          </span>

          <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#DCEAFF] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#09265F] shadow-xs">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#0785F5"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="9" r="5" />
              <path d="m8.5 13.5-1.5 7 5-2.5 5 2.5-1.5-7" />
            </svg>
            <span>Olympiad Mentors</span>
          </span>
        </div>
      </div>

      {/* Carousel Container with Outer Edge Circular Arrows */}
      <div className="relative flex items-center">
        {/* Left Outer Arrow */}
        <button
          type="button"
          onClick={() => scrollByDirection("left")}
          disabled={!canScrollLeft}
          aria-label="Previous faculty member"
          className={`hidden md:inline-flex absolute -left-4 lg:-left-6 z-20 h-11 w-11 items-center justify-center rounded-full border border-[#DCEAFF] bg-white text-[#09265F] shadow-md transition ${
            canScrollLeft
              ? "hover:border-[#0785F5] hover:bg-[#EAF5FF]"
              : "opacity-45 cursor-not-allowed"
          }`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        {/* Scroll Track */}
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
          {facultyList.map((person, idx) => (
            <FacultyCard
              key={`${person.name}-${idx}`}
              person={person}
              index={idx}
              onViewLectures={scrollToLectures}
            />
          ))}
        </div>

        {/* Right Outer Arrow */}
        <button
          type="button"
          onClick={() => scrollByDirection("right")}
          disabled={!canScrollRight}
          aria-label="Next faculty member"
          className={`hidden md:inline-flex absolute -right-4 lg:-right-6 z-20 h-11 w-11 items-center justify-center rounded-full border border-[#DCEAFF] bg-white text-[#09265F] shadow-md transition ${
            canScrollRight
              ? "hover:border-[#0785F5] hover:bg-[#EAF5FF]"
              : "opacity-45 cursor-not-allowed"
          }`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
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
        aria-label="Faculty slides"
      >
        {facultyList.map((person, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={`dot-${person.name}-${idx}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`View faculty ${idx + 1}: ${person.name}`}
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
