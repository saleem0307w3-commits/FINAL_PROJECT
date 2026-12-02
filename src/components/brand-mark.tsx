import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label="WACRM logo"
      className={cn("h-8 w-8", className)}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="wacrmBrandGradient"
          x1="6"
          y1="4"
          x2="42"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#25D366" />
          <stop offset="1" stopColor="#0B8A6A" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#wacrmBrandGradient)" />
      <path
        d="M11 15.5h26a4.5 4.5 0 0 1 4.5 4.5v9a4.5 4.5 0 0 1-4.5 4.5H23.5L16 37v-3.5h-5a4.5 4.5 0 0 1-4.5-4.5V20a4.5 4.5 0 0 1 4.5-4.5Z"
        fill="#fff"
        fillOpacity="0.16"
        stroke="#fff"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="m16.5 20.5 3.1 8 4.4-8 4.4 8 3.1-8"
        fill="none"
        stroke="#fff"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
