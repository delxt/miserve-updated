"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * GSAP motion for the landing page. Everything runs only when the visitor has not asked
 * for reduced motion; otherwise the page is fully visible and static.
 *
 * - .hero-word               → headline words rise one by one (hidden by CSS until it runs)
 * - [data-hero] .hero-item  → short entrance (hidden by CSS until it runs)
 * - [data-float]            → background shapes drift slowly
 * - [data-count]            → numbers count up once
 * - [data-seal]             → gentle float
 * - [data-reveal]           → fade-up when scrolled into view (once)
 * - [data-stagger] > *      → children fade-up one after another (once)
 */
export function LandingMotion({ children }: { children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Headline words rise one after another, then the rest of the hero follows.
        const intro = gsap.timeline();
        intro.to(".hero-word", { autoAlpha: 1, y: 0, rotate: 0, duration: 0.6, ease: "back.out(1.6)", stagger: 0.06 });
        intro.to("[data-hero] .hero-item, .hero-item", { autoAlpha: 1, y: 0, duration: 0.55, ease: "power3.out", stagger: 0.07 }, "-=0.35");

        // Soft background shapes drift slowly, each on its own path.
        gsap.utils.toArray<HTMLElement>("[data-float]").forEach((el, i) => {
          gsap.to(el, {
            x: i % 2 ? -40 : 40,
            y: i % 2 ? 30 : -30,
            scale: 1.08,
            duration: 7 + i * 2,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
          });
        });

        gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
          const target = Number(el.dataset.count) || 0;
          const obj = { v: 0 };
          gsap.to(obj, {
            v: target,
            duration: 1.4,
            delay: 0.25,
            ease: "power2.out",
            onUpdate: () => {
              el.textContent = Math.round(obj.v).toLocaleString("en-PH");
            },
          });
        });

        gsap.to("[data-seal]", { y: -10, duration: 3, ease: "sine.inOut", yoyo: true, repeat: -1 });

        // fromTo with explicit end values, so a re-run never "ends" at a half-faded state.
        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
          gsap.fromTo(
            el,
            { y: 32, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.7,
              ease: "power3.out",
              scrollTrigger: { trigger: el, start: "top 88%", once: true },
            },
          );
        });

        gsap.utils.toArray<HTMLElement>("[data-stagger]").forEach((group) => {
          gsap.fromTo(
            group.children,
            { y: 36, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.6,
              ease: "power3.out",
              stagger: 0.08,
              scrollTrigger: { trigger: group, start: "top 85%", once: true },
            },
          );
        });
      });
      return () => mm.revert();
    },
    { scope },
  );

  return <div ref={scope}>{children}</div>;
}
