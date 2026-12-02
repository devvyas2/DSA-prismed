import React from "react";

const baseProps = (size = 16, className = "", style = {}) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  className,
  style: { flexShrink: 0, display: "inline-block", verticalAlign: "middle", ...style },
  "aria-hidden": "true",
});

export function IconZap({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

export function IconFlame({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  );
}

export function IconSearch({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

export function IconCamera({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

export function IconCube({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="m21 8-9-5-9 5v8l9 5 9-5z" />
      <path d="m3 8 9 5 9-5" />
      <path d="M12 13v9" />
    </svg>
  );
}

export function IconLayers({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="m12 2 9 4.5-9 4.5-9-4.5L12 2z" />
      <path d="m3 12 9 4.5 9-4.5" />
      <path d="m3 17.5 9 4.5 9-4.5" />
    </svg>
  );
}

export function IconCheck({ size = 14, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function IconX({ size = 14, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export function IconHelp({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export function IconInfo({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  );
}

export function IconVolumeOn({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

export function IconVolumeOff({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="22" y1="9" x2="16" y2="15" />
      <line x1="16" y1="9" x2="22" y2="15" />
    </svg>
  );
}

export function IconEye({ size = 14, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function IconEyeOff({ size = 14, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

export function IconRotate({ size = 14, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

export function IconSmartphone({ size = 14, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
      <path d="M12 18h.01" />
    </svg>
  );
}

export function IconTarget({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}

export function IconSparkles({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    </svg>
  );
}

export function IconUpload({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

export function IconAlert({ size = 20, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export function IconAward({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <circle cx="12" cy="8" r="6" />
      <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
    </svg>
  );
}

export function IconCpu({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <path d="M15 2v2" /><path d="M15 20v2" />
      <path d="M2 15h2" /><path d="M2 9h2" />
      <path d="M20 15h2" /><path d="M20 9h2" />
      <path d="M9 2v2" /><path d="M9 20v2" />
    </svg>
  );
}

export function IconBook({ size = 15, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
    </svg>
  );
}

export function IconPin({ size = 14, ...rest }) {
  return (
    <svg {...baseProps(size, rest.className, rest.style)}>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}
