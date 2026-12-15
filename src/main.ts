import { createApp } from 'vue'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'

import App from './App.vue'
import router from './router'
import { useThemeStore, useAccessibilityStore, useNotificationStore } from './stores'
import { STORAGE_KEYS } from './constants'
import { migrateQuizCatalogue, migrateThemeStorage } from './utils/theme'
import { migrateQuestionTypes, migrateSessionQuestionTypes } from './utils/quiz-migration'
import { setStorageErrorHandler } from './utils/persistence'

// Import styles: the cascade order comes first (index.html), then the theme
// package, then the application's brand layer.
import '@infinitylib/infinity-theme'
import './css/brand.css'
import './css/itheme/index.css'
import './css/layout/index.css'
import './css/common/index.css'
import './css/quiz/index.css'
import './css/views/index.css'

/**
 * Rewrite the payloads written by older builds before any store rehydrates
 * them: a theme is now a mode and an accent, and a question names its type.
 * Idempotent, and silent when storage is unavailable.
 */
function migrateStoredPayloads() {
  if (typeof localStorage === 'undefined') return

  try {
    localStorage.setItem(
      STORAGE_KEYS.theme,
      migrateThemeStorage(localStorage.getItem(STORAGE_KEYS.theme)),
    )
    const catalogue = migrateQuizCatalogue(localStorage.getItem(STORAGE_KEYS.quizzes))
    if (catalogue !== null) localStorage.setItem(STORAGE_KEYS.quizzes, catalogue)

    const typedCatalogue = migrateQuestionTypes(localStorage.getItem(STORAGE_KEYS.quizzes))
    if (typedCatalogue !== null) localStorage.setItem(STORAGE_KEYS.quizzes, typedCatalogue)

    const session = migrateSessionQuestionTypes(localStorage.getItem(STORAGE_KEYS.session))
    if (session !== null) localStorage.setItem(STORAGE_KEYS.session, session)
  } catch {
    // Storage can be denied (private mode) or full: the app runs on defaults.
  }
}

migrateStoredPayloads()

const app = createApp(App)
const pinia = createPinia()

pinia.use(piniaPluginPersistedstate)

app.use(pinia)
app.use(router)

// A full or denied storage must be visible, not silently swallowed.
setStorageErrorHandler(() => {
  useNotificationStore().addNotification(
    'Storage is full; the last change may not be saved.',
    'error',
  )
})

useThemeStore().rehydrate()
useAccessibilityStore().rehydrate()

app.mount('#app')
