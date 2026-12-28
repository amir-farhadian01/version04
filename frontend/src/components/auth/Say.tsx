import { Fragment, type ReactNode } from 'react'
import { useLanguage, type WordKey } from '../../i18n'

/** A sentence with links or names inside it. Each language puts them where they belong. */
export function Say({ text, ...parts }: { text: WordKey } & Record<string, ReactNode>) {
  const { t } = useLanguage()
  const keep = Object.fromEntries(Object.keys(parts).map((name) => [name, `{${name}}`]))
  return <>{t(text, keep).split(/(\{\w+\})/).map((piece, index) => <Fragment key={index}>{/^\{\w+\}$/.test(piece) ? parts[piece.slice(1, -1)] : piece}</Fragment>)}</>
}
