interface SectionHeaderProps {
  id: string
  title: string
  eyebrow?: string | null
  link?: { href: string; label: string } | null
}

export function SectionHeader({ id, title, eyebrow, link }: SectionHeaderProps) {
  return (
    <div className="nsm:mb-5 nsm:flex nsm:items-end nsm:justify-between nsm:gap-4">
      <div>
        {eyebrow ? <div className="nsm:text-sm nsm:font-bold nsm:text-accent-text">{eyebrow}</div> : null}
        <h2 id={id} className="nsm:text-[26px] nsm:font-bold nsm:leading-tight nsm:md:text-3xl">
          {title}
        </h2>
      </div>
      {link ? (
        <a href={link.href} className="nsm:shrink-0 nsm:font-medium nsm:text-primary nsm:hover:underline">
          {link.label}
        </a>
      ) : null}
    </div>
  )
}
