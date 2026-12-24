import type { ReactNode } from 'react';

/** Shell shared by the non-chart dashboard cards so every row uses the same #FDFDFD / #DCDCDC card as the charts. */
export function CardShell({ title, description, children, className = '', action }: { title: string; description: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`flex w-full flex-col rounded-lg border border-[#DCDCDC] bg-[#FDFDFD] ${className}`}>
      <header className="flex items-start justify-between gap-3 border-b border-[#DCDCDC] px-5 py-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-xl font-bold leading-[30px] text-[#292929]">{title}</h2>
          <p className="text-sm leading-5 text-[#525252]">{description}</p>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}
