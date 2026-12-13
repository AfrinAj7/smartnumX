import Image from "next/image";

type AccentTheme = "blue" | "orange" | "purple" | "green";

interface FeatureCardItem {
  id: string;
  title: string;
  description: string;
  iconSrc: string;
  iconAlt: string;
  accent: AccentTheme;
}

const SECTION_BG_IMAGE =
  "https://raw.githubusercontent.com/AfrinAj7/Media-Files/main/Minimal%20Books%20and%20Pens%20on%20Waves.png";

const FEATURE_CARDS: FeatureCardItem[] = [
  {
    id: "small-batches",
    title: "Small Batches",
    description: "Personal attention in focused groups.",
    iconSrc: "/icons/batches.png",
    iconAlt: "Small batches group icon",
    accent: "blue",
  },
  {
    id: "one-on-one-doubts",
    title: "1-on-1 Doubts",
    description: "Dedicated sessions before every test.",
    iconSrc: "/icons/1-1doubt.png",
    iconAlt: "1-on-1 doubt support icon",
    accent: "orange",
  },
  {
    id: "recorded-access",
    title: "Recorded Access",
    description: "Revisit lectures anytime at your pace.",
    iconSrc: "/icons/recorded.png",
    iconAlt: "Recorded lecture access icon",
    accent: "purple",
  },
  {
    id: "cbt-mock-tests",
    title: "CBT Mock Tests",
    description: "Regular board and JEE-pattern tests.",
    iconSrc: "/icons/test.png",
    iconAlt: "CBT mock tests icon",
    accent: "green",
  },
];

const SUPPORTED_BOARDS = ["CBSE", "ICSE / ISC", "State Boards", "IB / IGCSE"];

const ACCENT_WAVE: Record<AccentTheme, { waveFill: string; iconBg: string }> = {
  blue: { waveFill: "#CFE5FF", iconBg: "bg-[#EAF4FF]" },
  orange: { waveFill: "#FFE1BF", iconBg: "bg-[#FFF3E6]" },
  purple: { waveFill: "#E3D7FF", iconBg: "bg-[#F3EEFF]" },
  green: { waveFill: "#C9F0D8", iconBg: "bg-[#EAFBF0]" },
};

function WhyFeatureCard({ item }: { item: FeatureCardItem }) {
  const theme = ACCENT_WAVE[item.accent];

  return (
    <article className="group relative flex h-full flex-col items-center overflow-hidden rounded-[18px] sm:rounded-[24px] border border-[#D8E9FF] bg-white/95 p-5 sm:p-7 text-center md:items-start md:text-left shadow-[0_10px_28px_-14px_rgba(9,38,95,0.12)] backdrop-blur-xs transition duration-200 hover:-translate-y-1 hover:border-[#0785F5]/45 hover:shadow-[0_18px_36px_-14px_rgba(9,38,95,0.18)]">
      {/* Decorative curved bottom color accent */}
      <svg
        aria-hidden="true"
        viewBox="0 0 240 52"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-8 w-full sm:h-10"
      >
        <path
          d="M0 52C55 34 115 16 240 34V52H0Z"
          fill={theme.waveFill}
          fillOpacity="0.6"
        />
      </svg>

      {/* Top Icon */}
      <div
        className={`relative z-10 mb-4 flex h-16 w-16 sm:h-[72px] sm:w-[72px] shrink-0 items-center justify-center rounded-2xl ${theme.iconBg} p-2`}
      >
        <Image
          src={item.iconSrc}
          alt={item.iconAlt}
          width={64}
          height={64}
          className="h-12 w-12 sm:h-14 sm:w-14 object-contain"
        />
      </div>

      {/* Card Title & Description */}
      <h3
        className="relative z-10 font-bold text-[#09265F]"
        style={{
          fontSize: "clamp(1.125rem, 1.55vw, 1.55rem)",
          lineHeight: 1.25,
        }}
      >
        {item.title}
      </h3>
      <p
        className="relative z-10 mt-2 font-normal text-[#52657C]"
        style={{
          fontSize: "clamp(0.875rem, 1.05vw, 1.08rem)",
          lineHeight: 1.5,
        }}
      >
        {item.description}
      </p>
    </article>
  );
}

export function WhySmartNumSection() {
  return (
    <section
      id="why-smartnum"
      aria-labelledby="why-title"
      className="relative isolate overflow-hidden bg-[#EAF4FF] py-14 sm:py-20 lg:py-24"
    >
      {/* Supplied Background Image */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <Image
          src={SECTION_BG_IMAGE}
          alt="Minimal books and pens on soft blue waves"
          fill
          sizes="100vw"
          className="object-cover object-center sm:object-right"
          unoptimized
        />
        {/* Subtle white/light-blue readability overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-white/90 via-[#EAF4FF]/82 to-white/90 md:bg-gradient-to-r md:from-white/90 md:via-[#EAF4FF]/72 md:to-[#EAF4FF]/45"
        />
      </div>

      <div className="relative z-10 mx-auto max-w-[1500px] px-4 sm:px-8 lg:px-12">
        {/* Heading & Subtitle */}
        <div className="max-w-2xl text-center md:text-left">
          <h2
            id="why-title"
            className="font-extrabold tracking-tight text-[#09265F]"
            style={{
              fontSize: "clamp(2.125rem, 4.1vw, 4rem)",
              lineHeight: 1.08,
            }}
          >
            Why SmartNum<span className="text-[#FF8500]">X?</span>
          </h2>
          <p
            className="mt-3 sm:mt-4 font-semibold text-[#52657C]"
            style={{ fontSize: "clamp(0.95rem, 1.25vw, 1.25rem)" }}
          >
            Clear concepts, small batches, and steady test practice.
          </p>
        </div>

        {/* Four Feature Cards */}
        <div className="mt-8 sm:mt-12 lg:mt-14 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:gap-6 xl:grid-cols-4 xl:gap-7">
          {FEATURE_CARDS.map((card) => (
            <WhyFeatureCard key={card.id} item={card} />
          ))}
        </div>

        {/* Compact Board Coverage Strip */}
        <div
          id="curricula"
          className="mt-10 sm:mt-12 flex flex-col items-center justify-center gap-3 text-center"
        >
          <span className="text-sm sm:text-base font-bold text-[#09265F]">
            Boards Covered:
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            {SUPPORTED_BOARDS.map((board) => (
              <span
                key={board}
                className="inline-flex items-center rounded-full border border-[#CFE3FF] bg-white/95 px-4 py-1.5 text-[13px] sm:text-[15px] font-semibold text-[#09265F] shadow-xs"
              >
                {board}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
