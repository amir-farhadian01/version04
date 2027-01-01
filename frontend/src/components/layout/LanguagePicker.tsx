import { Globe } from 'lucide-react'
import { LANGUAGES, useLanguage, type Language } from '../../i18n'
import { useUiStore } from '../../store/uiStore.js'

/** Each language is written in itself, so that everybody finds their own. */
export function LanguagePicker({ onColor }: { onColor?: boolean }) {
  const { language, t } = useLanguage()
  const setLanguage = useUiStore((state) => state.setLanguage)
  return (
    <label className={`relative flex h-11 items-center gap-1.5 rounded-nh-btn px-2 text-sm font-bold focus-within:outline focus-within:outline-2 ${onColor ? 'text-white' : 'text-nh-text'}`}>
      <Globe size={20} aria-hidden="true" />
      <span aria-hidden="true" className="max-[374px]:hidden">{LANGUAGES[language].name}</span>
      <select aria-label={t('nav.language')} value={language} onChange={(event) => setLanguage(event.target.value as Language)}
        className="absolute inset-0 h-full w-full cursor-pointer text-base text-black opacity-0">
        {(Object.keys(LANGUAGES) as Language[]).map((key) => <option key={key} value={key} lang={key}>{LANGUAGES[key].name}</option>)}
      </select>
    </label>
  )
}
