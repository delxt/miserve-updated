/** Office inventory form pages: no site header or footer, just the form. */
export default function InventoryFormLayout({ children }: { children: React.ReactNode }) {
  return <main className="min-h-dvh bg-background">{children}</main>;
}
