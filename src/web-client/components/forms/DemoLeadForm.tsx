"use client";

import { FormEvent, useState } from "react";

export function DemoLeadForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submitLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    const form = event.currentTarget;
    const values = new FormData(form);
    const utm = Object.fromEntries(
      [...new URLSearchParams(window.location.search).entries()]
        .filter(([key]) => key.startsWith("utm_"))
        .slice(0, 8),
    );

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          studentName: values.get("studentName"),
          phone: values.get("phone"),
          email: values.get("email"),
          studentClass: values.get("studentClass"),
          board: values.get("board"),
          interest: "SmartNum free assessment",
          preferredTime: values.get("preferredTime"),
          acceptedConsent: values.get("acceptedConsent") === "on",
          companyWebsite: values.get("companyWebsite"),
          utm,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(
          response.status === 429
            ? "We’ve received several requests from this connection. Please try again in a little while."
            : "We couldn’t save your request. Please check your details and try again.",
        );
        return;
      }
      setMessage(result.data?.message ?? "Thanks! Our team will contact you shortly.");
      form.reset();
    } catch {
      setError("We couldn’t reach the team just now. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={submitLead}
      className="w-full rounded-[14px] border border-slate-200/90 bg-white p-5 sm:p-7 shadow-[0_16px_40px_-18px_rgba(9,38,95,0.14)]"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Row 1 */}
        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[#09265F]">
          <span>
            Parent / Guardian Name <span className="text-[#FF8500]">*</span>
          </span>
          <input
            name="name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={100}
            placeholder="Enter name"
            className="h-[46px] w-full rounded-[10px] border border-slate-200 bg-white px-3.5 text-sm font-normal text-[#09265F] placeholder:text-slate-400 focus:border-[#0785F5] focus:outline-none focus:ring-2 focus:ring-[#0785F5]/20"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[#09265F]">
          <span>Student Name</span>
          <input
            name="studentName"
            autoComplete="off"
            maxLength={100}
            placeholder="Enter student name"
            className="h-[46px] w-full rounded-[10px] border border-slate-200 bg-white px-3.5 text-sm font-normal text-[#09265F] placeholder:text-slate-400 focus:border-[#0785F5] focus:outline-none focus:ring-2 focus:ring-[#0785F5]/20"
          />
        </label>

        {/* Row 2 */}
        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[#09265F]">
          <span>
            Mobile Number <span className="text-[#FF8500]">*</span>
          </span>
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            placeholder="10-digit mobile number"
            className="h-[46px] w-full rounded-[10px] border border-slate-200 bg-white px-3.5 text-sm font-normal text-[#09265F] placeholder:text-slate-400 focus:border-[#0785F5] focus:outline-none focus:ring-2 focus:ring-[#0785F5]/20"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[#09265F]">
          <span>Email (Optional)</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            placeholder="Enter email"
            className="h-[46px] w-full rounded-[10px] border border-slate-200 bg-white px-3.5 text-sm font-normal text-[#09265F] placeholder:text-slate-400 focus:border-[#0785F5] focus:outline-none focus:ring-2 focus:ring-[#0785F5]/20"
          />
        </label>

        {/* Row 3 */}
        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[#09265F]">
          <span>
            Student&apos;s Class <span className="text-[#FF8500]">*</span>
          </span>
          <div className="relative">
            <select
              name="studentClass"
              defaultValue=""
              required
              className="h-[46px] w-full appearance-none rounded-[10px] border border-slate-200 bg-white px-3.5 pr-9 text-sm font-medium text-[#09265F] focus:border-[#0785F5] focus:outline-none focus:ring-2 focus:ring-[#0785F5]/20"
            >
              <option value="" disabled>
                Select class
              </option>
              <option value="Class 9">Class 9</option>
              <option value="Class 10">Class 10</option>
              <option value="Class 11">Class 11</option>
              <option value="Class 12">Class 12</option>
            </select>
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#09265F"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </label>

        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[#09265F]">
          <span>
            Board <span className="text-[#FF8500]">*</span>
          </span>
          <div className="relative">
            <select
              name="board"
              defaultValue=""
              required
              className="h-[46px] w-full appearance-none rounded-[10px] border border-slate-200 bg-white px-3.5 pr-9 text-sm font-medium text-[#09265F] focus:border-[#0785F5] focus:outline-none focus:ring-2 focus:ring-[#0785F5]/20"
            >
              <option value="" disabled>
                Select board
              </option>
              <option value="CBSE">CBSE</option>
              <option value="ICSE / ISC">ICSE / ISC</option>
              <option value="State Board">State Board</option>
              <option value="IB / IGCSE">IB / IGCSE</option>
              <option value="Other">Other</option>
            </select>
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#09265F"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </label>

        {/* Row 4 */}
        <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[#09265F] sm:col-span-2">
          <span>
            Preferred Time to Contact <span className="text-[#FF8500]">*</span>
          </span>
          <div className="relative">
            <select
              name="preferredTime"
              defaultValue=""
              required
              className="h-[46px] w-full appearance-none rounded-[10px] border border-slate-200 bg-white px-3.5 pr-9 text-sm font-medium text-[#09265F] focus:border-[#0785F5] focus:outline-none focus:ring-2 focus:ring-[#0785F5]/20"
            >
              <option value="" disabled>
                Choose a time
              </option>
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Evening">Evening</option>
              <option value="Anytime">Anytime</option>
            </select>
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#09265F"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </label>
      </div>

      {/* Row 5: Consent Checkbox */}
      <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs sm:text-[13px] font-medium text-[#09265F]/85">
        <input
          name="acceptedConsent"
          type="checkbox"
          required
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#0755B5]"
        />
        <span>I agree to be contacted about a free demo class.</span>
      </label>

      {/* Honeypot */}
      <label className="demo-honeypot" aria-hidden="true">
        Leave this field empty
        <input name="companyWebsite" tabIndex={-1} autoComplete="off" />
      </label>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={pending}
        className="mt-5 inline-flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FF8500] to-[#ff6f00] px-6 text-sm sm:text-base font-bold text-white shadow-[0_12px_26px_-8px_rgba(255,133,0,0.55)] transition duration-200 hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8500] focus-visible:ring-offset-2 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span>{pending ? "Sending request…" : "Request My Free Demo Class"}</span>
        <span aria-hidden="true">&rarr;</span>
      </button>

      {message && (
        <p
          className="mt-3 rounded-lg bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-700"
          role="status"
        >
          {message}
        </p>
      )}
      {error && (
        <p
          className="mt-3 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}
    </form>
  );
}
