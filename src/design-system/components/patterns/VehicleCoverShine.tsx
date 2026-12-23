import { useEffect, useId, useState, type CSSProperties, type RefObject } from "react";
import { sampleCoverShine } from "@/lib/vehicleCoverShine";
import "./VehicleCoverShine.css";

type Props = {
  imageRef: RefObject<HTMLImageElement>;
  style?: CSSProperties;
  delay?: number;
};

// The hood, glass and side reflect the same light at different angles.
const surfaces = [
  { shape: "M113 220 Q170 163 408 140 L569 140 395 182 244 212Z", skew: -51 },
  { shape: "M374 136 Q497 56 628 38 L561 131 Z M617 123 L675 42 785 66 823 127 756 129 718 98 664 111Z", skew: -29 },
  { shape: "M433 218 L590 170 912 150 952 216 876 276 842 317 669 372 607 268 532 218Z", skew: -20 },
];

export function VehicleCoverShine({ imageRef, style, delay = 350 }: Props) {
  const id = useId().replace(/:/g, "");
  const [layout, setLayout] = useState<ReturnType<typeof sampleCoverShine> | null>(null);

  useEffect(() => {
    const image = imageRef.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!image || motion.matches || typeof IntersectionObserver === "undefined") return;

    let timer: number | undefined;
    let visible = false;
    function cancel() {
      window.clearTimeout(timer);
      timer = undefined;
    }
    function schedule() {
      if (!image || !visible || timer !== undefined || !image.complete || image.naturalWidth <= 1) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        if (!image.complete || image.naturalWidth <= 1 || !image.clientWidth) return;
        observer.disconnect();
        image.removeEventListener("load", schedule);
        setLayout(sampleCoverShine(image));
      }, delay);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio > 0;
      if (visible) schedule();
      else cancel();
    }, { threshold: 0.01 });
    function stop() {
      cancel();
      observer.disconnect();
      image?.removeEventListener("load", schedule);
      motion.removeEventListener("change", onMotionChange);
    }
    function onMotionChange() {
      stop();
      setLayout(null);
    }
    observer.observe(image);
    image.addEventListener("load", schedule);
    motion.addEventListener("change", onMotionChange);
    return stop;
  }, [imageRef, delay]);

  if (!layout || !layout.stars.length) return null;
  const { crop, stars, width, height } = layout;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="vehicle-cover-shine"
      viewBox={`0 0 ${width} ${height}`}
      style={style}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setLayout(null);
      }}
    >
      <defs>
        <linearGradient id={`${id}-band`}>
          <stop stopColor="#daeeff" stopOpacity="0" />
          <stop offset=".43" stopColor="#f7fcff" stopOpacity=".31" />
          <stop offset=".52" stopColor="white" stopOpacity=".51" />
          <stop offset=".61" stopColor="white" stopOpacity=".12" />
          <stop offset=".73" stopColor="#e0f8ff" stopOpacity=".18" />
          <stop offset="1" stopColor="#d6f5ff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop stopColor="white" />
          <stop offset=".22" stopColor="white" stopOpacity=".84" />
          <stop offset=".5" stopColor="#f0fbff" stopOpacity=".27" />
          <stop offset="1" stopColor="#d8f5ff" stopOpacity="0" />
        </radialGradient>
        <g id={`${id}-star`} fill={`url(#${id}-glow)`}>
          <circle r="69" />
          <ellipse rx="102" ry="3.5" />
          <ellipse rx="3" ry="89" />
          <path fill="white" d="M0-71C3-7 4-3 71 0 5 3 3 5 0 71-3 5-5 3-71 0-4-3-3-7 0-71Z" />
        </g>
      </defs>
      <g transform={`translate(${crop.x * width} ${crop.y * height}) scale(${crop.width * width / 1000} ${crop.height * height / 600})`}>
        {surfaces.map(({ shape, skew }, i) => (
          <g key={skew}>
            <clipPath id={`${id}-surface-${i}`}><path d={shape} /></clipPath>
            <g clipPath={`url(#${id}-surface-${i})`} opacity={1 - i * 0.13}>
              <g transform={`translate(0 180) skewX(${skew})`}>
                <rect className="vehicle-shine-band" x="-140" y="-250" width="280" height="650" fill={`url(#${id}-band)`} style={{ animationDelay: `${i * 54}ms` }} />
              </g>
            </g>
          </g>
        ))}
        {stars.map(({ x, y }, i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${[0.81, 1, 0.92, 0.72][i]})`}>
            <g className="vehicle-shine-glint" style={{ animationDelay: `${x * 1.12 + (i === 3 ? 220 : 70)}ms` }}>
              <use href={`#${id}-star`} />
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}
