"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import styles from "./Reveal.module.css";

/** How much of the block has to be on screen before it appears. */
const VISIBLE_SHARE = 0.15;

interface Props {
  children: ReactNode;
  className?: string;
  /** The children appear one after another instead of all at once. */
  inTurn?: boolean;
}

/** Fades its content in the first time it is scrolled into view. */
export function Reveal({ children, className, inTurn = false }: Props) {
  const block = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      { threshold: VISIBLE_SHARE },
    );
    if (block.current) observer.observe(block.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={block} className={cx(inTurn ? styles.inTurn : styles.whole, className)} data-shown={shown}>
      {children}
    </div>
  );
}
