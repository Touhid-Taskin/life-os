"use client";

import { useId } from "react";
import { motion } from "framer-motion";

interface LifeOSMarkProps {
  size?: "sm" | "md" | "lg";
  animated?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<LifeOSMarkProps["size"]>, string> = {
  sm: "h-8 w-8",
  md: "h-9 w-9",
  lg: "h-11 w-11",
};

const ORBIT_NODES = [
  { cx: 20, cy: 7.5, color: "#818CF8" },
  { cx: 30.83, cy: 13.75, color: "#38BDF8" },
  { cx: 30.83, cy: 26.25, color: "#34D399" },
  { cx: 20, cy: 32.5, color: "#FBBF24" },
  { cx: 9.17, cy: 26.25, color: "#A78BFA" },
  { cx: 9.17, cy: 13.75, color: "#F472B6" },
];

export function LifeOSMark({
  size = "md",
  animated = true,
  className = "",
}: LifeOSMarkProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `lifeos-bg-${uid}`;
  const ringId = `lifeos-ring-${uid}`;
  const orbitId = `lifeos-orbit-${uid}`;
  const starId = `lifeos-star-${uid}`;

  return (
    <motion.span
      whileHover={animated ? { scale: 1.06 } : undefined}
      transition={{ type: "spring", stiffness: 380, damping: 24 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-[11px] shadow-[0_6px_20px_-6px_rgba(99,102,241,0.55)] ${SIZE_CLASSES[size]} ${className}`}
    >
      <svg
        viewBox="0 0 40 40"
        fill="none"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#111827" />
            <stop offset="52%" stopColor="#1E1B4B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>

          <linearGradient id={ringId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.5" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0.5" />
          </linearGradient>

          <linearGradient id={orbitId} x1="7" y1="7" x2="33" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#34D399" />
          </linearGradient>

          <linearGradient id={starId} x1="12" y1="12" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#E0F2FE" />
          </linearGradient>
        </defs>

        {/* Sculpted Squircle Backdrop */}
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="11"
          fill={`url(#${bgId})`}
          stroke={`url(#${ringId})`}
          strokeWidth="1.2"
        />

        {/* Orbital Track + Six Domain Nodes */}
        <motion.g
          style={{ transformOrigin: "20px 20px" }}
          animate={animated ? { rotate: 360 } : undefined}
          transition={
            animated
              ? { duration: 28, repeat: Infinity, ease: "linear" }
              : undefined
          }
        >
          <circle
            cx="20"
            cy="20"
            r="12.5"
            stroke={`url(#${orbitId})`}
            strokeWidth="1.35"
            strokeDasharray="9.5 3.6"
            strokeLinecap="round"
            opacity="0.9"
          />

          {ORBIT_NODES.map((node, idx) => (
            <circle
              key={idx}
              cx={node.cx}
              cy={node.cy}
              r="1.95"
              fill={node.color}
              stroke="#0F172A"
              strokeWidth="0.7"
            />
          ))}
        </motion.g>

        {/* Central Sculpted 4-Point AI Spark */}
        <path
          d="M20 11.2 C20.75 16.4 23.6 19.25 28.8 20 C23.6 20.75 20.75 23.6 20 28.8 C19.25 23.6 16.4 20.75 11.2 20 C16.4 19.25 19.25 16.4 20 11.2 Z"
          fill={`url(#${starId})`}
        />
        <path
          d="M20 16.6 L21.7 20 L20 23.4 L18.3 20 Z"
          fill="#6366F1"
          opacity="0.28"
        />
      </svg>
    </motion.span>
  );
}
