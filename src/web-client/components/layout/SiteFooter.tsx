"use client";

import Image from "next/image";
import Link from "next/link";
import type { HomepageContent } from "@/server/site-content/homepage";

type SiteFooterProps = {
  contact?: HomepageContent["contact"];
  email?: string;
  phone?: string;
  secondaryPhone?: string;
  whatsappNumber?: string;
  address?: string;
};

export function SiteFooter({
  contact,
  email = contact?.email || "gosmartnum@gmail.com",
  phone = contact?.phone || "+91 99589 66823",
  whatsappNumber = contact?.whatsapp || "+91 99589 66823",
  address = contact?.address || "04224, ATS Advantage, Indirapuram, Ghaziabad, UP - 201014",
}: SiteFooterProps) {
  const number = whatsappNumber?.replace(/\D/g, "");
  const phoneDigits = phone.replace(/[^+\d]/g, "");

  const instagramUrl = contact?.instagramUrl || "https://www.instagram.com/smartnumofficial/";
  const facebookUrl = contact?.facebookUrl || "https://www.facebook.com/profile.php?id=61594903500934";
  const youtubeUrl = contact?.youtubeUrl || "https://www.youtube.com/@GoSmartNum";
  const linkedInUrl = contact?.linkedInUrl || "https://www.linkedin.com/company/smartnum/about/";

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="site-footer" id="site-footer">
      {/* 4-Column Main Footer */}
      <div className="footer-main">
        {/* Column 1: Brand & Identity */}
        <div className="footer-brand-column">
          <Link className="brand-wordmark" href="/" aria-label="SmartNum Home">
            <Image
              className="brand-wordmark-image footer-logo-image"
              src="/images/FOOTERLogo.png"
              alt="SmartNum Footer Logo"
              width={900}
              height={480}
              priority
            />
          </Link>
          <p className="footer-brand-desc">
            Maths &amp; Science coaching for Classes 9–12, IIT-JEE &amp; Olympiads in Indirapuram.
          </p>
          <div className="footer-location">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f57c00" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <a
              href={contact?.mapsUrl || "https://share.google/8gHRuZQQxRuYAkqVd"}
              target="_blank"
              rel="noreferrer"
              className="footer-address-link"
              title="Open campus in Google Maps"
            >
              {address}
            </a>
          </div>

          <div className="footer-social-inline">
            {instagramUrl && (
              <a className="social-circle insta" href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
            )}
            {facebookUrl && (
              <a className="social-circle fb" href={facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </a>
            )}
            {youtubeUrl && (
              <a className="social-circle yt" href={youtubeUrl} target="_blank" rel="noopener noreferrer" aria-label="YouTube">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
                  <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="white" />
                </svg>
              </a>
            )}
            {linkedInUrl && (
              <a className="social-circle linkedin" href={linkedInUrl} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect x="2" y="9" width="4" height="12" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
              </a>
            )}
          </div>
        </div>

        {/* Column 2: Quick Links */}
        <div className="footer-link-group">
          <h2>EXPLORE</h2>
          <Link className="footer-link-item" href="/about">About SmartNum</Link>
          <Link className="footer-link-item" href="/#teachers">Faculty</Link>
          <Link className="footer-link-item" href="/#results">Student Results</Link>
          <Link className="footer-link-item" href="/#faq">FAQs</Link>
          <Link className="footer-link-item" href="/#visit-us">Visit Campus</Link>
        </div>

        {/* Column 3: Batches & Tests */}
        <div className="footer-link-group">
          <h2>PROGRAMMES</h2>
          <Link className="footer-link-item" href="/batches/class-9-maths-science-tuition">Class 9–10 Tuition</Link>
          <Link className="footer-link-item" href="/batches/class-11-foundation-and-boards">Class 11–12 Boards</Link>
          <Link className="footer-link-item" href="/batches/iit-jee-mains-preparation">IIT-JEE Prep</Link>
          <Link className="footer-link-item" href="/batches/maths-science-olympiads">Olympiads</Link>
          <Link className="footer-link-item" href="/test-series">CBT Test Series</Link>
          <Link className="footer-link-item" href="/batches">All Batches →</Link>
        </div>

        {/* Column 4: Contact & Hours */}
        <div className="footer-link-group footer-contact">
          <h2>CONTACT</h2>
          {phone && (
            <a className="footer-contact-item" href={`tel:${phoneDigits}`}>
              <span className="footer-contact-icon" aria-hidden="true">📞</span>
              <span>{phone}</span>
            </a>
          )}{email && (
            <a className="footer-contact-item" href={`mailto:${email}`}>
              <span className="footer-contact-icon" aria-hidden="true">✉️</span>
              <span>{email}</span>
            </a>
          )}
          {number && (
            <a className="footer-contact-item" href={`https://wa.me/${number}`} target="_blank" rel="noopener noreferrer">
              <span className="footer-contact-icon whatsapp" aria-hidden="true">💬</span>
              <span>WhatsApp</span>
            </a>
          )}

          <div className="footer-hours-card">
            <span className="hours-title">🕒 Mon – Sat: 10 AM – 7 PM</span>
          </div>
        </div>
      </div>

      {/* Footer Bottom Legal Bar */}
      <div className="footer-bottom">
        <span className="footer-copyright">
          © {new Date().getFullYear()} SmartNum Learning Space. All rights reserved.
        </span>

        <div className="footer-credit">
          Designed &amp; Developed By {"—"}
          <a
            href="https://www.bazaarx.co"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-credit-link"
          >
            {"—"} Bazaarx.Co
          </a>

          <a
            href="https://www.bazaarx.co"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-credit-link"
          >

          </a>

        </div>

        <div className="footer-legal-wrap">
          <Link href="/policies/terms">Terms</Link>
          <span className="footer-divider" aria-hidden="true">|</span>
          <Link href="/policies/privacy">Privacy Policy</Link>
          <span className="footer-divider" aria-hidden="true">|</span>
          <Link href="/policies/refund">Refund Policy</Link>
          <span className="footer-divider" aria-hidden="true">|</span>
          <Link href="/policies/child-safety">Child Safety</Link>
          <button className="scroll-to-top" onClick={scrollToTop} aria-label="Scroll to top">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="18 15 12 9 6 15" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
}