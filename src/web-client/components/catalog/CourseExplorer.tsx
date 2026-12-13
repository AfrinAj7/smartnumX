"use client";

import Link from "next/link";
import { useState } from "react";
import { ProgrammeCard, type ProgrammeCardItem } from "./ProgrammeCard";

type CategoryTabId = "mathematics" | "reasoning" | "stem" | "olympiads";

interface CategoryTab {
  id: CategoryTabId;
  label: string;
}

const CATEGORY_TABS: CategoryTab[] = [
  { id: "mathematics", label: "Mathematics" },
  { id: "reasoning", label: "Reasoning" },
  { id: "stem", label: "STEM" },
  { id: "olympiads", label: "Olympiads" },
];

const ALL_PROGRAMMES: Record<CategoryTabId, ProgrammeCardItem[]> = {
  mathematics: [
    {
      id: "classes-9-12",
      title: "Classes 9–12",
      imageSrc: "/icons/cap.png",
      imageAlt: "Classes 9 to 12 board tuition graduation cap",
      href: "/batches/class-10-board-excellence",
      accent: "blue",
    },
    {
      id: "foundation-courses",
      title: "Foundation Courses",
      imageSrc: "/icons/books.png",
      imageAlt: "Foundation courses stacked textbooks",
      href: "/batches/class-11-foundation-and-boards",
      accent: "orange",
    },
    {
      id: "iit-jee",
      title: "IIT-JEE",
      subtitle: "(Main & Advanced)",
      imageSrc: "/icons/bullseye.webp",
      imageAlt: "IIT-JEE Main and Advanced target bullseye",
      href: "/batches/iit-jee-advanced-mentorship",
      accent: "purple",
    },
    {
      id: "maths-science-olympiads",
      title: "Maths & Science Olympiads",
      imageSrc: "/icons/trophy.webp",
      imageAlt: "Maths and Science Olympiads trophy",
      href: "/batches/maths-science-olympiads",
      accent: "green",
    },
  ],
  reasoning: [
    {
      id: "reasoning-foundation",
      title: "Foundation Reasoning",
      subtitle: "(Classes 9–10)",
      imageSrc: "/icons/books.png",
      imageAlt: "Foundation reasoning books",
      href: "/batches/class-9-maths-science-tuition",
      accent: "orange",
    },
    {
      id: "reasoning-olympiads",
      title: "Olympiad Aptitude",
      subtitle: "(NTSE & IOQM)",
      imageSrc: "/icons/trophy.webp",
      imageAlt: "Olympiad aptitude trophy",
      href: "/batches/maths-science-olympiads",
      accent: "green",
    },
    {
      id: "reasoning-jee",
      title: "Analytical JEE Drills",
      subtitle: "(Main & Advanced)",
      imageSrc: "/icons/bullseye.webp",
      imageAlt: "Analytical JEE drills target",
      href: "/batches/iit-jee-mains-preparation",
      accent: "purple",
    },
    {
      id: "reasoning-boards",
      title: "Case-Study & Logic",
      subtitle: "(Classes 9–12)",
      imageSrc: "/icons/cap.png",
      imageAlt: "Board case-study and logic cap",
      href: "/batches",
      accent: "blue",
    },
  ],
  stem: [
    {
      id: "stem-9-12",
      title: "Classes 9–12 Science",
      subtitle: "(Physics & Chemistry)",
      imageSrc: "/icons/cap.png",
      imageAlt: "Classes 9 to 12 Science graduation cap",
      href: "/batches/class-9-maths-science-tuition",
      accent: "blue",
    },
    {
      id: "stem-foundation",
      title: "Applied STEM Base",
      imageSrc: "/icons/books.png",
      imageAlt: "Applied STEM foundation books",
      href: "/batches/class-11-foundation-and-boards",
      accent: "orange",
    },
    {
      id: "stem-jee",
      title: "IIT-JEE STEM",
      subtitle: "(PCM Mentorship)",
      imageSrc: "/icons/bullseye.webp",
      imageAlt: "IIT-JEE STEM target",
      href: "/batches/iit-jee-advanced-mentorship",
      accent: "purple",
    },
    {
      id: "stem-olympiads",
      title: "Science Olympiads",
      imageSrc: "/icons/trophy.webp",
      imageAlt: "Science Olympiads trophy",
      href: "/batches/maths-science-olympiads",
      accent: "green",
    },
  ],
  olympiads: [
    {
      id: "olympiad-main",
      title: "Maths & Science Olympiads",
      imageSrc: "/icons/trophy.webp",
      imageAlt: "Maths and Science Olympiads trophy",
      href: "/batches/maths-science-olympiads",
      accent: "green",
    },
    {
      id: "olympiad-foundation",
      title: "Junior Olympiad Prep",
      subtitle: "(Classes 9–10)",
      imageSrc: "/icons/books.png",
      imageAlt: "Junior Olympiad books",
      href: "/batches/class-9-maths-science-tuition",
      accent: "orange",
    },
    {
      id: "olympiad-jee",
      title: "IOQM & JEE Bridge",
      subtitle: "(Problem Solving)",
      imageSrc: "/icons/bullseye.webp",
      imageAlt: "IOQM and JEE bridge target",
      href: "/batches/iit-jee-advanced-mentorship",
      accent: "purple",
    },
    {
      id: "olympiad-senior",
      title: "Classes 11–12 Honours",
      imageSrc: "/icons/cap.png",
      imageAlt: "Classes 11 to 12 honours cap",
      href: "/batches/class-12-board-mastery",
      accent: "blue",
    },
  ],
};

function CategoryIcon({ id, active }: { id: CategoryTabId; active: boolean }) {
  if (id === "mathematics") {
    return (
      <span
        aria-hidden="true"
        className="text-base font-extrabold leading-none text-[#FF8500]"
      >
        &Sigma;
      </span>
    );
  }
  if (id === "reasoning") {
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke={active ? "#16A8F5" : "#0785F5"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="2.5" />
        <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(30 12 12)" />
        <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-30 12 12)" />
      </svg>
    );
  }
  if (id === "stem") {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#FF8500"
        strokeWidth="2.1"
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
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#FF8500"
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
  );
}

export function CourseExplorer() {
  const [activeTab, setActiveTab] = useState<CategoryTabId>("mathematics");
  const cards = ALL_PROGRAMMES[activeTab];

  return (
    <div className="relative z-10 w-full">
      {/* 1. Category Selection Tabs (No scrollbar on mobile) */}
      <div
        className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-center gap-2 sm:gap-2.5"
        role="tablist"
        aria-label="Programme categories"
      >
        {CATEGORY_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls="programmes-cards-panel"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] sm:min-h-[44px] shrink-0 items-center gap-1.5 sm:gap-2 rounded-full border px-3.5 py-2 sm:px-5 text-xs sm:text-[0.95rem] font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0785F5] focus-visible:ring-offset-2 ${
                isActive
                  ? "border-[#09265F] bg-[#09265F] text-white shadow-[0_8px_20px_-8px_rgba(9,38,95,0.45)]"
                  : "border-[#DCEAFF] bg-white text-[#09265F] shadow-xs hover:border-[#0785F5]/50 hover:bg-[#F5F9FF]"
              }`}
            >
              <CategoryIcon id={tab.id} active={isActive} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 2. Four Programme Cards Grid */}
      <div
        id="programmes-cards-panel"
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        className="mt-7 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:gap-6 xl:grid-cols-4"
      >
        {cards.map((card) => (
          <ProgrammeCard key={card.id} item={card} />
        ))}
      </div>

      {/* 3. Compact Learning Features Strip (Single line on mobile & desktop) */}
      <div className="mx-auto mt-8 max-w-3xl rounded-full border border-[#DCEAFF] bg-white px-2 py-2.5 shadow-[0_8px_24px_-12px_rgba(9,38,95,0.1)] sm:px-6 sm:py-3">
        <div className="grid grid-cols-3 divide-x divide-[#E2ECFA]">
          <div className="flex items-center justify-center gap-1.5 px-1 sm:gap-2.5 sm:px-3">
            <span className="inline-flex h-6 w-6 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-md sm:rounded-lg border border-[#0785F5]/25 bg-[#F2F8FF] text-[#0755B5]">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="sm:h-[17px] sm:w-[17px]"
                aria-hidden="true"
              >
                <rect x="2" y="4" width="20" height="16" rx="3" />
                <polygon points="10 9 16 12 10 15 10 9" fill="currentColor" />
              </svg>
            </span>
            <span className="text-[10.5px] leading-tight sm:text-sm font-semibold text-[#09265F] whitespace-nowrap">
              Video Classes
            </span>
          </div>

          <div className="flex items-center justify-center gap-1.5 px-1 sm:gap-2.5 sm:px-3">
            <span className="inline-flex h-6 w-6 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-md sm:rounded-lg border border-[#0785F5]/25 bg-[#F2F8FF] text-[#0755B5]">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="sm:h-[17px] sm:w-[17px]"
                aria-hidden="true"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="8" y1="13" x2="16" y2="13" />
                <line x1="8" y1="17" x2="13" y2="17" />
              </svg>
            </span>
            <span className="text-[10.5px] leading-tight sm:text-sm font-semibold text-[#09265F] whitespace-nowrap">
              Practice Tests
            </span>
          </div>

          <div className="flex items-center justify-center gap-1.5 px-1 sm:gap-2.5 sm:px-3">
            <span className="inline-flex h-6 w-6 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-md sm:rounded-lg border border-[#0785F5]/25 bg-[#F2F8FF] text-[#0755B5]">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="sm:h-[17px] sm:w-[17px]"
                aria-hidden="true"
              >
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
            </span>
            <span className="text-[10.5px] leading-tight sm:text-sm font-semibold text-[#09265F] whitespace-nowrap">
              Progress Tracking
            </span>
          </div>
        </div>
      </div>

      {/* 4. Bottom Call-To-Action Buttons (Single line on mobile & desktop) */}
      <div className="mt-7 flex w-full flex-row items-center justify-center gap-2 sm:gap-4">
        <Link
          href="#book-demo"
          className="inline-flex min-h-[44px] sm:min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-1 sm:gap-2 whitespace-nowrap rounded-full bg-[#FF8500] px-3 py-2.5 sm:px-7 sm:py-3 text-[11.5px] sm:text-base font-bold text-white shadow-[0_12px_26px_-8px_rgba(255,133,0,0.55)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#e87900] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8500] focus-visible:ring-offset-2"
        >
          <span>Book a Free Demo Class</span>
          <span aria-hidden="true">&rarr;</span>
        </Link>

        <Link
          href="#book-demo"
          className="inline-flex min-h-[44px] sm:min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap rounded-full border border-[#BFDBFE] bg-white px-3 py-2 sm:px-7 sm:py-2.5 text-[11.5px] sm:text-base font-bold text-[#09265F] shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#0785F5] hover:bg-[#F5F9FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0785F5] focus-visible:ring-offset-2"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#0755B5"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="hidden sm:inline-block sm:h-[18px] sm:w-[18px]"
            aria-hidden="true"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span>Help Me Choose</span>
          <span aria-hidden="true" className="text-[#0755B5]">
            &#8599;
          </span>
        </Link>
      </div>
    </div>
  );
}
