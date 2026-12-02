import { ReactNode } from 'react';
import BioSidebar from './BioSidebar';

export default function BioAppLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="h-screen flex w-full overflow-hidden bg-background"
      style={{
        '--sidebar-primary':            '168 84% 36%', /* teal */
        '--sidebar-primary-foreground': '0 0% 100%',
        '--sidebar-ring':               '168 84% 36%',
      } as React.CSSProperties}
    >
      <BioSidebar />
      <main className="flex-1 ml-64 overflow-y-auto overflow-x-hidden p-6">
        {children}
      </main>
    </div>
  );
}
