import { motion, useMotionValue, useSpring, useTransform, animate } from 'framer-motion';
import { ReactNode, useEffect, useRef, useState } from 'react';

/* ---------- shared variants ---------- */

export const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0 },
};

export const staggerParent = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } },
};

export const popIn = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1 },
};

/* ---------- wrappers ---------- */

export function FadeIn({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={fadeUp}
      transition={{ duration: 0.35, delay, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={staggerParent}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={fadeUp} transition={{ duration: 0.3, ease: 'easeOut' }}>
      {children}
    </motion.div>
  );
}

/* ---------- animated number ---------- */

export function CountUp({ value, className }: { value: number; className?: string }) {
  const spring = useSpring(0, { stiffness: 60, damping: 18 });
  const display = useTransform(spring, v => Math.round(v).toLocaleString());

  useEffect(() => {
    const controls = animate(spring, value, { duration: 0.9, ease: 'easeOut' });
    return () => controls.stop();
  }, [value, spring]);

  return <motion.span className={className}>{display}</motion.span>;
}

/* ---------- live status dot ---------- */

export function LiveDot({ online, className = '' }: { online: boolean; className?: string }) {
  return (
    <span className={`relative inline-flex h-2.5 w-2.5 ${className}`}>
      <motion.span
        className={`absolute inset-0 rounded-full ${online ? 'bg-emerald-500' : 'bg-zinc-400'}`}
        animate={online ? { scale: [1, 1.6, 1], opacity: [0.7, 0.15, 0.7] } : { scale: 1, opacity: 0.4 }}
        transition={online ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
      />
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${online ? 'bg-emerald-500' : 'bg-zinc-400'}`} />
    </span>
  );
}

/* ---------- shimmer skeleton ---------- */

export function Shimmer({ className = '' }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-lg bg-muted/60 ${className}`}>
      <motion.div
        className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-background/60 to-transparent"
        animate={{ x: ['0%', '200%'] }}
        transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}

/* ---------- page loading skeleton ---------- */

export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Shimmer className="h-8 w-64" />
        <Shimmer className="h-4 w-96" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map(i => <Shimmer key={i} className="h-28" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Shimmer className="h-64" />
        <Shimmer className="h-64" />
      </div>
    </div>
  );
}

/* ---------- type pill ---------- */

export function TypePill({ type }: { type: 'check_in' | 'check_out' | string }) {
  const isIn = type === 'check_in' || type === 'clock_in';
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${
        isIn ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'
      }`}
    >
      <motion.span
        animate={{ scale: [1, 1.25, 1] }}
        transition={{ duration: 1.6, repeat: Infinity }}
        className={`h-1.5 w-1.5 rounded-full ${isIn ? 'bg-emerald-500' : 'bg-blue-500'}`}
      />
      {type.replace('_', ' ')}
    </motion.span>
  );
}
