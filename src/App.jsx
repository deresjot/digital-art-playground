import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./App.css";
import { fetchSourceStatus } from "./api/slides";
import { useSlides } from "./hooks/useSlides";

const EFFECT_OPTIONS = [
  { value: "fade", label: "Fade" },
  { value: "drift", label: "Drift" },
  { value: "zoom-drift", label: "Zoom Drift" },
  { value: "float", label: "Float" },
  { value: "sway", label: "Sway" },
  { value: "warp", label: "Warp" },
  { value: "sliced", label: "Sliced" },
  { value: "fragments", label: "Fragments" },
  { value: "pulse", label: "Pulse" },
  { value: "glitch", label: "Glitch" },
  { value: "duotone", label: "Duotone" },
  { value: "noir", label: "Noir" },
  { value: "scan", label: "Scan" },
  { value: "chroma", label: "Chroma" },
];

const MOSAIC_EFFECT_OPTIONS = [
  { value: "wall", label: "Wall" },
  { value: "stagger", label: "Stagger" },
  { value: "blocks", label: "Blocks" },
  { value: "depth", label: "Depth" },
  { value: "collage", label: "Collage" },
];

const DEFAULT_COLOR_TONE = "#ff9d66";
const DEFAULT_HUE_SHIFT = 0;
const DEFAULT_SOURCE_BLOG = "deresjot.tumblr.com";
const DEFAULT_SOURCE_LIMIT = 200;
const HARD_SOURCE_LIMIT = 1000;
const SLICE_COUNT = 7;
const FRAGMENT_ROWS = 4;
const FRAGMENT_COLUMNS = 5;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function normalizeSourceLimit(value, fallback, max = HARD_SOURCE_LIMIT) {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return clamp(parsed, 1, max);
}

function normalizeHue(value) {
  return ((value % 360) + 360) % 360;
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(normalized)) {
    return null;
  }

  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

function rgbToHsl(r, g, b) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;

  if (max === min) {
    return {
      h: 0,
      s: 0,
      l: lightness * 100,
    };
  }

  const delta = max - min;
  const saturation =
    lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);

  let hue = 0;

  switch (max) {
    case red:
      hue = (green - blue) / delta + (green < blue ? 6 : 0);
      break;
    case green:
      hue = (blue - red) / delta + 2;
      break;
    default:
      hue = (red - green) / delta + 4;
      break;
  }

  return {
    h: hue * 60,
    s: saturation * 100,
    l: lightness * 100,
  };
}

function hslToCss(h, s, l, alpha) {
  const hue = Math.round(normalizeHue(h));
  const saturation = Math.round(clamp(s, 0, 100));
  const lightness = Math.round(clamp(l, 0, 100));

  if (typeof alpha === "number") {
    return `hsl(${hue} ${saturation}% ${lightness}% / ${alpha})`;
  }

  return `hsl(${hue} ${saturation}% ${lightness}%)`;
}

function buildThemeTokens(baseHex, hueShift) {
  const fallback = { r: 255, g: 157, b: 102 };
  const rgb = hexToRgb(baseHex) || fallback;
  const baseHsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const hue = normalizeHue(baseHsl.h + hueShift);
  const saturation = clamp(baseHsl.s, 18, 96);
  const lightness = clamp(baseHsl.l, 18, 72);

  return {
    hue,
    accent: hslToCss(hue, clamp(saturation + 10, 34, 96), clamp(lightness, 28, 58)),
    accentSoft: hslToCss(
      hue,
      clamp(saturation, 28, 92),
      clamp(lightness + 24, 58, 82)
    ),
    secondary: hslToCss(
      hue + 38,
      clamp(saturation + 4, 24, 88),
      clamp(lightness + 16, 56, 78)
    ),
    tertiary: hslToCss(
      hue - 42,
      clamp(saturation + 8, 24, 90),
      clamp(lightness + 6, 46, 68)
    ),
    paper: hslToCss(hue, clamp(saturation * 0.18, 8, 24), 91),
    paperStrong: hslToCss(hue, clamp(saturation * 0.2, 8, 26), 96),
    paperMuted: hslToCss(hue, clamp(saturation * 0.22, 10, 28), 88, 0.72),
    paperLow: hslToCss(hue, clamp(saturation * 0.2, 8, 26), 84, 0.58),
    ink: hslToCss(hue, clamp(saturation * 0.22, 8, 22), 9),
    inkSoft: hslToCss(hue + 4, clamp(saturation * 0.24, 8, 24), 15),
    bg: hslToCss(hue, clamp(saturation * 0.3, 10, 24), 7),
    bgSoft: hslToCss(hue + 8, clamp(saturation * 0.28, 10, 24), 11),
    bgElevated: hslToCss(hue - 6, clamp(saturation * 0.26, 8, 24), 18),
    line: hslToCss(hue, clamp(saturation * 0.35, 12, 32), 88, 0.18),
    lineStrong: hslToCss(hue, clamp(saturation * 0.42, 14, 40), 90, 0.34),
    surface: hslToCss(hue, clamp(saturation * 0.2, 8, 24), 96, 0.025),
    surfaceStrong: hslToCss(hue, clamp(saturation * 0.24, 10, 28), 97, 0.055),
    headerBg: hslToCss(hue, clamp(saturation * 0.28, 10, 24), 8, 0.92),
    badgeBg: hslToCss(hue, clamp(saturation * 0.3, 10, 26), 8, 0.74),
    badgeLine: hslToCss(hue, clamp(saturation * 0.32, 12, 30), 92, 0.16),
    glowOne: hslToCss(
      hue,
      clamp(saturation + 10, 24, 96),
      clamp(lightness + 6, 40, 66),
      0.24
    ),
    glowTwo: hslToCss(
      hue + 38,
      clamp(saturation + 4, 20, 90),
      clamp(lightness + 18, 52, 76),
      0.16
    ),
    glowThree: hslToCss(
      hue - 42,
      clamp(saturation + 8, 18, 84),
      clamp(lightness + 10, 42, 70),
      0.1
    ),
    warmOverlay: hslToCss(
      hue,
      clamp(saturation + 6, 24, 90),
      clamp(lightness + 24, 56, 80),
      0.18
    ),
    coolOverlay: hslToCss(
      hue + 42,
      clamp(saturation + 8, 24, 90),
      clamp(lightness + 20, 56, 82),
      0.16
    ),
  };
}

function MetricCard({ label, value, detail, tone = "default" }) {
  return (
    <article className={`metric-card metric-card--${tone}`}>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-detail">{detail}</div>
    </article>
  );
}

function RangeField({ label, valueLabel, ...inputProps }) {
  return (
    <label className="range-field">
      <div className="range-field__head">
        <span>{label}</span>
        <strong>{valueLabel}</strong>
      </div>
      <input className="range-field__input" type="range" {...inputProps} />
    </label>
  );
}

function TogglePill({ label, active, onClick }) {
  return (
    <button
      type="button"
      className={`toggle-pill ${active ? "is-active" : ""}`}
      onClick={onClick}
      aria-pressed={active}
    >
      <span>{label}</span>
      <strong>{active ? "On" : "Off"}</strong>
    </button>
  );
}

function buildSliceLayers() {
  return Array.from({ length: SLICE_COUNT }, (_, index) => {
    const top = (100 / SLICE_COUNT) * index;
    const bottom = 100 - top - 100 / SLICE_COUNT;
    const horizontalDrift = ((index % 2 === 0 ? 1 : -1) * (index + 1) * 5);
    const verticalDrift = ((index % 3) - 1) * 8;

    return {
      index,
      clipPath: `inset(${top}% 0 ${bottom}% 0)`,
      style: {
        "--slice-index": index,
        "--slice-shift-x": `${horizontalDrift}px`,
        "--slice-shift-y": `${verticalDrift}px`,
      },
    };
  });
}

function buildFragmentLayers() {
  return Array.from({ length: FRAGMENT_ROWS * FRAGMENT_COLUMNS }, (_, index) => {
    const row = Math.floor(index / FRAGMENT_COLUMNS);
    const column = index % FRAGMENT_COLUMNS;
    const top = (100 / FRAGMENT_ROWS) * row;
    const bottom = 100 - top - 100 / FRAGMENT_ROWS;
    const left = (100 / FRAGMENT_COLUMNS) * column;
    const right = 100 - left - 100 / FRAGMENT_COLUMNS;
    const shiftX = (column - (FRAGMENT_COLUMNS - 1) / 2) * 10;
    const shiftY = (row - (FRAGMENT_ROWS - 1) / 2) * 9;

    return {
      index,
      clipPath: `inset(${top}% ${right}% ${bottom}% ${left}%)`,
      style: {
        "--fragment-index": index,
        "--fragment-shift-x": `${shiftX}px`,
        "--fragment-shift-y": `${shiftY}px`,
      },
    };
  });
}

function buildMosaicTileMeta(index, mosaicEffect) {
  const direction = index % 2 === 0 ? 1 : -1;
  const style = {
    "--tile-shift-x": "0px",
    "--tile-shift-y": "0px",
    "--tile-rotate": "0deg",
    "--tile-scale": "1",
    "--tile-delay": `${(index % 9) * -0.35}s`,
    "--tile-depth-z": "0px",
  };
  let columnSpan = 1;
  let rowSpan = 1;

  if (mosaicEffect === "stagger") {
    style["--tile-shift-y"] = `${((index % 4) - 1.5) * 10}px`;
    style["--tile-shift-x"] = `${direction * ((index % 3) + 1) * 3}px`;
    style["--tile-rotate"] = `${direction * ((index % 5) - 2) * 0.4}deg`;
    rowSpan = index % 9 === 4 ? 2 : 1;
  }

  if (mosaicEffect === "blocks") {
    const featured = index % 11 === 0 || index % 17 === 6;
    columnSpan = featured ? 2 : index % 8 === 3 ? 2 : 1;
    rowSpan = featured ? 2 : index % 10 === 5 ? 2 : 1;
    style["--tile-scale"] = featured ? "1.03" : "1";
    style["--tile-shift-y"] = `${((index % 5) - 2) * 4}px`;
  }

  if (mosaicEffect === "depth") {
    style["--tile-shift-y"] = `${((index % 6) - 2.5) * 6}px`;
    style["--tile-rotate"] = `${direction * ((index % 4) + 1) * 0.65}deg`;
    style["--tile-depth-z"] = `${(index % 5) * 18}px`;
    style["--tile-scale"] = `${1 + (index % 4) * 0.02}`;
    columnSpan = index % 13 === 5 ? 2 : 1;
  }

  if (mosaicEffect === "collage") {
    const featured = index % 13 === 0 || index % 19 === 7;
    columnSpan = featured ? 2 : index % 7 === 2 ? 2 : 1;
    rowSpan = featured ? 2 : index % 9 === 4 ? 2 : 1;
    style["--tile-shift-y"] = `${((index % 5) - 2) * 12}px`;
    style["--tile-shift-x"] = `${direction * ((index % 4) + 1) * 5}px`;
    style["--tile-rotate"] = `${direction * ((index % 6) + 1) * 0.85}deg`;
    style["--tile-scale"] = featured ? "1.05" : "1.01";
  }

  return {
    columnSpan,
    rowSpan,
    style,
  };
}

function getVariants(effect, transitionDuration, motionIntensity, zoomIntensity) {
  const seconds = transitionDuration / 1000;

  if (effect === "float") {
    return {
      initial: {
        opacity: 0,
        scale: 1.04,
        y: motionIntensity * 0.9,
        rotate: -1.2,
        filter: "blur(5px)",
      },
      animate: {
        opacity: 1,
        scale: zoomIntensity,
        y: -motionIntensity * 0.9,
        rotate: 1.2,
        filter: "blur(0px)",
        transition: { duration: seconds, ease: "easeInOut" },
      },
      exit: {
        opacity: 0,
        scale: zoomIntensity + 0.02,
        y: -motionIntensity * 0.4,
        rotate: 0.6,
        transition: { duration: seconds * 0.8, ease: "easeInOut" },
      },
    };
  }

  if (effect === "sway") {
    return {
      initial: {
        opacity: 0,
        scale: 1.03,
        x: -motionIntensity * 0.9,
        rotate: -1.6,
        filter: "blur(4px)",
      },
      animate: {
        opacity: 1,
        scale: zoomIntensity,
        x: motionIntensity * 0.9,
        rotate: 1.6,
        filter: "blur(0px)",
        transition: { duration: seconds, ease: "easeInOut" },
      },
      exit: {
        opacity: 0,
        scale: zoomIntensity + 0.02,
        x: motionIntensity * 0.35,
        rotate: 0.8,
        transition: { duration: seconds * 0.8, ease: "easeInOut" },
      },
    };
  }

  if (effect === "warp" || effect === "sliced" || effect === "fragments") {
    return {
      initial: {
        opacity: 0,
        scale: Math.max(1.01, zoomIntensity - 0.04),
        filter: "blur(6px)",
      },
      animate: {
        opacity: 1,
        scale: zoomIntensity,
        filter: "blur(0px)",
        transition: { duration: seconds, ease: "easeInOut" },
      },
      exit: {
        opacity: 0,
        scale: zoomIntensity + 0.02,
        filter: "blur(7px)",
        transition: { duration: seconds * 0.82, ease: "easeInOut" },
      },
    };
  }

  if (effect === "zoom-drift") {
    return {
      initial: {
        opacity: 0,
        scale: Math.max(1.01, zoomIntensity - 0.05),
        x: -motionIntensity,
        y: motionIntensity * 0.35,
        filter: "blur(8px)",
      },
      animate: {
        opacity: 1,
        scale: zoomIntensity,
        x: motionIntensity,
        y: -motionIntensity * 0.25,
        filter: "blur(0px)",
        transition: { duration: seconds, ease: "easeInOut" },
      },
      exit: {
        opacity: 0,
        scale: zoomIntensity + 0.03,
        x: motionIntensity * 0.5,
        y: -motionIntensity * 0.15,
        filter: "blur(10px)",
        transition: { duration: seconds * 0.8, ease: "easeInOut" },
      },
    };
  }

  if (effect === "pulse") {
    return {
      initial: { opacity: 0, scale: 1 },
      animate: {
        opacity: 1,
        scale: [1, zoomIntensity, 1],
        transition: { duration: seconds, repeat: Infinity, ease: "easeInOut" },
      },
      exit: { opacity: 0, scale: 0.98, transition: { duration: seconds * 0.8 } },
    };
  }

  if (effect === "glitch") {
    return {
      initial: {
        opacity: 0,
        scale: 1,
        filter: "contrast(0.95) saturate(1.1)",
      },
      animate: {
        opacity: 1,
        scale: zoomIntensity,
        x: [0, -2, 2, 0],
        y: [0, 2, -2, 0],
        transition: { duration: seconds, ease: "easeInOut" },
      },
      exit: {
        opacity: 0,
        scale: zoomIntensity + 0.02,
        transition: { duration: seconds * 0.8 },
      },
    };
  }

  if (effect === "drift") {
    return {
      initial: {
        opacity: 0,
        scale: 1.03,
        x: -motionIntensity,
        y: 0,
      },
      animate: {
        opacity: 1,
        scale: 1.06,
        x: motionIntensity,
        y: -motionIntensity * 0.2,
        transition: { duration: seconds, ease: "easeInOut" },
      },
      exit: {
        opacity: 0,
        scale: 1.02,
        x: motionIntensity * 0.5,
        y: 0,
        transition: { duration: seconds * 0.75, ease: "easeInOut" },
      },
    };
  }

  return {
    initial: { opacity: 0, scale: 1.02 },
    animate: {
      opacity: 1,
      scale: zoomIntensity,
      transition: { duration: seconds, ease: "easeInOut" },
    },
    exit: {
      opacity: 0,
      scale: zoomIntensity + 0.02,
      transition: { duration: seconds * 0.75, ease: "easeInOut" },
    },
  };
}

export default function App() {
  const SlideLayer = motion.div;
  const stageSurfaceRef = useRef(null);
  const filterId = useId().replace(/:/g, "");
  const [index, setIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const [shuffle, setShuffle] = useState(false);
  const [showUI, setShowUI] = useState(true);
  const [effect, setEffect] = useState("fade");
  const [hueShift, setHueShift] = useState(0);
  const [colorTone, setColorTone] = useState(DEFAULT_COLOR_TONE);
  const [slideDuration, setSlideDuration] = useState(5000);
  const [transitionDuration, setTransitionDuration] = useState(1400);
  const [motionIntensity, setMotionIntensity] = useState(18);
  const [zoomIntensity, setZoomIntensity] = useState(1.08);
  const [grain, setGrain] = useState(true);
  const [vignette, setVignette] = useState(true);
  const [viewMode, setViewMode] = useState("single");
  const [mosaicEffect, setMosaicEffect] = useState("wall");
  const [mosaicTileSize, setMosaicTileSize] = useState(120);
  const [windowSize, setWindowSize] = useState({ width: 0, height: 0 });
  const [isStageFullscreen, setIsStageFullscreen] = useState(false);
  const [activeBlog, setActiveBlog] = useState(DEFAULT_SOURCE_BLOG);
  const [draftBlog, setDraftBlog] = useState(DEFAULT_SOURCE_BLOG);
  const [activeLimit, setActiveLimit] = useState(DEFAULT_SOURCE_LIMIT);
  const [draftLimit, setDraftLimit] = useState(String(DEFAULT_SOURCE_LIMIT));
  const [sourceMessage, setSourceMessage] = useState("Using the default Tumblr source.");
  const [sourceHardLimit, setSourceHardLimit] = useState(HARD_SOURCE_LIMIT);
  const { slides, loading, error } = useSlides({
    blog: activeBlog,
    limit: activeLimit,
  });

  const slideCount = slides.length;
  const currentIndex = slideCount === 0 ? 0 : index % slideCount;
  const activeSlide = slides[currentIndex];
  const isMosaicMode = viewMode === "mosaic";
  const mosaicAspectRatio = 1.18;
  const effectLabel =
    EFFECT_OPTIONS.find((option) => option.value === effect)?.label || effect;
  const mosaicEffectLabel =
    MOSAIC_EFFECT_OPTIONS.find((option) => option.value === mosaicEffect)?.label ||
    mosaicEffect;
  const slideProgress = slideCount === 0 ? 0 : ((currentIndex + 1) / slideCount) * 100;
  const themeTokens = useMemo(
    () => buildThemeTokens(colorTone, hueShift),
    [colorTone, hueShift]
  );
  const themeStyle = useMemo(
    () => ({
      "--bg": themeTokens.bg,
      "--bg-soft": themeTokens.bgSoft,
      "--bg-elevated": themeTokens.bgElevated,
      "--paper": themeTokens.paper,
      "--paper-strong": themeTokens.paperStrong,
      "--paper-muted": themeTokens.paperMuted,
      "--paper-low": themeTokens.paperLow,
      "--ink": themeTokens.ink,
      "--ink-soft": themeTokens.inkSoft,
      "--line": themeTokens.line,
      "--line-strong": themeTokens.lineStrong,
      "--surface": themeTokens.surface,
      "--surface-strong": themeTokens.surfaceStrong,
      "--accent": themeTokens.accent,
      "--accent-soft": themeTokens.accentSoft,
      "--mint": themeTokens.secondary,
      "--blue": themeTokens.tertiary,
      "--header-bg": themeTokens.headerBg,
      "--badge-bg": themeTokens.badgeBg,
      "--badge-line": themeTokens.badgeLine,
      "--glow-1": themeTokens.glowOne,
      "--glow-2": themeTokens.glowTwo,
      "--glow-3": themeTokens.glowThree,
      "--overlay-warm": themeTokens.warmOverlay,
      "--overlay-cool": themeTokens.coolOverlay,
      "--theme-hue": `${Math.round(themeTokens.hue)}deg`,
    }),
    [themeTokens]
  );
  const sliceLayers = useMemo(() => buildSliceLayers(), []);
  const fragmentLayers = useMemo(() => buildFragmentLayers(), []);

  const nextIndex = useMemo(() => {
    if (slideCount === 0) {
      return 0;
    }

    return (currentIndex + 1) % slideCount;
  }, [currentIndex, slideCount]);

  useEffect(() => {
    if (!autoplay || slides.length === 0) return;

    const timer = setTimeout(() => {
      setIndex((previousIndex) => {
        if (!shuffle) {
          return (previousIndex + 1) % slides.length;
        }

        if (slides.length <= 1) {
          return previousIndex;
        }

        let candidate = previousIndex;
        while (candidate === previousIndex) {
          candidate = Math.floor(Math.random() * slides.length);
        }

        return candidate;
      });
    }, slideDuration);

    return () => clearTimeout(timer);
  }, [autoplay, nextIndex, shuffle, slideDuration, slides.length]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const onKeyDown = (event) => {
      if (slideCount === 0) return;

      if (event.key === "ArrowRight") {
        setIndex((previousIndex) => (previousIndex + 1) % slideCount);
      }

      if (event.key === "ArrowLeft") {
        setIndex((previousIndex) => (previousIndex - 1 + slideCount) % slideCount);
      }

      if (event.key === " ") {
        event.preventDefault();
        setAutoplay((previousValue) => !previousValue);
      }

      if (event.key.toLowerCase() === "h") {
        setShowUI((previousValue) => !previousValue);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [slideCount]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const updateSize = () => {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }

    const updateFullscreenState = () => {
      setIsStageFullscreen(document.fullscreenElement === stageSurfaceRef.current);
    };

    updateFullscreenState();
    document.addEventListener("fullscreenchange", updateFullscreenState);

    return () => {
      document.removeEventListener("fullscreenchange", updateFullscreenState);
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadSourceStatus() {
      try {
        const status = await fetchSourceStatus();

        if (!active) {
          return;
        }

        if (status?.blog) {
          setActiveBlog(status.blog);
          setDraftBlog(status.blog);
        }

        if (status?.maxSlides) {
          setActiveLimit(status.maxSlides);
          setDraftLimit(String(status.maxSlides));
        }

        if (status?.hardMaxSlides) {
          setSourceHardLimit(status.hardMaxSlides);
        }
      } catch {
        // Keep client defaults if the status endpoint is unavailable.
      }
    }

    loadSourceStatus();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading) {
      setSourceMessage(`Loading ${activeBlog} (${activeLimit} items max)...`);
      return;
    }

    if (error) {
      setSourceMessage(error);
      return;
    }

    setSourceMessage(`Loaded ${slideCount} image slides from ${activeBlog}.`);
  }, [activeBlog, activeLimit, error, loading, slideCount]);

  const mosaicTiles = useMemo(() => {
    if (slideCount === 0) {
      return [];
    }

    if (!windowSize.width || !windowSize.height) {
      return slides;
    }

    const tileHeight = mosaicTileSize * mosaicAspectRatio;
    const tileArea = mosaicTileSize * tileHeight;
    const viewportArea = windowSize.width * windowSize.height;
    const densityFactor =
      mosaicEffect === "collage"
        ? 1.75
        : mosaicEffect === "blocks"
          ? 1.55
          : mosaicEffect === "depth"
            ? 1.35
            : mosaicEffect === "stagger"
              ? 1.45
              : 1.15;
    const tilesNeeded = Math.max(
      slideCount,
      Math.ceil((viewportArea / Math.max(tileArea, 1)) * densityFactor)
    );

    return Array.from({ length: tilesNeeded }, (_, tileIndex) => {
      const source = slides[tileIndex % slideCount];
      const tileMeta = buildMosaicTileMeta(tileIndex, mosaicEffect);

      return {
        ...source,
        mosaicIndex: tileIndex,
        ...tileMeta,
      };
    });
  }, [
    mosaicEffect,
    mosaicTileSize,
    mosaicAspectRatio,
    slideCount,
    slides,
    windowSize,
  ]);

  if ((loading && slideCount === 0) || (error && slideCount === 0) || slideCount === 0) {
    return (
      <div className="app loading">
        <div className="loading-shell">
          <div className="loading-kicker">Digital Art Playground</div>
          <div className="loading-message">
            {loading ? "Loading Tumblr slide archive..." : error || "No slides available"}
          </div>
        </div>
      </div>
    );
  }

  const variants = getVariants(
    effect,
    transitionDuration,
    motionIntensity,
    zoomIntensity
  );

  function toggleFullscreen() {
    const element = stageSurfaceRef.current;
    if (!element) {
      return;
    }

    if (document.fullscreenElement === element) {
      document.exitFullscreen?.();
    } else if (!document.fullscreenElement) {
      element.requestFullscreen?.();
    } else {
      document.exitFullscreen?.().finally?.(() => {
        element.requestFullscreen?.();
      });
    }
  }

  function resetToneSystem() {
    setColorTone(DEFAULT_COLOR_TONE);
    setHueShift(DEFAULT_HUE_SHIFT);
  }

  function applySourceSettings(event) {
    event.preventDefault();

    const nextBlog = draftBlog.trim() || DEFAULT_SOURCE_BLOG;
    const nextLimit = normalizeSourceLimit(
      draftLimit,
      DEFAULT_SOURCE_LIMIT,
      sourceHardLimit
    );

    setDraftBlog(nextBlog);
    setDraftLimit(String(nextLimit));
    setActiveBlog(nextBlog);
    setActiveLimit(nextLimit);
  }

  function resetSourceSettings() {
    setDraftBlog(DEFAULT_SOURCE_BLOG);
    setDraftLimit(String(DEFAULT_SOURCE_LIMIT));
    setActiveBlog(DEFAULT_SOURCE_BLOG);
    setActiveLimit(DEFAULT_SOURCE_LIMIT);
  }

  return (
    <div className="app" style={themeStyle}>
      <div className="liquid-backdrop" aria-hidden="true">
        <div className="liquid-backdrop__blob liquid-backdrop__blob--one" />
        <div className="liquid-backdrop__blob liquid-backdrop__blob--two" />
        <div className="liquid-backdrop__blob liquid-backdrop__blob--three" />
        <div className="liquid-backdrop__blob liquid-backdrop__blob--four" />
      </div>
      <svg className="scene-defs" aria-hidden="true" width="0" height="0" focusable="false">
        <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.007 0.014"
            numOctaves="3"
            seed="8"
            result="noise"
          >
            <animate
              attributeName="baseFrequency"
              dur="18s"
              values="0.007 0.014;0.018 0.035;0.009 0.02;0.007 0.014"
              repeatCount="indefinite"
            />
            <animate attributeName="seed" dur="2.4s" values="8;15;22;29;36" repeatCount="indefinite" />
          </feTurbulence>
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="28"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>

      <header className="app-header">
        <div className="brand-lockup">
          <div
            className="brand-mark"
            style={{
              backgroundColor: themeTokens.accent,
            }}
          />
          <div>
            <div className="brand-name">Digital Art Playground</div>
            <div className="brand-subtitle">
              Tumblr source / atmospheric slideshow engine
            </div>
          </div>
        </div>

        <div className="header-progress">
          <div className="micro-label">Archive progress</div>
          <div className="progress-track" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${slideProgress}%` }} />
          </div>
          <div className="progress-copy">
            {currentIndex + 1} of {slideCount}
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="ui-button"
            onClick={() => setIndex((previousIndex) => (previousIndex + 1) % slideCount)}
          >
            Next
          </button>
          <button type="button" className="ui-button" onClick={toggleFullscreen}>
            {isStageFullscreen ? "Exit Stage" : "Go Fullscreen"}
          </button>
          <button
            type="button"
            className="ui-button ui-button--strong"
            onClick={() => setShowUI((previousValue) => !previousValue)}
          >
            {showUI ? "Focus Mode" : "Show Panels"}
          </button>
        </div>
      </header>

      <main className={`app-shell ${showUI ? "" : "app-shell--focus"}`}>
        <section className="stage-column">
          <section className="panel-block panel-block--hero">
            <div className="panel-kicker">Now showing</div>
            <h1 className="hero-title">{activeSlide.title}</h1>
            <p className="hero-copy">
              A hard-edged, editorial interface inspired by RandomA11y, wrapped
              around your existing cinematic slideshow engine.
            </p>

            <div className="hero-chip-row">
              <span className="hero-chip">Tumblr</span>
              <span className="hero-chip">{effectLabel}</span>
              <span className="hero-chip">
                {isMosaicMode ? `Mosaic / ${mosaicEffectLabel}` : "Single View"}
              </span>
            </div>

            <div className="hero-actions">
              {activeSlide.postUrl ? (
                <a
                  className="ui-button ui-button--solid"
                  href={activeSlide.postUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Post
                </a>
              ) : null}
              <button
                type="button"
                className="ui-button"
                onClick={() =>
                  setViewMode((previousMode) =>
                    previousMode === "single" ? "mosaic" : "single"
                  )
                }
              >
                {isMosaicMode ? "Switch to Single" : "Switch to Mosaic"}
              </button>
            </div>
          </section>

          <section className="panel-block stage-card">
            <div
              ref={stageSurfaceRef}
              className={`stage-surface stage-surface--${effect}`}
            >
              <AnimatePresence mode="wait">
                <SlideLayer
                  key={activeSlide.id}
                  className="slide-layer"
                  initial={variants.initial}
                  animate={variants.animate}
                  exit={variants.exit}
                >
                  <img
                    src={activeSlide.image}
                    alt={activeSlide.title}
                    className="slide-image"
                    draggable="false"
                  />
                </SlideLayer>
              </AnimatePresence>

              {effect === "warp" ? (
                <div className="effect-stack effect-stack--warp" aria-hidden="true">
                  <img
                    src={activeSlide.image}
                    alt=""
                    className="fx-image fx-image--warp"
                    style={{ filter: `url(#${filterId})` }}
                    draggable="false"
                  />
                  <img
                    src={activeSlide.image}
                    alt=""
                    className="fx-image fx-image--warp-echo"
                    style={{ filter: `url(#${filterId})` }}
                    draggable="false"
                  />
                </div>
              ) : null}

              {effect === "sliced" ? (
                <div className="effect-stack effect-stack--sliced" aria-hidden="true">
                  {sliceLayers.map((slice) => (
                    <div
                      key={slice.index}
                      className="fx-slice"
                      style={{
                        ...slice.style,
                        clipPath: slice.clipPath,
                        backgroundImage: `url(${activeSlide.image})`,
                      }}
                    />
                  ))}
                </div>
              ) : null}

              {effect === "fragments" ? (
                <div className="effect-stack effect-stack--fragments" aria-hidden="true">
                  {fragmentLayers.map((fragment) => (
                    <div
                      key={fragment.index}
                      className="fx-fragment"
                      style={{
                        ...fragment.style,
                        clipPath: fragment.clipPath,
                        backgroundImage: `url(${activeSlide.image})`,
                      }}
                    />
                  ))}
                </div>
              ) : null}

              {isMosaicMode ? (
                <div
                  className={`mosaic-grid mosaic-grid--${mosaicEffect}`}
                  role="presentation"
                  style={{
                    gridTemplateColumns: `repeat(auto-fit, minmax(${mosaicTileSize}px, 1fr))`,
                    gridAutoRows: `${mosaicTileSize * mosaicAspectRatio}px`,
                  }}
                >
                  {mosaicTiles.map((slideTile) => (
                    <button
                      key={`${slideTile.id}-${slideTile.mosaicIndex}`}
                      type="button"
                      className={`mosaic-tile mosaic-tile--${mosaicEffect}`}
                      style={{
                        backgroundImage: `url(${slideTile.image})`,
                        gridColumn: `span ${slideTile.columnSpan}`,
                        gridRow: `span ${slideTile.rowSpan}`,
                        ...slideTile.style,
                      }}
                      onClick={() => {
                        setIndex(slideTile.mosaicIndex % slideCount);
                        setViewMode("single");
                      }}
                      aria-label={`Mosaic tile ${slideTile.mosaicIndex + 1}: ${slideTile.title}`}
                    >
                      <span>{slideTile.mosaicIndex + 1}</span>
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="overlay-soft" />
              {vignette ? <div className="overlay-vignette" /> : null}
              {grain ? <div className="overlay-grain" /> : null}
              <div
                className="overlay-tone"
                style={{
                  backgroundColor: themeTokens.accent,
                }}
              />
              <div className="overlay-fx" />
              <div className="overlay-top" />
              <div className="overlay-bottom" />

              <div className="stage-hud stage-hud--top">
                <span className="stage-badge">Slide {currentIndex + 1}</span>
                <span className="stage-badge">{effectLabel}</span>
                {isMosaicMode ? (
                  <span className="stage-badge">{mosaicEffectLabel}</span>
                ) : null}
                <span className="stage-badge">{autoplay ? "Autoplay" : "Manual"}</span>
              </div>

              <div className="stage-hud stage-hud--bottom">
                <div className="stage-caption">{activeSlide.title}</div>
                <div className="stage-caption stage-caption--quiet">
                  {showUI ? "H toggles the full panel system" : "Focus mode active"}
                </div>
              </div>
            </div>
          </section>

          {showUI ? (
            <section className="panel-block thumb-panel">
              <div className="panel-head">
                <div>
                  <div className="panel-kicker">Sequence</div>
                  <h2 className="panel-title">Slide filmstrip</h2>
                </div>
                <div className="panel-note">{slideCount} frames loaded</div>
              </div>

              <div className="thumb-strip" role="list">
                {slides.map((slide, slideIndex) => (
                  <button
                    key={slide.id}
                    type="button"
                    className={`thumb-card ${slideIndex === currentIndex ? "is-active" : ""}`}
                    onClick={() => setIndex(slideIndex)}
                    role="listitem"
                  >
                    <img
                      src={slide.image}
                      alt={slide.title}
                      className="thumb-image"
                      loading="lazy"
                      draggable="false"
                    />
                    <span className="thumb-index">{slideIndex + 1}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </section>

        {showUI ? (
          <aside className="sidebar">
            <div className="metrics-grid">
              <MetricCard
                label="Source"
                value="Tumblr"
                detail={activeBlog}
                tone="paper"
              />
              <MetricCard
                label="Slides"
                value={String(slideCount).padStart(3, "0")}
                detail={`limit ${activeLimit}`}
                tone="accent"
              />
              <MetricCard
                label="View"
                value={isMosaicMode ? "Mosaic" : "Single"}
                detail={
                  isMosaicMode
                    ? `${mosaicEffectLabel} / ${mosaicTileSize}px tiles`
                    : "full image stage"
                }
                tone="mint"
              />
              <MetricCard
                label="State"
                value={autoplay ? "Play" : "Pause"}
                detail={shuffle ? "shuffle on" : "linear sequence"}
                tone="ink"
              />
            </div>

            <section className="panel-block control-card">
              <div className="panel-head">
                <div>
                  <div className="panel-kicker">Source</div>
                  <h2 className="panel-title">Tumblr connector</h2>
                </div>
                <button
                  type="button"
                  className="ui-button ui-button--small"
                  onClick={resetSourceSettings}
                >
                  Default
                </button>
              </div>

              <form className="source-form" onSubmit={applySourceSettings}>
                <label className="text-field">
                  <span className="text-field__label">Tumblr blog</span>
                  <input
                    type="text"
                    value={draftBlog}
                    onChange={(event) => setDraftBlog(event.target.value)}
                    placeholder="deresjot.tumblr.com"
                    spellCheck="false"
                    autoCapitalize="off"
                    autoComplete="off"
                  />
                </label>

                <div className="field-grid">
                  <label className="text-field">
                    <span className="text-field__label">Items</span>
                    <input
                      type="number"
                      min="1"
                      max={sourceHardLimit}
                      step="1"
                      value={draftLimit}
                      onChange={(event) => setDraftLimit(event.target.value)}
                    />
                  </label>

                  <button type="submit" className="ui-button ui-button--solid">
                    Load Blog
                  </button>
                </div>
              </form>

              <div className="source-status">
                <div className="panel-note">{sourceMessage}</div>
                <div className="source-status__meta">
                  Safety: only public <code>*.tumblr.com</code> blogs, max {sourceHardLimit} items.
                </div>
              </div>
            </section>

            <section className="panel-block control-card">
              <div className="panel-head">
                <div>
                  <div className="panel-kicker">Playback</div>
                  <h2 className="panel-title">Transport</h2>
                </div>
              </div>

              <div className="button-cluster">
                <button
                  type="button"
                  className="ui-button ui-button--wide"
                  onClick={() =>
                    setIndex((previousIndex) => (previousIndex - 1 + slideCount) % slideCount)
                  }
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="ui-button ui-button--wide ui-button--solid"
                  onClick={() => setAutoplay((previousValue) => !previousValue)}
                >
                  {autoplay ? "Pause" : "Play"}
                </button>
                <button
                  type="button"
                  className="ui-button ui-button--wide"
                  onClick={() => setIndex((previousIndex) => (previousIndex + 1) % slideCount)}
                >
                  Next
                </button>
              </div>

              <div className="toggle-grid">
                <TogglePill
                  label="Autoplay"
                  active={autoplay}
                  onClick={() => setAutoplay((previousValue) => !previousValue)}
                />
                <TogglePill
                  label="Shuffle"
                  active={shuffle}
                  onClick={() => setShuffle((previousValue) => !previousValue)}
                />
                <TogglePill
                  label="Grain"
                  active={grain}
                  onClick={() => setGrain((previousValue) => !previousValue)}
                />
                <TogglePill
                  label="Vignette"
                  active={vignette}
                  onClick={() => setVignette((previousValue) => !previousValue)}
                />
              </div>
            </section>

            <section className="panel-block control-card">
              <div className="panel-head">
                <div>
                  <div className="panel-kicker">Scene</div>
                  <h2 className="panel-title">Composition</h2>
                </div>
              </div>

              <div className="choice-grid">
                {EFFECT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`choice-button ${effect === option.value ? "is-active" : ""}`}
                    onClick={() => setEffect(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="choice-grid choice-grid--two">
                <button
                  type="button"
                  className={`choice-button ${viewMode === "single" ? "is-active" : ""}`}
                  onClick={() => setViewMode("single")}
                >
                  Single View
                </button>
                <button
                  type="button"
                  className={`choice-button ${viewMode === "mosaic" ? "is-active" : ""}`}
                  onClick={() => setViewMode("mosaic")}
                >
                  Mosaic
                </button>
              </div>

              <div className="panel-head panel-head--compact">
                <div>
                  <div className="panel-kicker">Mosaic</div>
                  <div className="panel-note">
                    Grid-based layouts for viewport-filling tile scenes
                  </div>
                </div>
              </div>

              <div className="choice-grid">
                {MOSAIC_EFFECT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`choice-button ${
                      mosaicEffect === option.value ? "is-active" : ""
                    }`}
                    onClick={() => setMosaicEffect(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="range-stack">
                <RangeField
                  label="Slide duration"
                  valueLabel={`${(slideDuration / 1000).toFixed(1)}s`}
                  min="2000"
                  max="12000"
                  step="250"
                  value={slideDuration}
                  onChange={(event) => setSlideDuration(Number(event.target.value))}
                />
                <RangeField
                  label="Transition"
                  valueLabel={`${(transitionDuration / 1000).toFixed(1)}s`}
                  min="400"
                  max="4000"
                  step="100"
                  value={transitionDuration}
                  onChange={(event) => setTransitionDuration(Number(event.target.value))}
                />
                <RangeField
                  label="Motion"
                  valueLabel={motionIntensity}
                  min="0"
                  max="50"
                  step="1"
                  value={motionIntensity}
                  onChange={(event) => setMotionIntensity(Number(event.target.value))}
                />
                <RangeField
                  label="Zoom"
                  valueLabel={zoomIntensity.toFixed(2)}
                  min="1"
                  max="1.2"
                  step="0.01"
                  value={zoomIntensity}
                  onChange={(event) => setZoomIntensity(Number(event.target.value))}
                />
                <RangeField
                  label="Mosaic tile"
                  valueLabel={`${mosaicTileSize}px`}
                  min="60"
                  max="220"
                  step="5"
                  value={mosaicTileSize}
                  onChange={(event) => setMosaicTileSize(Number(event.target.value))}
                />
              </div>
            </section>

            <section className="panel-block control-card">
              <div className="panel-head">
                <div>
                  <div className="panel-kicker">Atmosphere</div>
                  <h2 className="panel-title">Tone system</h2>
                </div>
                <button
                  type="button"
                  className="ui-button ui-button--small"
                  onClick={resetToneSystem}
                >
                  Reset tone
                </button>
              </div>

              <div className="liquid-lab" aria-hidden="true">
                <div className="liquid-lab__blob liquid-lab__blob--one" />
                <div className="liquid-lab__blob liquid-lab__blob--two" />
                <div className="liquid-lab__blob liquid-lab__blob--three" />
                <div className="liquid-lab__grain" />
              </div>

              <div className="tone-preview">
                <div
                  className="tone-preview__swatch"
                  style={{
                    backgroundColor: themeTokens.accent,
                  }}
                />
                <div className="tone-preview__copy">
                  <span className="micro-label">Accent tone</span>
                  <strong>{colorTone.toUpperCase()}</strong>
                </div>
              </div>

              <div className="range-stack">
                <RangeField
                  label="Hue shift"
                  valueLabel={`${hueShift}°`}
                  min="-180"
                  max="180"
                  step="5"
                  value={hueShift}
                  onChange={(event) => setHueShift(Number(event.target.value))}
                />
              </div>

              <label className="color-field">
                <span className="color-field__label">Pick accent color</span>
                <input
                  type="color"
                  value={colorTone}
                  onChange={(event) => setColorTone(event.target.value)}
                />
              </label>
            </section>
          </aside>
        ) : null}
      </main>
    </div>
  );
}
