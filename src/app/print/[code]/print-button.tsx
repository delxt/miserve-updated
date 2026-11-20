"use client";

import { PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button onClick={() => window.print()} className="bg-brand-700 hover:bg-brand-800">
      <PrinterIcon /> Print / Save as PDF
    </Button>
  );
}
