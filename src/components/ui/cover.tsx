"use client";
import React, { useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import { SparklesCore } from "@/components/ui/sparkles";

export const Cover = ({ children, className }: { children?: React.ReactNode; className?: string }) => {
  const [hovered, setHovered] = useState(false);

  const ref = useRef<HTMLDivElement>(null);

  const [containerWidth, setContainerWidth] = useState(0);
  const [beams, setBeams] = useState<BeamConfig[]>([]);

  useEffect(() => {
    const updateDimensions = () => {
      if (ref.current) {
        setContainerWidth(ref.current.clientWidth ?? 0);

        const height = ref.current.clientHeight ?? 0;
        const numberOfBeams = Math.floor(height / 10); // Adjust the divisor to control the spacing
        // Random timings are generated here, outside render, so renders stay pure.
        const nextBeams = Array.from({ length: numberOfBeams }, (_, i) => ({
          top: (i + 1) * (height / (numberOfBeams + 1)),
          duration: Math.random() * 2 + 1,
          delay: Math.random() * 2 + 1,
          hoverDelay: Math.random() * (1 - 0.2) + 0.2,
          hoverRepeatDelay: Math.random() * (2 - 1) + 1,
        }));
        setBeams(nextBeams);
      }
    };

    // Initial calculation
    updateDimensions();

    // Optional: Add resize listener for responsive behavior
    const handleResize = () => {
      updateDimensions();
    };

    window.addEventListener("resize", handleResize);

    // Cleanup
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []); // Remove ref.current from dependencies

  return (
    <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} ref={ref} className="relative hover:bg-slate-950 group/cover inline-block  bg-slate-900 py-2 md:py-0 px-2 transition duration-200 rounded-sm">
      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: {
                duration: 0.2,
              },
            }}
            className="h-full w-full overflow-hidden absolute inset-0"
          >
            <motion.div
              animate={{
                translateX: ["-50%", "0%"],
              }}
              transition={{
                translateX: {
                  duration: 10,
                  ease: "linear",
                  repeat: Infinity,
                },
              }}
              className="w-[200%] h-full flex"
            >
              <SparklesCore background="transparent" minSize={0.4} maxSize={1} particleDensity={500} className="w-full h-full" particleColor="#FFFFFF" />
              <SparklesCore background="transparent" minSize={0.4} maxSize={1} particleDensity={500} className="w-full h-full" particleColor="#FFFFFF" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {beams.map((beam, index) => (
        <Beam
          key={index}
          hovered={hovered}
          duration={beam.duration}
          delay={beam.delay}
          hoverDelay={beam.hoverDelay}
          hoverRepeatDelay={beam.hoverRepeatDelay}
          width={containerWidth}
          style={{
            top: `${beam.top}px`,
          }}
        />
      ))}
      <motion.span
        key={String(hovered)}
        animate={{
          scale: hovered ? 0.8 : 1,
          x: hovered ? [0, -30, 30, -30, 30, 0] : 0,
          y: hovered ? [0, 30, -30, 30, -30, 0] : 0,
        }}
        exit={{
          filter: "none",
          scale: 1,
          x: 0,
          y: 0,
        }}
        transition={{
          duration: 0.2,
          x: {
            duration: 0.2,
            repeat: Infinity,
            repeatType: "loop",
          },
          y: {
            duration: 0.2,
            repeat: Infinity,
            repeatType: "loop",
          },
          scale: {
            duration: 0.2,
          },
          filter: {
            duration: 0.2,
          },
        }}
        className={cn("dark:text-white inline-block text-slate-900 relative z-20 group-hover/cover:text-white transition duration-200", className)}
      >
        {children}
      </motion.span>
    </div>
  );
};

type BeamConfig = {
  top: number;
  duration: number;
  delay: number;
  hoverDelay: number;
  hoverRepeatDelay: number;
};

export const Beam = ({
  className,
  delay,
  duration,
  hoverDelay = 0.6,
  hoverRepeatDelay = 1.5,
  hovered,
  width = 600,
  ...svgProps
}: {
  className?: string;
  delay?: number;
  duration?: number;
  hoverDelay?: number;
  hoverRepeatDelay?: number;
  hovered?: boolean;
  width?: number;
} & React.ComponentProps<typeof motion.svg>) => {
  const id = useId();

  return (
    <motion.svg width={width ?? "600"} height="1" viewBox={`0 0 ${width ?? "600"} 1`} fill="none" xmlns="http://www.w3.org/2000/svg" className={cn("absolute inset-x-0 w-full", className)} {...svgProps}>
      <motion.path d={`M0 0.5H${width ?? "600"}`} stroke={`url(#svgGradient-${id})`} />

      <defs>
        <motion.linearGradient
          id={`svgGradient-${id}`}
          key={String(hovered)}
          gradientUnits="userSpaceOnUse"
          initial={{
            x1: "0%",
            x2: hovered ? "-10%" : "-5%",
            y1: 0,
            y2: 0,
          }}
          animate={{
            x1: "110%",
            x2: hovered ? "100%" : "105%",
            y1: 0,
            y2: 0,
          }}
          transition={{
            duration: hovered ? 0.5 : duration ?? 2,
            ease: "linear",
            repeat: Infinity,
            delay: hovered ? hoverDelay : 0,
            repeatDelay: hovered ? hoverRepeatDelay : delay ?? 1,
          }}
        >
          <stop stopColor="#2EB9DF" stopOpacity="0" />
          <stop stopColor="#3b82f6" />
          <stop offset="1" stopColor="#3b82f6" stopOpacity="0" />
        </motion.linearGradient>
      </defs>
    </motion.svg>
  );
};

export const CircleIcon = ({ className, delay }: { className?: string; delay?: number }) => {
  return (
    <div
      className={cn(`pointer-events-none animate-pulse group-hover/cover:hidden group-hover/cover:opacity-100 group h-2 w-2 rounded-full bg-slate-600 dark:bg-white opacity-20 group-hover/cover:bg-white`, className, {
        "delay-300": delay,
      })}
    ></div>
  );
};
