import { ReactNode, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import BioSidebar from './BioSidebar';

export default function BioAppLayout({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  return (
    <div
      className="h-screen flex w-full overflow-hidden bg-background"
      style={{
        '--sidebar-primary':            '168 84% 36%', /* teal */
        '--sidebar-primary-foreground': '0 0% 100%',
        '--sidebar-ring':               '168 84% 36%',
      } as React.CSSProperties}
    >
      <BioSidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
      <motion.main
        className="flex-1 overflow-y-auto overflow-x-hidden p-6 relative"
        animate={{ marginLeft: collapsed ? 64 : 256 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      >
        {/* subtle top gradient wash */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-60"
          style={{ background: 'linear-gradient(180deg, hsl(168 84% 36% / 0.06), transparent)' }}
        />
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </motion.main>
    </div>
  );
}
