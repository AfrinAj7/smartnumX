import Link from "next/link";
import Image from "next/image";

export type CardAccentTheme = "blue" | "orange" | "purple" | "green";

export interface ProgrammeCardItem {
  id: string;
  title: string;
  subtitle?: string;
  imageSrc: string;
  imageAlt: string;
  href: string;
  accent: CardAccentTheme;
}

const ACCENT_STYLES: Record<
  CardAccentTheme,
  { blobBg: string; waveFill: string }
> = {
  blue: {
    blobBg: "bg-[#EBF4FF]",
    waveFill: "#CFE5FF",
  },
  orange: {
    blobBg: "bg-[#FFF3E6]",
    waveFill: "#FFE1BF",
  },
  purple: {
    blobBg: "bg-[#F3EEFF]",
    waveFill: "#E3D7FF",
  },
  green: {
    blobBg: "bg-[#EAFBF0]",
    waveFill: "#C9F0D8",
  },
};

export function ProgrammeCard({ item }: { item: ProgrammeCardItem }) {
  const theme = ACCENT_STYLES[item.accent];

  return (
    <article className="group relative flex h-full flex-col items-center justify-between overflow-hidden rounded-[26px] border border-[#DCEAFF] bg-white px-5 pt-7 pb-6 text-center shadow-[0_10px_28px_-14px_rgba(9,38,95,0.12)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_18px_36px_-14px_rgba(9,38,95,0.18)]">
      {/* Soft bottom-right curved decorative wave */}
      <svg
        aria-hidden="true"
        viewBox="0 0 240 70"
        preserveAspectRatio="none"
        className="pointer-events-none absolute right-0 bottom-0 h-14 w-4/5"
      >
        <path
          d="M40 70C95 66 135 28 240 16V70H40Z"
          fill={theme.waveFill}
          fillOpacity="0.65"
        />
      </svg>

      {/* Top Illustration with soft organic blob backdrop */}
      <div className="relative z-10 flex flex-col items-center">
        <div
          className={`relative mb-5 flex h-28 w-28 items-center justify-center rounded-[36%_64%_58%_42%/44%_38%_62%_56%] ${theme.blobBg} p-2 sm:h-32 sm:w-32`}
        >
          <Image
            src={item.imageSrc}
            alt={item.imageAlt}
            width={112}
            height={112}
            className="h-20 w-20 object-contain transition duration-200 group-hover:scale-105 sm:h-24 sm:w-24"
          />
        </div>

        {/* Title & Optional Subtitle */}
        <h3 className="text-lg font-bold leading-snug text-[#09265F] sm:text-[1.2rem]">
          {item.title}
        </h3>
        {item.subtitle && (
          <p className="mt-1 text-xs font-semibold text-[#58677D] sm:text-sm">
            {item.subtitle}
          </p>
        )}
      </div>

      {/* Outlined Explore Button */}
      <div className="relative z-10 mt-5 w-full flex justify-center">
        <Link
          href={item.href}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#0785F5]/45 bg-white px-5 py-1.5 text-sm font-semibold text-[#0755B5] transition duration-200 hover:border-[#0755B5] hover:bg-[#0755B5] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0785F5] focus-visible:ring-offset-2"
        >
          <span>Explore</span>
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </div>
    </article>
  );
}
