import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import { en } from './en'
import { ar } from './ar'

export type AppLanguage = 'en' | 'ar'

const LANGUAGE_STORAGE_KEY = 'carrr.language'

const DEFAULT_LANGUAGE: AppLanguage = 'en'

export function getSavedLanguage(): AppLanguage {
  try {
    const savedLanguage = localStorage.getItem(
      LANGUAGE_STORAGE_KEY,
    )

    return savedLanguage === 'ar' ? 'ar' : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

export function getLanguageDirection(
  language: AppLanguage,
): 'rtl' | 'ltr' {
  return language === 'ar' ? 'rtl' : 'ltr'
}

function applyDocumentLanguage(language: AppLanguage) {
  document.documentElement.lang = language
  document.documentElement.dir = getLanguageDirection(language)
}

function saveLanguage(language: AppLanguage) {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Language switching remains available without storage.
  }
}

const initialLanguage = getSavedLanguage()

applyDocumentLanguage(initialLanguage)

void i18n.use(initReactI18next).init({
  resources: {
    en: {
      translation: en,
    },
    ar: {
      translation: ar,
    },
  },

  lng: initialLanguage,

  fallbackLng: DEFAULT_LANGUAGE,

  supportedLngs: ['en', 'ar'],

  interpolation: {
    escapeValue: false,
  },

  react: {
    useSuspense: false,
  },
})

i18n.on('languageChanged', (language) => {
  const selectedLanguage: AppLanguage =
    language === 'ar' ? 'ar' : 'en'

  applyDocumentLanguage(selectedLanguage)
  saveLanguage(selectedLanguage)
})

export async function changeAppLanguage(
  language: AppLanguage,
): Promise<void> {
  await i18n.changeLanguage(language)
}

export default i18n