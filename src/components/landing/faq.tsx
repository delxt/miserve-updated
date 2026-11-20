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
          className="rounded-lg border bg-white px-5 shadow-xs last:border-b data-[state=open]:border-brand-300"
        >
          <AccordionTrigger className="text-base font-semibold text-ink hover:no-underline">{f.question}</AccordionTrigger>
          <AccordionContent className="whitespace-pre-line text-muted-foreground">{f.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
