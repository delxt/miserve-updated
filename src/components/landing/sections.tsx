import {
  AppWindowIcon,
  MonitorIcon,
  NetworkIcon,
  PresentationIcon,
  ServerCogIcon,
  UserCogIcon,
} from "lucide-react";
import { initials } from "@/lib/format";
import { CardSlider } from "./card-slider";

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
        <CardSlider label="MIS team">
          {members.map((m) => {
            // "Director, Management Information System" → role "Director", unit below it.
            const [role, ...rest] = m.position.split(",");
            const unit = rest.join(",").trim();
            return (
              <article
                key={m.id}
                className={`${CARD} group relative flex w-full flex-col items-center overflow-hidden rounded-2xl px-6 pb-8 text-center transition-[translate,box-shadow] duration-300 hover:-translate-y-1.5 hover:shadow-[0_22px_48px_-18px_rgba(33,20,112,0.4)]`}
              >
                {/* Band with a dotted pattern and a gold edge; the photo overlaps it. */}
                <span aria-hidden className="absolute inset-x-0 top-0 h-28 overflow-hidden bg-linear-to-br from-brand-purple via-brand-purple to-brand-midnight">
                  <span className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.18)_1px,transparent_1px)] [background-size:14px_14px]" />
                  <span className="absolute -top-10 -right-10 size-32 rounded-full bg-brand-purple-400/40 transition-transform duration-500 group-hover:scale-125" />
                  <span className="absolute inset-x-0 bottom-0 h-1 bg-brand-gold" />
                </span>
                <span className="relative mt-12 rounded-full bg-linear-to-br from-brand-gold to-brand-purple-400 p-1 shadow-lg transition-transform duration-300 group-hover:scale-105">
                  {m.photoPath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/media/${m.photoPath}`} alt={m.name} className="size-28 rounded-full object-cover ring-4 ring-card" />
                  ) : (
                    <span
                      aria-hidden
                      className="flex size-28 items-center justify-center rounded-full bg-brand-purple-soft text-3xl font-bold text-brand-purple ring-4 ring-card"
                    >
                      {initials(m.name)}
                    </span>
                  )}
                </span>
                <h3 className="mt-5 text-lg font-extrabold text-foreground">{m.name}</h3>
                <p className="mt-1 text-sm font-bold tracking-wide text-brand-purple-400 uppercase">{role.trim()}</p>
                {unit && <p className="mt-1 text-sm text-muted-foreground">{unit}</p>}
                <span aria-hidden className="absolute bottom-0 left-1/2 h-1 w-0 -translate-x-1/2 rounded-full bg-brand-gold transition-all duration-300 group-hover:w-2/3" />
              </article>
            );
          })}
        </CardSlider>
      </div>
    </section>
  );
}
