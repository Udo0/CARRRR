import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { changeAppLanguage } from '@/i18n'

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation()

  const isArabic = i18n.resolvedLanguage === 'ar'

  const targetLanguage = isArabic ? 'en' : 'ar'

  const buttonLabel = isArabic
    ? t('language.english')
    : t('language.arabic')

  const accessibilityLabel = isArabic
    ? t('language.switchToEnglish')
    : t('language.switchToArabic')

  function handleLanguageChange() {
    void changeAppLanguage(targetLanguage)
  }

  return (
    <button
      type="button"
      onClick={handleLanguageChange}
      aria-label={accessibilityLabel}
      title={accessibilityLabel}
      className="
        inline-flex
        min-h-11
        items-center
        justify-center
        gap-2
        rounded-lg
        border
        border-border
        bg-background
        px-3
        py-2
        text-sm
        font-medium
        text-foreground
        transition-colors
        hover:bg-accent
        hover:text-accent-foreground
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-ring
        disabled:opacity-50
      "
    >
      <Languages
        className="size-4 shrink-0"
        aria-hidden="true"
      />

      <span lang={targetLanguage}>
        {buttonLabel}
      </span>
    </button>
  )
}