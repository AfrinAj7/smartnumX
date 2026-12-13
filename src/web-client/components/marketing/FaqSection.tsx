"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { HomepageContent } from "@/server/site-content/homepage";

type FaqItem = HomepageContent["faqs"][number];

export function FaqSection({ faqs }: { faqs: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [showAll, setShowAll] = useState(false);

  if (faqs.length === 0) return null;

  const hasMore = faqs.length > 5;
  const visibleFaqs = showAll ? faqs : faqs.slice(0, 5);
  const remainingCount = faqs.length - 5;

  const toggleItem = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="relative overflow-hidden bg-gradient-to-b from-white via-[#F5F9FF] to-white py-14 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Location Badge, Heading, Description & Subtle Illustration */}
          <div className="lg:col-span-5 flex flex-col items-center text-center lg:items-start lg:text-left">
            <span className="mb-3.5 inline-flex items-center gap-1.5 rounded-full border border-[#DCEAFF] bg-[#EAF5FF] px-3.5 py-1 text-xs sm:text-sm font-bold text-[#09265F]">
              <span aria-hidden="true">📍</span>
              <span>Indirapuram, Ghaziabad</span>
            </span>

            <h2
              id="faq-title"
              className="font-extrabold tracking-tight text-[#09265F]"
              style={{
                fontSize: "clamp(2rem, 3.8vw, 3.35rem)",
                lineHeight: 1.08,
              }}
            >
              Frequently Asked{" "}
              <span className="text-[#FF7900]">Questions</span>
            </h2>

            <p className="mt-4 max-w-md text-sm sm:text-base font-medium leading-relaxed text-[#53677F]">
              Everything you need to know about SmartNumX coaching in Indirapuram, Ghaziabad.
            </p>

            {/* Subtle Educational Illustration (No heavy card frame) */}
            <div className="mt-4 mb-2 flex items-center justify-center lg:mt-0 lg:mb-0 lg:justify-start">
              <div className="relative flex items-center opacity-95">
                <Image
                  src="/icons/faq.webp"
                  alt="SmartNumX study books illustration"
                  width={320}
                  height={320}
                  className="h-82 w-82 sm:h-56 sm:w-56 lg:h-[300px] lg:w-[300px] lg:-mt-[0px] object-contain"
                  loading="lazy"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Accessible Accordion + View More + Bottom CTA */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex flex-col gap-3">
              {visibleFaqs.map((faq, idx) => {
                const isOpen = openIndex === idx;
                const panelId = `faq-panel-${idx}`;
                const buttonId = `faq-btn-${idx}`;

                return (
                  <div
                    key={`${faq.question}-${idx}`}
                    className={`rounded-[12px] border bg-white transition-colors duration-200 ${isOpen
                      ? "border-[#0785F5]/45 shadow-[0_8px_22px_-12px_rgba(9,38,95,0.14)]"
                      : "border-[#DCEAFF] hover:border-[#0785F5]/35"
                      }`}
                  >
                    <h3 className="m-0">
                      <button
                        id={buttonId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(idx)}
                        className="flex w-full min-h-[54px] items-center justify-between gap-4 px-4 py-3.5 sm:px-5 sm:py-4 text-left text-sm sm:text-base font-bold text-[#09265F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0785F5] focus-visible:ring-offset-1 rounded-[12px]"
                      >
                        <span className="leading-snug">{faq.question}</span>
                        <span
                          aria-hidden="true"
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-lg font-bold transition-colors ${isOpen
                            ? "bg-[#FFF2E6] text-[#FF7900]"
                            : "bg-[#EAF5FF] text-[#0755B5]"
                            }`}
                        >
                          {isOpen ? "−" : "+"}
                        </span>
                      </button>
                    </h3>

                    {/* Smooth CSS Grid expand/collapse keeping text in DOM for SEO */}
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className={`grid transition-all duration-200 ease-out ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                        }`}
                    >
                      <div className="overflow-hidden">
                        <p className="px-4 pb-4 pt-0.5 sm:px-5 sm:pb-5 text-sm sm:text-[15px] font-normal leading-relaxed text-[#53677F]">
                          {faq.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* View More / Show Less Toggle (when > 5 FAQs) */}
            {hasMore && (
              <div className="mt-4 flex justify-center lg:justify-start">
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#DCEAFF] bg-white px-5 py-2 text-xs sm:text-sm font-bold text-[#0755B5] shadow-xs transition hover:border-[#0785F5] hover:bg-[#EAF5FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0785F5]"
                >
                  <span>
                    {showAll
                      ? "Show Fewer FAQs"
                      : `View More FAQs (${remainingCount} more)`}
                  </span>
                  <span aria-hidden="true">{showAll ? "↑" : "↓"}</span>
                </button>
              </div>
            )}

            {/* Compact Bottom Demo CTA */}
            <div className="mt-7 flex flex-col items-center justify-between gap-4 rounded-[16px] border border-[#DCEAFF] bg-[#EAF5FF]/70 p-5 sm:flex-row sm:px-6 sm:py-5 text-center sm:text-left">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-[#09265F]">
                  Still have questions?
                </h3>
                <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#53677F]">
                  Let us help you choose the right programme.
                </p>
              </div>

              <Link
                href="#book-demo"
                className="inline-flex min-h-[46px] w-full sm:w-auto shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#FF7900] px-6 py-2.5 text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(255,121,0,0.5)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#e66d00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7900] focus-visible:ring-offset-2"
              >
                <span>Book a Free Demo</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
