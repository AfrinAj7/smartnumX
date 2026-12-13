import React from "react";

interface DbLoaderProps {
  label?: string;
  size?: "sm" | "md";
  inline?: boolean;
}

export function DbLoader({
  label = "Loading...",
  size = "md",
  inline = false,
}: DbLoaderProps) {
  const spinnerSize = size === "sm" ? "h-4 w-4 border-2" : "h-6 w-6 border-[2.5px]";
  const textSize = size === "sm" ? "text-xs" : "text-sm";

  if (inline) {
    return (
      <span
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-2 font-medium text-slate-600 ${textSize}`}
      >
        <span
          aria-hidden="true"
          className={`inline-block rounded-full border-slate-200 border-t-[#0b192c] border-r-[#f97316] animate-spin ${spinnerSize}`}
        />
        {label && <span>{label}</span>}
      </span>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[140px] w-full items-center justify-center p-6"
    >
      <div className="inline-flex items-center gap-2.5 rounded-full border border-slate-200 bg-white px-4 py-2 shadow-sm">
        <span
          aria-hidden="true"
          className={`inline-block rounded-full border-slate-200 border-t-[#0b192c] border-r-[#f97316] animate-spin ${spinnerSize}`}
        />
        <span className={`font-medium text-slate-700 ${textSize}`}>{label}</span>
      </div>
    </div>
  );
}
