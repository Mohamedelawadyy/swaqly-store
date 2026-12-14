import { Media } from './media'

interface GalleryProps {
  images: string[]
  name: string
  labels: { images: string; image: (n: number) => string }
}

/** Scroll-snap slides (no JS), with thumbnails linking to each slide on wide screens; the name's first letter when there are none. */
export function Gallery({ images, name, labels }: GalleryProps) {
  if (images.length === 0) {
    return (
      <div
        data-nsm-gallery-empty=""
        className="nsm:grid nsm:aspect-square nsm:place-items-center nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-brand-soft nsm:text-7xl nsm:shadow-card nsm:font-bold nsm:text-primary"
      >
        <span aria-hidden="true">{name.trim().charAt(0)}</span>
        <span className="nsm:sr-only">{name}</span>
      </div>
    )
  }
  return (
    <div className="nsm:flex nsm:flex-col nsm:gap-3">
      <div
        role="region"
        aria-label={labels.images}
        tabIndex={0}
        className="nsm:flex nsm:snap-x nsm:snap-mandatory nsm:overflow-x-auto nsm:rounded-theme-l nsm:border nsm:border-line/60 nsm:bg-surface nsm:shadow-card nsm:[scrollbar-width:none]"
      >
        {images.map((src, i) => (
          <div key={src + i} id={`nsm-img-${i}`} data-nsm-slide="" className="nsm:w-full nsm:shrink-0 nsm:snap-center">
            <Media src={src} alt={i === 0 ? name : labels.image(i + 1)} ratio="1/1" sizes="(min-width: 52rem) 50vw, 100vw" priority={i === 0} />
          </div>
        ))}
      </div>
      {images.length > 1 ? (
        <div className="nsm:hidden nsm:gap-2 nsm:nav:flex">
          {images.map((src, i) => (
            <a key={src + i} href={`#nsm-img-${i}`} aria-label={labels.image(i + 1)} className="nsm:w-20 nsm:overflow-hidden nsm:rounded-theme nsm:border nsm:border-line/60 nsm:shadow-soft nsm:transition nsm:hover:border-primary nsm:hover:shadow-card nsm:motion-safe:hover:-translate-y-0.5">
              <Media src={src} alt="" ratio="1/1" sizes="80px" />
            </a>
          ))}
        </div>
      ) : null}
    </div>
  )
}
