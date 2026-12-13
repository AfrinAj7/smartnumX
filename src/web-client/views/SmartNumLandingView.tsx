import Image from "next/image";
import { CourseExplorer } from "@/web-client/components/catalog/CourseExplorer";
import { DemoLeadForm } from "@/web-client/components/forms/DemoLeadForm";
import { HeroCarousel } from "@/web-client/components/marketing/HeroCarousel";
import { WhySmartNumSection } from "@/web-client/components/marketing/WhySmartNumSection";
import { DemoVideoGallery } from "@/web-client/components/marketing/DemoVideoGallery";
import { VisitUsSection } from "@/web-client/components/marketing/VisitUsSection";
import { SiteFooter } from "@/web-client/components/layout/SiteFooter";
import { SiteHeader } from "@/web-client/components/layout/SiteHeader";
import { TestimonialsCarousel } from "@/web-client/components/marketing/TestimonialsCarousel";
import { FacultyCarousel } from "@/web-client/components/marketing/FacultyCarousel";
import { FaqSection } from "@/web-client/components/marketing/FaqSection";
import { MobileFloatingActions } from "@/web-client/components/marketing/MobileFloatingActions";
import { ScrollRevealProvider } from "@/web-client/components/animation/ScrollRevealProvider";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getHomepageContent } from "@/server/site-content/homepage";

export async function SmartNumLandingView() {
  const [content, session] = await Promise.all([
    getHomepageContent(db),
    getSession(),
  ]);
  const questions = content.faqs.filter((faq) => faq.published);
  const contactPhone = content.contact.phone || process.env.NEXT_PUBLIC_SITE_PHONE || "+91 99589 47774";
  const whatsappNumber = content.contact.whatsapp || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "+91 99589 47774";

  const faqStructuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };

  const navUser = session?.user
    ? {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }
    : null;

  return (
    <div className="site-home">
      <SiteHeader phone={contactPhone} whatsappNumber={whatsappNumber} user={navUser} />
      <ScrollRevealProvider>
        <main>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(faqStructuredData).replace(/</g, "\\u003c") }}
          />

          {/* 1. Clean Hero (matches reference) */}
          <HeroCarousel slides={content.heroSlides} />

          {/* 2. Trust Strip */}
          <section className="trust-strip" aria-label="SmartNum statistics">
            {content.metrics.map((metric) => (
              <div key={metric.label}>
                <strong>{metric.value}</strong>
                <span>{metric.label}</span>
              </div>
            ))}
          </section>

          {/* 3. Explore Batches & Programmes */}
          <section
            className="relative overflow-hidden bg-gradient-to-b from-[#F2F8FF] via-[#F7FBFF] to-[#EAF3FF] py-12 sm:py-16 lg:py-20"
            id="course-explorer"
            aria-labelledby="explore-title"
          >
            {/* Bottom Decorative Curved Waves (Blue Left + Orange Right) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1440 160"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full sm:h-28 lg:h-32"
            >
              <path
                d="M0 95C160 30 330 120 520 145C690 168 850 160 1000 160H0V95Z"
                fill="#0785F5"
                fillOpacity="0.16"
              />
              <path
                d="M0 118C145 65 290 132 450 160H0V118Z"
                fill="#0755B5"
              />
              <path
                d="M930 160C1120 145 1270 88 1440 68V160H930Z"
                fill="#FF8500"
                fillOpacity="0.24"
              />
              <path
                d="M1060 160C1215 148 1335 112 1440 94V160H1060Z"
                fill="#FF8500"
              />
            </svg>

            <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
              <div className="mx-auto mb-8 max-w-3xl text-center sm:mb-10">
                <h2
                  id="explore-title"
                  className="font-extrabold tracking-tight text-[#09265F]"
                  style={{
                    fontSize: "clamp(1.875rem, 4.2vw, 3.65rem)",
                    lineHeight: 1.1,
                  }}
                >
                  Explore Batches &amp;{" "}
                  <span className="relative inline-block text-[#FF8500]">
                    Programmes
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 260 16"
                      fill="none"
                      className="absolute -bottom-1.5 left-0 h-3 w-full text-[#FF8500]"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M4 11C74 4 176 3 256 10"
                        stroke="currentColor"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </h2>
                <p
                  className="mt-4 font-medium text-[#58677D] sm:mt-5"
                  style={{ fontSize: "clamp(1rem, 1.35vw, 1.25rem)" }}
                >
                  Classes 9–12 &bull; IIT-JEE &bull; Olympiads
                </p>
              </div>
              <CourseExplorer />
            </div>
          </section>

          {/* 4. Why SmartNumX? */}
          <WhySmartNumSection />

          {/* Programme Cards / SmartNum Offerings */}
          <section className="programmes-strip" aria-labelledby="programmes-title">
            <div className="section-wrap">
              <div className="section-heading offerings-heading-row">
                <div className="offerings-heading-copy">
                  <span className="section-kicker">— SMARTNUM OFFERINGS</span>
                  <h2 id="programmes-title" className="offerings-headline">
                    Choose a path that matches <span className="highlight-blue">your goal.</span>
                  </h2>
                </div>
              </div>

              <div className="programme-card-grid">
                {content.programs.filter((program) => program.enabled).map((program, index) => (
                  <article className={`programme-card-hero card-theme-${index % 6}`} key={program.title}>
                    {program.imageUrl && (
                      <Image
                        className="programme-card-bg-img"
                        src={program.imageUrl}
                        alt={program.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 50vw"
                        unoptimized
                      />
                    )}

                    <div className="card-top-row">
                      <span className="programme-pill-badge">{program.badge || "PROGRAMME"}</span>
                    </div>

                    <div className="card-body-content">
                      <h3>{program.title}</h3>
                      <p>{program.description}</p>
                    </div>

                    <div className="card-bottom-row">
                      <a className="button-explore-pill" href="#book-demo">
                        Explore Programme <span className="btn-arrow-icon" aria-hidden="true">➔</span>
                      </a>
                      {program.offerBadge && (
                        <span className="offer-badge-float">
                          <span className="offer-gift-icon" aria-hidden="true">🎁</span>
                          {program.offerBadge}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* 5. Book a Free Demo Class + Sample Class Lectures */}
          <section
            id="book-demo"
            aria-labelledby="demo-title"
            className="relative overflow-hidden bg-gradient-to-b from-white via-[#F3F8FF] to-white py-12 sm:py-16 lg:py-20"
          >
            {/* Subtle Bottom Decorative Curves */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full sm:h-24"
            >
              <path
                d="M0 70C170 25 340 95 540 120H0V70Z"
                fill="#0785F5"
                fillOpacity="0.14"
              />
              <path
                d="M980 120C1160 108 1310 62 1440 42V120H980Z"
                fill="#FF8500"
                fillOpacity="0.18"
              />
            </svg>

            <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
              {/* Top Heading spanning the full section */}
              <div className="mb-8 flex items-center justify-center gap-3 text-center md:mb-10 md:justify-start md:text-left">
                <span
                  aria-hidden="true"
                  className="hidden h-1 w-8 shrink-0 rounded-full bg-[#FF8500] md:inline-block"
                />
                <h2
                  id="demo-title"
                  className="font-extrabold tracking-tight text-[#09265F]"
                  style={{
                    fontSize: "clamp(2rem, 4vw, 3.65rem)",
                    lineHeight: 1.08,
                  }}
                >
                  Book a Free{" "}
                  <span className="relative inline-block text-[#FF8500]">
                    Demo Class
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 240 16"
                      fill="none"
                      className="absolute -bottom-1.5 left-0 h-3 w-full text-[#FF8500]"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M4 11C70 4 166 3 236 10"
                        stroke="currentColor"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </h2>
              </div>

              {/* Two-Column Main Content: GIF on Left (no frame/border/radius/shadow), Form on Right */}
              <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 lg:gap-10">
                <div className="w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://raw.githubusercontent.com/AfrinAj7/Media-Files/main/dWbT1BgnYm.gif"
                    alt="SmartNumX interactive online and classroom demo session"
                    className="block h-auto w-full object-cover"
                    loading="lazy"
                  />
                </div>

                <div className="w-full">
                  <DemoLeadForm />
                </div>
              </div>

              {/* Sample Class Lectures Carousel below (uses all published videos from admin panel) */}
              <div id="demo-classes" className="mt-12 sm:mt-14">
                <DemoVideoGallery
                  videos={content.demoVideos.filter((video) => video.published)}
                />
              </div>
            </div>
          </section>

          {/* 6. Our Faculty */}
          <section
            id="teachers"
            aria-labelledby="teachers-title"
            className="relative overflow-hidden bg-gradient-to-b from-white via-[#F4F9FF] to-[#EAF5FF] py-14 sm:py-16 lg:py-20"
          >
            {/* Top-right soft blue curved accent */}
            <svg
              aria-hidden="true"
              viewBox="0 0 600 180"
              preserveAspectRatio="none"
              className="pointer-events-none absolute right-0 top-0 h-28 w-1/2 sm:h-40"
            >
              <path
                d="M120 0C220 95 400 130 600 90V0H120Z"
                fill="#0785F5"
                fillOpacity="0.08"
              />
            </svg>

            {/* Bottom flowing blue + orange waves */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1440 160"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full sm:h-28 lg:h-32"
            >
              <path
                d="M0 95C190 35 390 125 620 148C840 170 1050 155 1240 160H0V95Z"
                fill="#0785F5"
                fillOpacity="0.16"
              />
              <path
                d="M0 118C165 62 325 135 500 160H0V118Z"
                fill="#0755B5"
              />
              <path
                d="M900 160C1110 142 1270 86 1440 62V160H900Z"
                fill="#FF7900"
                fillOpacity="0.24"
              />
              <path
                d="M1060 160C1220 146 1340 110 1440 92V160H1060Z"
                fill="#FF7900"
              />
            </svg>

            <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
              <FacultyCarousel
                faculty={content.faculty}
                videos={content.demoVideos}
              />
            </div>
          </section>

          {/* 7. Student Results (Testimonials) */}
          <section
            id="results"
            aria-labelledby="proof-title"
            className="relative isolate overflow-hidden bg-gradient-to-b from-white via-[#F4F9FF] to-[#EAF5FF] py-14 sm:py-16 lg:py-20"
          >
            {/* Supplied Background / Trophy & Stacked Books Image */}
            <div className="pointer-events-none absolute inset-0 -z-10">
              <Image
                src="https://raw.githubusercontent.com/AfrinAj7/Media-Files/main/Golden%20Trophy%20on%20Stacked%20Books.png"
                alt="Golden trophy on stacked books background"
                fill
                sizes="100vw"
                className="object-cover object-top sm:object-right-top opacity-25 md:opacity-90"
                unoptimized
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-white/85 via-[#F4F9FF]/80 to-[#EAF5FF]/90 md:bg-gradient-to-r md:from-white/95 md:via-[#F4F9FF]/75 md:to-transparent"
              />
            </div>

            {/* Bottom Blue + Orange Decorative Waves */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1440 150"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full sm:h-24 lg:h-28"
            >
              <path
                d="M0 88C180 30 370 115 580 140C800 165 1020 150 1220 150H0V88Z"
                fill="#0785F5"
                fillOpacity="0.14"
              />
              <path
                d="M0 112C155 58 310 128 475 150H0V112Z"
                fill="#0755B5"
              />
              <path
                d="M920 150C1125 135 1280 80 1440 58V150H920Z"
                fill="#FF7900"
                fillOpacity="0.24"
              />
              <path
                d="M1070 150C1225 138 1345 102 1440 85V150H1070Z"
                fill="#FF7900"
              />
            </svg>

            <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
              {/* Upper Heading + Verification Badge */}
              <div className="mb-8 max-w-2xl text-center md:mb-10 md:text-left">
                <div className="mb-2 flex justify-center md:justify-start">
                  <span
                    aria-hidden="true"
                    className="inline-block h-1 w-8 rounded-full bg-[#FF7900]"
                  />
                </div>
                <h2
                  id="proof-title"
                  className="font-extrabold tracking-tight text-[#09265F]"
                  style={{
                    fontSize: "clamp(2.375rem, 4.8vw, 4.75rem)",
                    lineHeight: 1.05,
                  }}
                >
                  Student{" "}
                  <span className="relative inline-block text-[#FF7900]">
                    Results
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

                <p
                  className="mt-4 font-medium text-[#53677F]"
                  style={{ fontSize: "clamp(1rem, 1.45vw, 1.45rem)" }}
                >
                  Verified feedback from SmartNumX learners.
                </p>

                {/* Verified Experiences Pill Badge */}
                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#D4E6FF] bg-[#EAF5FF]/95 px-4 py-2 text-xs sm:text-sm font-bold text-[#09265F] shadow-[0_6px_18px_-8px_rgba(7,133,245,0.3)]">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="#0785F5"
                    aria-hidden="true"
                  >
                    <path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm-1.06 13.54L7.4 12l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41-5.64 5.66z" />
                  </svg>
                  <span>Verified Experiences &bull; 100% Genuine Feedback</span>
                </div>
              </div>

              {/* All Approved Reviews from Admin Panel */}
              <TestimonialsCarousel testimonials={content.testimonials} />
            </div>
          </section>

          {/* 8. FAQ Accordion (All published FAQs from admin; first 5 shown + View More) */}
          <FaqSection faqs={questions} />

          {/* 8. Visit Us */}
          <VisitUsSection contact={content.contact} />
        </main>
      </ScrollRevealProvider>

      {/* 9. Footer */}
      <SiteFooter contact={content.contact} />

      <MobileFloatingActions phone={contactPhone} whatsappNumber={whatsappNumber} />
    </div>
  );
}
