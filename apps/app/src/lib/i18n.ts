import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { setLang, type Lang } from '@gym/core';
import de from '@/locales/de';
import en from '@/locales/en';
import { deviceLang, readLocal } from './local';

/** Language is chosen once at start (device setting or your choice); changing it reloads the app. */
export const LANG: Lang = readLocal().lang ?? deviceLang();
setLang(LANG);

void i18n.use(initReactI18next).init({
  resources: { de: { translation: de }, en: { translation: en } },
  lng: LANG,
  fallbackLng: 'de',
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** For code outside components */
export const t = i18n.t.bind(i18n);
export default i18n;
