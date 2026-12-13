import Image from "next/image";
import type { HomepageContent } from "@/server/site-content/homepage";

type ContactDetails = HomepageContent["contact"];

const SECTION_BG_IMAGE =
  "https://raw.githubusercontent.com/AfrinAj7/Media-Files/main/SmartNumX%20Storefront%20Waves.png";

export function VisitUsSection({ contact }: { contact: ContactDetails }) {
  const address =
    contact.address || "04224, ATS Advantage, Indirapuram, Ghaziabad, UP - 201014";
  const primaryPhone = contact.phone || "+91 99589 47774";
  const email = contact.email || "gosmartnum@gmail.com";
  const whatsapp = contact.whatsapp || "+91 99589 66823";
  const whatsappDigits = whatsapp.replace(/\D/g, "");

  const encodedAddress = encodeURIComponent(address);
  const mapsSearchUrl =
    contact.mapsUrl || "https://share.google/8gHRuZQQxRuYAkqVd";

  return (
    <section
      id="visit-us"
      aria-labelledby="visit-title"
      className="relative isolate w-full overflow-hidden bg-[#F3F8FF] px-5 py-12 sm:px-[5%] lg:py-[70px]"
    >
      {/* Supplied Storefront & Waves Background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <Image
          src={SECTION_BG_IMAGE}
          alt="SmartNumX Indirapuram storefront and decorative waves"
          fill
          sizes="100vw"
          className="object-cover object-top"
          unoptimized
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-white/80 via-[#F3F8FF]/55 to-transparent lg:bg-gradient-to-r lg:from-white/80 lg:via-white/30 lg:to-transparent"
        />
      </div>

      <div className="relative z-10 mx-auto max-w-[1440px]">
        {/* Top-Left Heading Area (Centered on mobile) */}
        <div className="mb-8 max-w-2xl text-center lg:mb-10 lg:text-left">
          <div className="mb-2.5 flex justify-center lg:justify-start">
            <span
              aria-hidden="true"
              className="inline-block h-1 w-8 rounded-full bg-[#FF7900]"
            />
          </div>

          <h2
            id="visit-title"
            className="font-extrabold tracking-tight text-[#09265F]"
            style={{
              fontSize: "clamp(2.25rem, 4.5vw, 4.35rem)",
              lineHeight: 1.06,
            }}
          >
            Visit SmartNumX
            <br />
            <span className="relative inline-flex items-center gap-2 text-[#FF7900]">
              <span className="relative inline-block">
                Indirapuram
                <svg
                  aria-hidden="true"
                  viewBox="0 0 240 16"
                  fill="none"
                  className="absolute -bottom-1.5 left-0 h-3 w-full text-[#FF7900]"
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
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#FF7900"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-7 w-7 sm:h-9 sm:w-9 shrink-0"
                aria-hidden="true"
              >
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </span>
          </h2>

          <p
            className="mt-4 font-medium text-[#53677F]"
            style={{ fontSize: "clamp(1rem, 1.3vw, 1.25rem)" }}
          >
            Drop by our center or reach us on phone and WhatsApp.
          </p>
        </div>

        {/* Two Equal Columns: Left Contact Card + Right Google Maps */}
        <div className="grid grid-cols-1 items-stretch gap-7 lg:grid-cols-2 lg:gap-8">
          {/* Left Column: Contact Information Card */}
          <div className="flex h-full flex-col justify-between rounded-[20px] border border-[#DFEAF5] bg-white/95 p-5 sm:p-6 lg:p-8 shadow-[0_16px_40px_-18px_rgba(9,38,95,0.14)] backdrop-blur-xs">
            <div className="divide-y divide-[#E8F1FC]">
              {/* Row 1: Center Address */}
              <div className="flex items-start gap-4 pb-5">
                <span className="inline-flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[12px] bg-[#EAF4FF] text-[#0755B5]">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z" />
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base sm:text-lg font-extrabold text-[#09265F]">
                    Center Address
                  </h3>
                  <p className="mt-1 text-sm sm:text-[15px] font-medium leading-relaxed text-[#53677F]">
                    {address}
                  </p>
                  <a
                    href={mapsSearchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#0755B5] hover:text-[#09265F] hover:underline"
                  >
                    <span>Get Directions on Google Maps</span>
                    <span aria-hidden="true">&#8599;</span>
                  </a>
                </div>
              </div>

              {/* Row 2: Phone & WhatsApp */}
              <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <span className="inline-flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[12px] bg-[#E9F9EF] text-[#16A34A]">
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                  </span>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#09265F]">
                      Phone &amp; WhatsApp
                    </h3>
                    <p className="mt-1 text-sm sm:text-[15px] font-semibold text-[#53677F]">
                      <a
                        href={`tel:${primaryPhone.replace(/[^+\d]/g, "")}`}
                        className="hover:text-[#09265F]"
                      >
                        {primaryPhone}
                      </a>
                    </p>
                  </div>
                </div>

                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 self-start sm:self-center rounded-full border border-[#BBF7D0] bg-[#ECFDF3] px-4 py-2 text-xs sm:text-sm font-bold text-[#15803D] shadow-xs transition hover:bg-[#DCFCE7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.95L0 24l6.32-1.66a11.87 11.87 0 0 0 5.74 1.47h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.43zm-8.46 18.32h-.01a9.9 9.9 0 0 1-5.04-1.38l-.36-.21-3.75.98 1-3.65-.24-.38a9.86 9.86 0 0 1-1.52-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 6.99 2.9a9.83 9.83 0 0 1 2.9 7c0 5.45-4.44 9.89-9.87 9.89z" />
                    </svg>
                    <span>Chat on WhatsApp</span>
                  </a>
                )}
              </div>

              {/* Row 3: Email & Queries */}
              <div className="flex items-start gap-4 py-5">
                <span className="inline-flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[12px] bg-[#F3EEFF] text-[#7C3AED]">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="20" height="16" x="2" y="4" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-extrabold text-[#09265F]">
                    Email &amp; Queries
                  </h3>
                  <p className="mt-1 text-sm sm:text-[15px] font-medium text-[#53677F] break-all">
                    <a
                      href={`mailto:${email}`}
                      className="hover:text-[#0755B5] hover:underline"
                    >
                      {email}
                    </a>
                  </p>
                </div>
              </div>

              {/* Row 4: Center Timings */}
              <div className="flex items-start gap-4 py-5">
                <span className="inline-flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[12px] bg-[#FFF3E6] text-[#FF7900]">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#09265F]">
                    Center Timings
                  </h3>
                  <p className="mt-1 text-sm sm:text-[15px] font-medium text-[#53677F]">
                    Monday – Saturday: 9:00 AM – 8:00 PM
                  </p>
                </div>
              </div>
            </div>

            {/* Social Media Links */}
            <div className="border-t border-[#E8F1FC] pt-5">
              <h3 className="text-sm sm:text-base font-extrabold text-[#09265F]">
                Follow SmartNumX
              </h3>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                {contact.instagramUrl && (
                  <a
                    href={contact.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="SmartNumX Instagram"
                    className="inline-flex items-center gap-2 rounded-full border border-[#DCEAFF] bg-white px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#09265F] shadow-xs transition hover:-translate-y-0.5 hover:border-[#0785F5]/50 hover:bg-[#F5F9FF]"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#E1306C" strokeWidth="2.1" aria-hidden="true">
                      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                    </svg>
                    <span>Instagram</span>
                  </a>
                )}
                {contact.facebookUrl && (
                  <a
                    href={contact.facebookUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="SmartNumX Facebook"
                    className="inline-flex items-center gap-2 rounded-full border border-[#DCEAFF] bg-white px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#09265F] shadow-xs transition hover:-translate-y-0.5 hover:border-[#0785F5]/50 hover:bg-[#F5F9FF]"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="#1877F2" aria-hidden="true">
                      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                    </svg>
                    <span>Facebook</span>
                  </a>
                )}
                {contact.youtubeUrl && (
                  <a
                    href={contact.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="SmartNumX YouTube"
                    className="inline-flex items-center gap-2 rounded-full border border-[#DCEAFF] bg-white px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#09265F] shadow-xs transition hover:-translate-y-0.5 hover:border-[#0785F5]/50 hover:bg-[#F5F9FF]"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="#FF0000" aria-hidden="true">
                      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
                      <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="white" />
                    </svg>
                    <span>YouTube</span>
                  </a>
                )}
                {contact.linkedInUrl && (
                  <a
                    href={contact.linkedInUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="SmartNumX LinkedIn"
                    className="inline-flex items-center gap-2 rounded-full border border-[#DCEAFF] bg-white px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#09265F] shadow-xs transition hover:-translate-y-0.5 hover:border-[#0785F5]/50 hover:bg-[#F5F9FF]"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="#0A66C2" aria-hidden="true">
                      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                      <rect x="2" y="9" width="4" height="12" />
                      <circle cx="4" cy="4" r="2" />
                    </svg>
                    <span>LinkedIn</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Google Maps */}
          <div className="relative h-full min-h-[360px] sm:min-h-[420px] lg:min-h-[540px] w-full overflow-hidden rounded-[20px] border border-[#DFEAF5] bg-white shadow-[0_16px_40px_-18px_rgba(9,38,95,0.14)]">
            <a
              href={mapsSearchUrl}
              target="_blank"
              rel="noreferrer"
              className="absolute left-3.5 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-bold text-[#0755B5] shadow-sm backdrop-blur-xs transition hover:bg-white hover:text-[#09265F]"
            >
              <span>Open in Maps</span>
              <span aria-hidden="true">&#8599;</span>
            </a>

            <iframe
              title="SmartNumX Indirapuram Location Map"
              src={`https://maps.google.com/maps?q=${encodedAddress}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
              width="100%"
              height="100%"
              className="h-full w-full min-h-[360px] sm:min-h-[420px] lg:min-h-[540px] border-0"
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
