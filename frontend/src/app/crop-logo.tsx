"use client";
import { ReactNode } from "react";

type CropVisual = {
  bg: string;
  border: string;
  svg: ReactNode;
};

function wrap(bg: string, border: string, svg: ReactNode): CropVisual {
  return { bg, border, svg };
}

const CROP_VISUALS: Array<[RegExp, CropVisual]> = [
  [
    /tomato/,
    wrap(
      "linear-gradient(135deg, #fff1f2, #ffe4e6)",
      "#fecdd3",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M18 8c-6.5 0-11 4.2-11 10.5C7 25 11.8 29.5 18 29.5S29 25 29 18.5C29 12.2 24.5 8 18 8Z" fill="#ef4444" />
        <ellipse cx="14" cy="14.5" rx="2.5" ry="4" transform="rotate(-22 14 14.5)" fill="#fca5a5" opacity="0.65" />
        <path d="M18 9.5c-1.5-2.5-4.5-3-6.5-2 2.2 1.2 3.4 2.3 4.2 3.8M18 9.5c1.5-2.5 4.5-3 6.5-2-2.2 1.2-3.4 2.3-4.2 3.8M18 9.5V5.5" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>,
    ),
  ],
  [
    /onion/,
    wrap(
      "linear-gradient(135deg, #fdf2f8, #fce7f3)",
      "#fbcfe8",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M18 6c-.5 2.5-1.5 4-4 5.5C10.5 13.6 8.5 17 8.5 21c0 5.2 4.2 9 9.5 9s9.5-3.8 9.5-9c0-4-2-7.4-5.5-9.5C19.5 10 18.5 8.5 18 6Z" fill="#be185d" />
        <path d="M18 9c-2.8 3.2-4.5 7-4.5 12 0 4.2 1.8 7.5 4.5 9M18 9c2.8 3.2 4.5 7 4.5 12 0 4.2-1.8 7.5-4.5 9" stroke="#f9a8d4" strokeWidth="1.3" opacity="0.7" />
        <path d="M18 6V3.5M16 5.5l2-2 2 2" stroke="#16a34a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>,
    ),
  ],
  [
    /potato/,
    wrap(
      "linear-gradient(135deg, #fefce8, #fef3c7)",
      "#fde68a",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M11.5 11.5C15 8 22.5 8 26.5 12c3.8 3.8 3.5 11-1 14.5-4.2 3.3-11.5 3.5-15.8-.5-4.2-3.9-2.2-10.7 1.8-14.5Z" fill="#d97706" />
        <path d="M12 12.5c3-2.5 8.5-2.5 11.8.2" stroke="#fde68a" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
        <circle cx="15" cy="17" r="1.1" fill="#78350f" />
        <circle cx="22" cy="15.5" r="1" fill="#78350f" />
        <circle cx="19.5" cy="22" r="1.2" fill="#78350f" />
      </svg>,
    ),
  ],
  [
    /chilli|chillies|pepper/,
    wrap(
      "linear-gradient(135deg, #fef2f2, #fee2e2)",
      "#fecaca",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M23.5 9.5c2.2 1.2 3 3.8 2 6.8-1.4 4.4-5.4 9.6-12.5 12.7-2.2.9-4-.4-3-2.3 2.7-5 5.4-8.8 7.5-13.5 1.1-2.4 3.8-4.9 6-3.7Z" fill="#dc2626" />
        <path d="M19 13.5c-1.5 3.6-3.7 7.1-6.2 11.1" stroke="#fca5a5" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
        <path d="M23.5 9.5c.8-2 2.4-3.2 4.5-3.5" stroke="#15803d" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M21 9.2c1.5-.5 3.2.2 4.2 1.3" stroke="#15803d" strokeWidth="2" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /paddy|dhan|rice/,
    wrap(
      "linear-gradient(135deg, #fefce8, #fef08a)",
      "#fde047",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M18 30V10" stroke="#ca8a04" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="13.5" cy="12" rx="2.3" ry="3.8" transform="rotate(-32 13.5 12)" fill="#eab308" />
        <ellipse cx="22.5" cy="12" rx="2.3" ry="3.8" transform="rotate(32 22.5 12)" fill="#eab308" />
        <ellipse cx="13" cy="17.5" rx="2.4" ry="4" transform="rotate(-36 13 17.5)" fill="#facc15" />
        <ellipse cx="23" cy="17.5" rx="2.4" ry="4" transform="rotate(36 23 17.5)" fill="#facc15" />
        <ellipse cx="13.5" cy="23" rx="2.3" ry="3.8" transform="rotate(-32 13.5 23)" fill="#eab308" />
        <ellipse cx="22.5" cy="23" rx="2.3" ry="3.8" transform="rotate(32 22.5 23)" fill="#eab308" />
        <ellipse cx="18" cy="8.2" rx="2.1" ry="3.6" fill="#facc15" />
      </svg>,
    ),
  ],
  [
    /maize|corn/,
    wrap(
      "linear-gradient(135deg, #fefce8, #fef08a)",
      "#fde047",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M18 6.5c3.2 0 5.5 3.6 5.5 9.5 0 5.2-2.2 10-5.5 10s-5.5-4.8-5.5-10c0-5.9 2.3-9.5 5.5-9.5Z" fill="#facc15" />
        <path d="M14.5 11.5h7M13.5 15.5h9M13.8 19.5h8.4M16 8.5v13M20 8.5v13" stroke="#ca8a04" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M12.5 16c-3 2.5-4.2 7.5-1 12.5 2.4.8 4.8.5 6.5-1M23.5 16c3 2.5 4.2 7.5 1 12.5-2.4.8-4.8.5-6.5-1" fill="#16a34a" />
      </svg>,
    ),
  ],
  [
    /cotton/,
    wrap(
      "linear-gradient(135deg, #f8fafc, #e2e8f0)",
      "#cbd5e1",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <circle cx="18" cy="12" r="5" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.4" />
        <circle cx="12.5" cy="16.5" r="4.8" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.4" />
        <circle cx="23.5" cy="16.5" r="4.8" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.4" />
        <circle cx="18" cy="17.5" r="4.6" fill="#f8fafc" />
        <path d="M11 21c2 3.5 4.5 5 7 5s5-1.5 7-5c-2.5 1-5 1.5-7 1.5S13.5 22 11 21Z" fill="#78350f" />
        <path d="M18 26v4.5" stroke="#15803d" strokeWidth="2" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /groundnut|peanut/,
    wrap(
      "linear-gradient(135deg, #fffbeb, #fde68a)",
      "#fcd34d",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M11 12.5c2.2-3 6-3 8-.5 1.2 1.5 2.5 1.5 3.7 0 2-2.5 5.8-2 7.5 1.2 1.7 3.2.5 7.5-2.8 9.2-2.2 1.1-4 .3-5.2-.7-1.2-1-2.5-1-3.8.2-2.2 2-6 2-8.2-.7-2.2-2.7-1.4-6.7.8-8.7Z" transform="rotate(-24 18 18)" fill="#d97706" />
        <path d="M11.5 16.5l13-5.5M14 20.5l11-4.5" stroke="#92400e" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
      </svg>,
    ),
  ],
  [
    /black gram|urd|green gram|moong|bengal gram|gram|chana|red gram|tur|arhar|pulses/,
    wrap(
      "linear-gradient(135deg, #f0fdf4, #dcfce7)",
      "#86efac",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M9 24.5C9.5 15 16.5 9 27 8.5c-.5 10.5-6.5 17.5-16 18-1.2 0-2.1-.8-2-2Z" fill="#16a34a" />
        <circle cx="14.5" cy="21" r="2.3" fill="#bbf7d0" />
        <circle cx="19" cy="17" r="2.3" fill="#bbf7d0" />
        <circle cx="23" cy="13" r="2" fill="#bbf7d0" />
      </svg>,
    ),
  ],
  [
    /banana/,
    wrap(
      "linear-gradient(135deg, #fefce8, #fef08a)",
      "#fde047",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M25 8.5c1 5.5-2.5 13-11 16.5-3 1.2-5.5.8-6.5-.5 4.2-.8 9.2-4.2 12.2-9.5 1.7-3 2.5-5.5 3.3-7.5l2 1Z" fill="#eab308" />
        <path d="M27.5 11.5c1 5.8-2.8 13.5-11.5 16.8-2.8 1.1-5.2.6-6-.6 4.4-.9 9.5-4.4 12.5-9.8 1.6-2.9 2.4-5.2 3-7.2l2 .8Z" fill="#facc15" />
        <path d="M24 7.5l2.5 1.5" stroke="#854d0e" strokeWidth="2.2" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /mango/,
    wrap(
      "linear-gradient(135deg, #fffbeb, #fed7aa)",
      "#fdba74",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M20.5 8.5c5.5 0 8.5 4.2 8 9.8-.5 5.4-4.8 10.5-10.8 11.2-4.8.5-8.5-2-8.2-5.8.3-3.4 2.5-5.2 4.5-8.2 1.8-2.7 2.8-7 6.5-7Z" fill="#f59e0b" />
        <path d="M21 11c2.8.5 4.8 2.8 4.8 6" stroke="#fde68a" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        <path d="M19.5 8.5c0-2 .8-3.5 2-4.5" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M19.8 7.2c-2.8-1.5-5.5-.5-6.5 1.5 2.5.8 4.8.2 6.5-1.5Z" fill="#16a34a" />
      </svg>,
    ),
  ],
  [
    /brinjal|eggplant/,
    wrap(
      "linear-gradient(135deg, #faf5ff, #f3e8ff)",
      "#d8b4fe",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M18.5 11.5c4 0 7.5 4.8 7.5 10.5 0 4.5-3.2 7.5-7.5 7.5S11 26.5 11 22c0-5.7 3.5-10.5 7.5-10.5Z" fill="#7e22ce" />
        <ellipse cx="15.2" cy="19.5" rx="1.6" ry="4" transform="rotate(-10 15.2 19.5)" fill="#d8b4fe" opacity="0.55" />
        <path d="M13 13.5c1.8-2 3.8-2.8 5.5-2.8s3.7.8 5.5 2.8l-2.5 1.2-3-1.2-3 1.2-2.5-1.2Z" fill="#16a34a" />
        <path d="M18.5 10.7V6.5" stroke="#15803d" strokeWidth="2.2" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /bhindi|ladies finger|okra/,
    wrap(
      "linear-gradient(135deg, #f0fdf4, #dcfce7)",
      "#86efac",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M22.5 8.5c2.2.8 3 3.2 2 6.5-1.6 5.2-5 10.8-10.5 14.5-1.2.8-2.5.1-2-1.4 1.6-4.8 3.6-10 5.5-14.8 1-2.5 3-5.6 5-4.8Z" fill="#16a34a" />
        <path d="M19.5 12c-1.5 4.2-3.4 9.2-5.2 14" stroke="#86efac" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M22.5 8.5l1.8-3" stroke="#15803d" strokeWidth="2" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /cabbage/,
    wrap(
      "linear-gradient(135deg, #f0fdf4, #dcfce7)",
      "#86efac",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <circle cx="18" cy="18.5" r="10.5" fill="#22c55e" />
        <path d="M11 15c2.5-3 7.5-4 11.5-2M12 22.5c3 2.5 8.5 2.5 12.5-.5M16 10.5c-2.5 4-2.5 10 .5 15" stroke="#dcfce7" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M11 26c2 2 4.5 3 7 3s5-1 7-3" stroke="#15803d" strokeWidth="2" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /cauliflower/,
    wrap(
      "linear-gradient(135deg, #f8fafc, #ecfdf5)",
      "#a7f3d0",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <circle cx="18" cy="13.5" r="5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.3" />
        <circle cx="12.5" cy="17" r="4.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.3" />
        <circle cx="23.5" cy="17" r="4.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.3" />
        <circle cx="18" cy="18" r="4.8" fill="#ffffff" />
        <path d="M9.5 20.5c1.8 5.2 5 8 8.5 8s6.7-2.8 8.5-8c-2.5 1.5-5.5 2.2-8.5 2.2s-6-.7-8.5-2.2Z" fill="#16a34a" />
      </svg>,
    ),
  ],
  [
    /carrot/,
    wrap(
      "linear-gradient(135deg, #fff7ed, #ffedd5)",
      "#fdba74",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M22.5 10.5c2.2 1.8 2.2 5.2 0 7.5L13 28.5c-1.2 1.2-3 .5-2.8-1.2l2.8-12.8c.7-3.2 4.5-6 9.5-4Z" fill="#ea580c" />
        <path d="M16.5 16.5l3 2.5M14.5 21l2.5 2" stroke="#fed7aa" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M22.5 10.5L26 6M22.5 10.5l5.5-.5M22.5 10.5l-.5-5.5" stroke="#16a34a" strokeWidth="1.8" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /coconut/,
    wrap(
      "linear-gradient(135deg, #fefce8, #ecfdf5)",
      "#a7f3d0",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <circle cx="18" cy="19" r="9.5" fill="#78350f" />
        <circle cx="15" cy="15.5" r="1.2" fill="#451a03" />
        <circle cx="19" cy="14.5" r="1.2" fill="#451a03" />
        <circle cx="17.5" cy="18" r="1.2" fill="#451a03" />
        <path d="M12 11.5c2-2.5 4.2-3.5 6-3.5s4 1 6 3.5" stroke="#15803d" strokeWidth="2.2" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /turmeric/,
    wrap(
      "linear-gradient(135deg, #fffbeb, #fef08a)",
      "#fcd34d",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M10 21c0-3 3-5 6.5-5 1.5 0 2.5-3.5 5-4.5 2.5-1 5 .5 5.5 3 .4 2-1 4-2.5 5 1 2-.5 4.5-3 5-2 .4-3.5-.5-4.5-1.5-1.5 1.5-4 2-5.5 1-1-.7-1.5-1.8-1.5-3Z" fill="#d97706" />
        <path d="M14 19.5h4M20.5 16.5l2.5-1" stroke="#fef08a" strokeWidth="1.4" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /sugarcane/,
    wrap(
      "linear-gradient(135deg, #f0fdf4, #dcfce7)",
      "#86efac",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M13 29L23 7" stroke="#15803d" strokeWidth="5" strokeLinecap="round" />
        <path d="M14.5 23l3.5 1.5M17.5 16.5l3.5 1.5M20 11l3 1.2" stroke="#bbf7d0" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M23 9c2.5-2 5.5-2 7-1M22 11c3 0 5.5 1.2 6.5 2.8" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /sesam|jowar|bajra|ragi|millet|sorghum/,
    wrap(
      "linear-gradient(135deg, #fffbeb, #fef3c7)",
      "#fde68a",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M18 29V15" stroke="#92400e" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="18" cy="13" rx="4.2" ry="7" fill="#b45309" />
        <circle cx="16.5" cy="10.5" r="1" fill="#fde68a" />
        <circle cx="19.5" cy="12.5" r="1" fill="#fde68a" />
        <circle cx="17" cy="15.5" r="1" fill="#fde68a" />
      </svg>,
    ),
  ],
  [
    /garlic|ginger/,
    wrap(
      "linear-gradient(135deg, #fffbeb, #fef3c7)",
      "#fde68a",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <path d="M18 7c-.8 2.5-2 4-4.5 5.5-3.2 2-5 5-5 8.5 0 4.2 4 7 9.5 7s9.5-2.8 9.5-7c0-3.5-1.8-6.5-5-8.5C20 11 18.8 9.5 18 7Z" fill="#f5f5f4" stroke="#d6d3d1" strokeWidth="1.5" />
        <path d="M18 8.5V28M14 13.5c-1.5 3.5-1.5 9 .5 13.5M22 13.5c1.5 3.5 1.5 9-.5 13.5" stroke="#d6d3d1" strokeWidth="1.2" />
      </svg>,
    ),
  ],
  [
    /lemon|lime|orange|citrus/,
    wrap(
      "linear-gradient(135deg, #fefce8, #fef08a)",
      "#fde047",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <circle cx="18" cy="19" r="9.5" fill="#facc15" />
        <circle cx="18" cy="19" r="7" fill="#fef08a" />
        <path d="M18 12v14M11 19h14M13 14l10 10M23 14L13 24" stroke="#eab308" strokeWidth="1.2" />
        <path d="M18 9.5c1.5-2 3.5-2.8 5-2.5" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" />
      </svg>,
    ),
  ],
  [
    /cucumber|gourd|pumpkin|watermelon/,
    wrap(
      "linear-gradient(135deg, #f0fdf4, #dcfce7)",
      "#86efac",
      <svg viewBox="0 0 36 36" width="26" height="26" fill="none">
        <ellipse cx="18" cy="19" rx="10" ry="8.5" fill="#16a34a" />
        <path d="M13 12c-2 4-2 10 0 14M18 10.5v17M23 12c2 4 2 10 0 14" stroke="#86efac" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
        <path d="M18 10.5V7" stroke="#15803d" strokeWidth="2" strokeLinecap="round" />
      </svg>,
    ),
  ],
];

const FALLBACK_VISUAL = wrap(
  "linear-gradient(135deg, #ecfeff, #d1fae5)",
  "#a7f3d0",
  <svg viewBox="0 0 36 36" width="24" height="24" fill="none">
    <path d="M18 28V14" stroke="#15803d" strokeWidth="2" strokeLinecap="round" />
    <path d="M18 16c-5 0-8.5-3.5-8.5-8.5 5 0 8.5 3.5 8.5 8.5ZM18 19c5 0 8.5-3.5 8.5-8.5-5 0-8.5 3.5-8.5 8.5Z" fill="#16a34a" />
  </svg>,
);

const CROP_PHOTOS: Array<[RegExp, string]> = [
  [/tomato|టమాట/, "/crops/tomato.webp"],
  [/onion|ఉల్లి/, "/crops/onion.webp"],
  [/potato|బంగాళ/, "/crops/potato.webp"],
  [/chilli|chillies|chili|pepper|మిరప|మిర్చి/, "/crops/chilli.webp"],
  [/paddy|dhan|rice|వరి|బియ్యం/, "/crops/rice.webp"],
  [/maize|corn|మొక్కజొన్న/, "/crops/maize.webp"],
  [/cotton|పత్తి/, "/crops/cotton.webp"],
  [/groundnut|ground nut|peanut|వేరుశనగ/, "/crops/groundnut.webp"],
  [/brinjal|eggplant|వంకాయ/, "/crops/brinjal.webp"],
  [/cabbage|క్యాబేజీ/, "/crops/cabbage.webp"],
  [/cauliflower|కాలీఫ్లవర్/, "/crops/cauliflower.webp"],
  [/banana|అరటి/, "/crops/banana.webp"],
  [/mango|మామిడి/, "/crops/mango.webp"],
  [/coconut|కొబ్బరి/, "/crops/coconut.webp"],
  [/turmeric|పసుపు/, "/crops/turmeric.webp"],
  [/bhindi|ladies finger|okra|బెండకాయ/, "/crops/bhindi.webp"],
  [/black gram|urd|మినుములు/, "/crops/pulses.webp"],
  [/green gram|moong|పెసలు/, "/crops/greengram.webp"],
  [/bengal gram|gram|chana|శనగలు/, "/crops/bengalgram.webp"],
  [/red gram|arhar|tur|కందులు|kidney beans|rajma/, "/crops/redgram.webp"],
  [/bajra|pearl millet|cumbu|సజ్జ/, "/crops/millets.webp"],
  [/jowar|sorghum|జొన్న/, "/crops/jowar.webp"],
  [/ragi|finger millet|foxtail|millet|రాగి/, "/crops/ragi.webp"],
  [/lemon|lime|mousambi|citrus|నిమ్మ/, "/crops/lemon.webp"],
  [/papaya|బొప్పాయి/, "/crops/papaya.webp"],
  [/sunflower|పొద్దుతిరుగుడు/, "/crops/sunflower.webp"],
  [/ridgeguard|ridge gourd|gourd|cucumber|బీర/, "/crops/gourd.webp"],
  [/tamarind|చింతపండు/, "/crops/tamarind.webp"],
  [/cashew|జీడిపప్పు/, "/crops/cashew.webp"],
  [/sesam|gingelly|til|నువ్వులు/, "/crops/sesame.webp"],
  [/cluster beans|beans|చిక్కుడు/, "/crops/beans.webp"],
  [/yam|కంద/, "/crops/yam.webp"],
  [/gur|jaggery|బెల్లం/, "/crops/jaggery.webp"],
  [/castor|ఆముదాలు/, "/crops/castor.webp"],
  [/ajwan|ajwain|వాము/, "/crops/ajwan.webp"],
  [/ghee|నెయ్యి/, "/crops/ghee.webp"],
  [/fish|చేప/, "/crops/fish.webp"],
  [/prawn|రొయ్య/, "/crops/prawn.webp"],
  [/sugarcane|చెరకు/, "/crops/sugarcane.webp"],
  [/carrot|క్యారెట్/, "/crops/carrot.webp"],
];

export function CropLogo({
  name,
  size = 44,
}: {
  name: string;
  size?: number;
}) {
  const low = name.toLowerCase();
  const photo = CROP_PHOTOS.find(([re]) => re.test(low))?.[1];
  if (photo) {
    return (
      <span
        className="crop-logo crop-logo-photo"
        aria-hidden="true"
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo}
          alt=""
          width={size}
          height={size}
          className="crop-photo"
          loading="lazy"
        />
      </span>
    );
  }
  const visual =
    CROP_VISUALS.find(([re]) => re.test(low))?.[1] || FALLBACK_VISUAL;
  return (
    <span
      className="crop-logo"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        background: visual.bg,
        borderColor: visual.border,
      }}
    >
      {visual.svg}
    </span>
  );
}
