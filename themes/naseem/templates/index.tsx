import { resolveSections, type TemplateProps } from '@souqly/core'
import { sections } from '../sections'

/** Any page whose document is a list of sections: home, and free pages later. */
export function IndexTemplate({ render, store, locale }: TemplateProps) {
  const resolved = resolveSections({ key: render.theme.key, sections }, render.document)
  return (
    <>
      {resolved.map(({ section, Component }) => (
        <Component key={section.id} section={section} data={render.data} media={render.data.media} store={store} locale={locale} />
      ))}
    </>
  )
}
