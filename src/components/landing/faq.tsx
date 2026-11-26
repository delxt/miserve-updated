"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export function Faq({ items }: { items: { id: number; question: string; answer: string }[] }) {
  if (!items.length) return null;
  return (
    <Accordion type="single" collapsible className="flex flex-col gap-3">
      {items.map((f) => (
        <AccordionItem
          key={f.id}
          value={String(f.id)}
          className="rounded-lg bg-card px-5 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] last:border-b-0 data-[state=open]:ring-brand-purple-300"
        >
          <AccordionTrigger className="text-base font-semibold text-foreground hover:no-underline">{f.question}</AccordionTrigger>
          <AccordionContent className="whitespace-pre-line text-muted-foreground">{f.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
