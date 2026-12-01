import {
  AppWindowIcon,
  MonitorIcon,
  NetworkIcon,
  PresentationIcon,
  ServerCogIcon,
  UserCogIcon,
} from "lucide-react";
import { initials } from "@/lib/format";

const CARD =
  "rounded-lg bg-card shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]";

export function SectionTitle({ eyebrow, title, sub }: { eyebrow?: string; title: string; sub?: string }) {
  return (
    <div data-reveal className="mx-auto mb-10 max-w-2xl text-center">
      {eyebrow && <p className="text-xs font-bold tracking-widest text-brand-purple-400 uppercase">{eyebrow}</p>}
      <h2 className="mt-2 text-3xl font-extrabold text-foreground sm:text-4xl">{title}</h2>
      {sub && <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">{sub}</p>}
    </div>
  );
}

const SERVICES = [
  {
    icon: MonitorIcon,
    title: "Hardware support",
    text: "Computer repairs, maintenance and troubleshooting so your equipment keeps working.",
  },
  {
    icon: NetworkIcon,
    title: "Network & internet",
    text: "No connection, slow Wi-Fi, LAN cables, network setup and access points.",
  },
  {
    icon: AppWindowIcon,
    title: "Software support",
    text: "Installing and updating programs, and help when an application misbehaves.",
  },
  {
    icon: UserCogIcon,
    title: "Account management",
    text: "School accounts, email setup and password recovery.",
  },
  {
    icon: PresentationIcon,
    title: "IT training",
    text: "Basic IT training and guidance for students, faculty and staff.",
  },
  {
    icon: ServerCogIcon,
    title: "System support",
    text: "Help with school systems, databases and learning platforms.",
  },
];

export function Services() {
  return (
    <section id="services" className="py-20">
      <div className="mx-auto max-w-6xl px-4">
        <SectionTitle eyebrow="What we do" title="Our services" sub="Here's what the MIS office can help you with." />
        <div data-stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s) => (
            <div
              key={s.title}
              className={`${CARD} group flex gap-4 p-6 transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_40px_-14px_rgba(16,24,40,0.22)]`}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
                <s.icon className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-base font-semibold text-foreground">{s.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Team({
  members,
}: {
  members: { id: number; name: string; position: string; photoPath: string | null }[];
}) {
  if (!members.length) return null;
  return (
    <section id="team" className="bg-card py-20">
      <div className="mx-auto max-w-6xl px-4">
        <SectionTitle eyebrow="Our team" title="The people behind MIServe" sub="Your requests go straight to them." />
        <div data-stagger className="flex flex-wrap justify-center gap-5">
          {members.map((m, i) => (
            <div
              key={m.id}
              className={`${CARD} group relative flex w-full flex-col items-center overflow-hidden px-6 pb-7 text-center transition-[translate,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_44px_-16px_rgba(33,20,112,0.35)] sm:w-[calc(50%-10px)] lg:w-[calc(25%-15px)]`}
            >
              {/* Colored band with a soft pattern; the photo overlaps it. */}
              <span
                aria-hidden
                className={`absolute inset-x-0 top-0 h-24 ${i % 2 ? "bg-linear-to-br from-brand-purple-400 to-brand-purple" : "bg-linear-to-br from-brand-purple to-brand-midnight"}`}
              >
                <span className="absolute -top-6 -right-6 size-24 rounded-full bg-white/10 transition-transform duration-500 group-hover:scale-125" />
                <span className="absolute top-8 -left-4 size-12 rounded-full bg-brand-gold/25" />
              </span>
              <span className="relative mt-10">
                {m.photoPath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/media/${m.photoPath}`}
                    alt={m.name}
                    className="size-24 rounded-full object-cover ring-4 ring-card transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="flex size-24 items-center justify-center rounded-full bg-brand-purple-soft text-2xl font-bold text-brand-purple ring-4 ring-card"
                  >
                    {initials(m.name)}
                  </span>
                )}
              </span>
              <p className="mt-4 text-base font-bold text-foreground">{m.name}</p>
              <p className="mt-2 rounded-full bg-brand-purple-soft px-3 py-1 text-xs font-semibold text-brand-purple">{m.position}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
