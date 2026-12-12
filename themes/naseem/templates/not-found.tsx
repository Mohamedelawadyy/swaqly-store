import { localizedHref, type TemplateProps } from '@souqly/core'
import { Button } from '../ui/button'
import { Container } from '../ui/container'

const words = {
  ar: { title: 'الصفحة دي مش موجودة', home: 'ارجع للرئيسية' },
  en: { title: 'This page doesn’t exist', home: 'Back to the home page' },
}

export function NotFoundTemplate({ locale }: TemplateProps) {
  const t = words[locale]
  return (
    <Container className="nsm:flex nsm:flex-col nsm:items-start nsm:gap-6 nsm:py-24">
      <h1 className="nsm:text-3xl nsm:font-bold">{t.title}</h1>
      <Button href={localizedHref(locale, '/')}>{t.home}</Button>
    </Container>
  )
}
