import { applyTranslations } from './config/editedTargets';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enTranslation from './locales/en/translation.json?raw';
import thTranslation from './locales/th/translation.json?raw';

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: applyTranslations(enTranslation, 'en') },
      th: { translation: applyTranslations(thTranslation, 'th') },
    },
    lng: 'th', // default language
    fallbackLng: 'th',
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
