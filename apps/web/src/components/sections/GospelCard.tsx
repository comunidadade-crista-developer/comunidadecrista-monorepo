import { Card } from '../Card';

export interface GospelCardProps {
   slug: string;
   title: string;
   gospelReference: string;
   summary: string;
 }

export function GospelCard({ slug, title, gospelReference, summary }: GospelCardProps) {
   return (
     <Card className="flex flex-col gap-2">
       <div className="flex items-start justify-between gap-3">
         <h3 className="font-semibold text-[length:var(--fs-lg)]">{title}</h3>
         <span className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)] whitespace-nowrap mt-1">
           {gospelReference}
         </span>
       </div>
       <p className="font-serif text-[length:var(--fs-sm)] leading-relaxed text-[color:var(--color-text-muted)]">
         {summary}
       </p>
       <div className="mt-1 flex justify-end">
        <a
          href={`/gospel/${slug}`}
          className="inline-flex items-center justify-center h-9 px-3 rounded-[var(--radius-md)] border border-[color:var(--color-border)] text-[length:var(--fs-sm)] font-medium hover:bg-[color:var(--color-surface-2)]"
        >
          Estudar
        </a>
       </div>
     </Card>
   );
}