import {
  AppWindowIcon,
  MailIcon,
  MonitorIcon,
  NetworkIcon,
  PresentationIcon,
  ServerCogIcon,
  UserCogIcon,
} from "lucide-react";
import { initials } from "@/lib/format";

export function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div data-reveal className="mx-auto mb-10 max-w-2xl text-center">
      <h2 className="text-3xl font-extrabold tracking-tight text-ink">{title}</h2>
      {sub && <p className="mt-3 text-muted-foreground">{sub}</p>}
    </div>
  );
}

const SERVICES = [
  {
    icon: MonitorIcon,
    title: "Hardware Support",
    text: "Computer repairs, maintenance, and hardware troubleshooting services for optimal performance.",
  },
  {
    icon: NetworkIcon,
    title: "Network Services",
    text: "Internet connectivity issues, network setup, and wifi troubleshooting assistance.",
  },
  {
    icon: AppWindowIcon,
    title: "Software Support",
    text: "Software installation, updates, and technical assistance for various applications.",
  },
  {
    icon: UserCogIcon,
    title: "Account Management",
    text: "Help with school accounts, email setup, and password recovery services.",
  },
  {
    icon: PresentationIcon,
    title: "IT Training",
    text: "Basic IT training and guidance for students, faculty, and staff members.",
  },
  {
    icon: ServerCogIcon,
    title: "System Support",
    text: "Support for school systems, databases, and educational platforms.",
  },
];

export function Services() {
  return (
    <section id="services" className="bg-white py-20">
      <div className="mx-auto max-w-6xl px-4">
        <SectionTitle title="Our Services" sub="What the MIS office can help you with." />
        <div data-stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s) => (
            <div
              key={s.title}
              className="group flex flex-col items-center rounded-xl border border-zinc-100 bg-white p-7 text-center shadow-sm transition-[translate,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-brand-300 hover:shadow-lg hover:shadow-brand-500/10"
            >
              <span className="flex size-14 items-center justify-center rounded-full bg-brand-800 text-white transition-transform duration-300 group-hover:scale-110">
                <s.icon className="size-6" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-ink">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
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
    <section id="team" className="bg-brand-50/40 py-20">
      <div className="mx-auto max-w-6xl px-4">
        <SectionTitle title="Our Team" sub="The people behind MIS support at BISU Candijay." />
        <div data-stagger className="flex flex-wrap justify-center gap-6">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex w-full flex-col items-center rounded-xl bg-white p-7 text-center shadow-sm transition-shadow hover:shadow-lg sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)]"
            >
              {m.photoPath ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/media/${m.photoPath}`}
                  alt={m.name}
                  className="size-24 rounded-full border-4 border-brand-300 object-cover"
                />
              ) : (
                <span
                  aria-hidden
                  className="flex size-24 items-center justify-center rounded-full border-4 border-brand-300 bg-linear-to-br from-brand-100 to-white text-2xl font-bold text-brand-700"
                >
                  {initials(m.name)}
                </span>
              )}
              <p className="mt-5 text-lg font-extrabold text-ink uppercase">{m.name}</p>
              <p className="mt-1 text-sm font-medium text-brand-600">{m.position}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Assistance({ email }: { email: string }) {
  return (
    <section className="bg-white pb-20">
      <div
        data-reveal
        className="mx-auto flex max-w-3xl flex-col items-center gap-4 rounded-2xl bg-linear-to-br from-brand-800 to-brand-600 px-6 py-10 text-center text-white shadow-xl shadow-brand-700/20"
      >
        <MailIcon className="size-8" />
        <h2 className="text-2xl font-bold">Need Immediate Assistance?</h2>
        <p className="text-white">
          You can also reach us directly at{" "}
          <a href={`mailto:${email}`} className="font-semibold underline underline-offset-4">
            {email}
          </a>
          .
        </p>
      </div>
    </section>
  );
}
