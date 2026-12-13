import { lazy, type ComponentType, type SVGProps } from 'react'
import type { Runner } from '../runtime/types'
import { languages, languageIds, type LanguageId } from './metadata'

export type { LanguageId }

export interface LanguageSupport {
  extension: string
  keywords?: string
  snippets?: Record<string, string>
  members?: Record<string, string>
  loadRunner: () => Promise<Runner>
}

function language(
  icon: () => Promise<{ default: ComponentType<SVGProps<SVGSVGElement>> }>,
  load: () => Promise<{ default: LanguageSupport }>,
) {
  return { Icon: lazy(icon), load }
}

// Opening the menu must never initialize an editor language or a runtime.
const modules = {
  cpp: language(
    () => import('~icons/devicon/cplusplus'),
    () => import('./cpp'),
  ),
  c: language(
    () => import('~icons/devicon/c'),
    () => import('./c'),
  ),
  csharp: language(
    () => import('~icons/devicon/csharp'),
    () => import('./csharp'),
  ),
  go: language(
    () => import('~icons/devicon/go'),
    () => import('./go'),
  ),
  java: language(
    () => import('~icons/devicon/java'),
    () => import('./java'),
  ),
  javascript: language(
    () => import('~icons/devicon/javascript'),
    () => import('./javascript'),
  ),
  kotlin: language(
    () => import('~icons/devicon/kotlin'),
    () => import('./kotlin'),
  ),
  lua: language(
    () => import('~icons/devicon/lua'),
    () => import('./lua'),
  ),
  php: language(
    () => import('~icons/devicon/php'),
    () => import('./php'),
  ),
  python: language(
    () => import('~icons/devicon/python'),
    () => import('./python'),
  ),
  ruby: language(
    () => import('~icons/devicon/ruby'),
    () => import('./ruby'),
  ),
  rust: language(
    () => import('~icons/devicon/rust'),
    () => import('./rust'),
  ),
  swift: language(
    () => import('~icons/devicon/swift'),
    () => import('./swift'),
  ),
  typescript: language(
    () => import('~icons/devicon/typescript'),
    () => import('./typescript'),
  ),
} satisfies Record<LanguageId, ReturnType<typeof language>>

export const catalog = languageIds.map((id) => ({ id, ...languages[id], ...modules[id] }))
export type Language = (typeof catalog)[number]
export const getLanguage = (id: string) => catalog.find((language) => language.id === id) ?? catalog[0]
