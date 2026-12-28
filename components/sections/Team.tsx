import Image from "next/image";
import { TEAM } from "@/lib/content";
import { Section } from "@/components/ui/Section";
import { FadeIn } from "@/components/ui/FadeIn";
import { Marked } from "@/components/ui/Marked";

/* Who runs the studio: two people, two titles, nothing else. A short coda to
   the founder chapter, so it drops the top padding and carries no eyebrow. */
export function Team() {
  return (
    <Section id="team" size="flush" className="pb-24 md:pb-36">
      <FadeIn>
        <h2 className="font-serif text-3xl leading-tight font-normal text-ink md:text-4xl">
          <Marked text={TEAM.title} />
        </h2>
      </FadeIn>
      <ul className="mt-8 grid gap-4 md:grid-cols-2 md:gap-6">
        {TEAM.people.map((p) => (
          <FadeIn as="li" key={p.name} className="flex overflow-hidden rounded-2xl border border-line bg-elevated">
            <div className="relative min-h-40 w-32 shrink-0 bg-elevated-2 sm:min-h-55 sm:w-44 lg:min-h-65 lg:w-52">
              <Image
                src={p.photo}
                alt={p.alt}
                fill
                sizes="(min-width: 1024px) 208px, (min-width: 640px) 176px, 128px"
                className="object-cover object-top"
              />
            </div>
            <div className="flex min-w-0 flex-col justify-center p-4 sm:p-6">
              <h3 className="font-serif text-xl leading-tight font-normal text-ink sm:text-2xl lg:text-3xl">{p.name}</h3>
              <p className="mt-2 font-sans text-sm font-semibold text-accent-text">{p.role}</p>
              <p className="mt-3 max-w-[34ch] font-sans text-sm leading-relaxed text-muted lg:text-base">{p.line}</p>
            </div>
          </FadeIn>
        ))}
      </ul>
    </Section>
  );
}
