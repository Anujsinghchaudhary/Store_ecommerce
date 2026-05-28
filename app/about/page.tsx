"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useInView } from "@/lib/hooks/useInView";
import RippleButton from "@/components/ui/RippleButton";

const timeline = [
  {
    year: "2024",
    title: "The Genesis",
    description: "Born from a desire to strip away the excess of modern retail. We started with twelve essential pieces, focusing entirely on silhouette and material. The collection sold out in 48 hours."
  },
  {
    year: "2025",
    title: "Artisanal Partnerships",
    description: "Established exclusive relationships with multi-generational workshops in Milan, Kyoto, and Zurich. Every material is now custom-developed for our collections."
  },
  {
    year: "2026",
    title: "Global Presence",
    description: "Opening of our flagship physical spaces and expansion into horology. The philosophy remains unchanged: uncompromising quality, intentional design."
  }
];

export default function AboutPage() {
  const { ref: img1Ref, isInView: img1InView } = useInView({ threshold: 0.2 });
  const { ref: img2Ref, isInView: img2InView } = useInView({ threshold: 0.2 });

  return (
    <div className="min-h-screen pt-32 pb-24">
      {/* Hero */}
      <section className="container mx-auto px-6 mb-32 relative">
        <div className="absolute top-0 right-0 w-[40vw] h-[40vw] bg-accent/5 blur-[100px] rounded-full pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="max-w-4xl relative z-10"
        >
          <span className="font-sans text-xs tracking-widest uppercase text-accent mb-8 block">Our Manifesto</span>
          <h1 className="font-serif text-5xl md:text-7xl lg:text-[90px] leading-[1.1] text-text mb-10">
            A radical return to intentional craftsmanship.
          </h1>
          <p className="font-sans text-xl text-text-secondary max-w-2xl leading-relaxed">
            Grablt was founded in rebellion against disposable culture. We create artifacts that demand attention through their quiet perfection, not loud branding.
          </p>
        </motion.div>
      </section>

      {/* Image Split with Clip-Path Reveal */}
      <section className="container mx-auto px-6 mb-32">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 h-[600px]">
          <motion.div
            ref={img1Ref}
            initial={{ clipPath: "inset(0 50% 0 50%)" }}
            animate={img1InView ? { clipPath: "inset(0 0% 0 0%)" } : {}}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            className="bg-surface-100 relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-[url('/images/about-1.jpg')] bg-cover bg-center grayscale opacity-80" />
          </motion.div>
          <motion.div
            ref={img2Ref}
            initial={{ clipPath: "inset(0 50% 0 50%)" }}
            animate={img2InView ? { clipPath: "inset(0 0% 0 0%)" } : {}}
            transition={{ duration: 1.2, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="bg-surface-100 relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-[url('/images/about-2.jpg')] bg-cover bg-center grayscale opacity-80" />
            <div className="absolute inset-0 flex items-center justify-center p-10 bg-black/40">
              <p className="font-serif text-3xl text-text text-center italic">&ldquo;True luxury is found in the details that others overlook.&rdquo;</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Principles */}
      <section className="container mx-auto px-6 mb-32">
        <div className="border-t border-line pt-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
            <div>
              <span className="font-sans text-xs tracking-[0.2em] uppercase text-text-muted block mb-6">01 — Sourcing</span>
              <h3 className="font-serif text-2xl text-text mb-4">Uncompromising Materials</h3>
              {/* eslint-disable-next-line react/no-unescaped-entities */}
              <p className="font-sans text-text-secondary text-sm leading-relaxed">We scour the globe for the finest fabrics, leathers, and metals. If a material doesn't age beautifully, we simply don't use it. Our pieces are designed to outlast their owners.</p>
            </div>
            <div>
              <span className="font-sans text-xs tracking-[0.2em] uppercase text-text-muted block mb-6">02 — Construction</span>
              <h3 className="font-serif text-2xl text-text mb-4">Architectural Approach</h3>
              <p className="font-sans text-text-secondary text-sm leading-relaxed">Every garment is engineered, not just sewn. We obsess over the drape, the tension of the seams, and the physical weight of each component. Form follows strict physical function.</p>
            </div>
            <div>
              <span className="font-sans text-xs tracking-[0.2em] uppercase text-text-muted block mb-6">03 — Aesthetics</span>
              <h3 className="font-serif text-2xl text-text mb-4">Quiet Dominance</h3>
              <p className="font-sans text-text-secondary text-sm leading-relaxed">Our aesthetic language relies on silhouette and texture, completely devoid of obtrusive logos. Our clients command presence through the undeniable quality of what they wear.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="bg-surface-50 py-32 border-y border-line">
        <div className="container mx-auto px-6 max-w-4xl">
          <span className="font-sans text-xs tracking-widest uppercase text-accent mb-16 block text-center">The Timeline</span>

          <div className="space-y-24">
            {timeline.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="grid grid-cols-1 md:grid-cols-12 gap-8"
              >
                <div className="md:col-span-3">
                  <span className="font-serif text-4xl text-text-muted">{item.year}</span>
                </div>
                <div className="md:col-span-9 border-l border-line pl-8">
                  <h3 className="font-serif text-2xl text-text mb-4">{item.title}</h3>
                  <p className="font-sans text-text-secondary text-sm leading-relaxed">{item.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-6 py-32 text-center">
        <h2 className="font-serif text-4xl md:text-5xl text-text mb-8">Experience the Standard</h2>
        <RippleButton
          onClick={() => { }}
          className="px-10 py-5 bg-text text-surface font-sans font-bold text-sm uppercase tracking-widest hover:bg-text/90 transition-colors"
        >
          <Link href="/shop" className="block w-full h-full">Explore the Collection</Link>
        </RippleButton>
      </section>
    </div>
  );
}
