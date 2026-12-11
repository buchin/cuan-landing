import { useState, type ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'
import { CodeBlock } from '../../features/docs/CodeBlock'

export type OsId = 'windows' | 'macos' | 'linux'

export interface OsVariant {
  os: OsId
  label: string
  /** Short prerequisite / step-1 line shown above the command. */
  step?: string
  stepEn?: string
  /** Docs only: markdown body rendered through the caller's renderer. */
  text?: string
  textEn?: string
  code: string
  codeLang?: string
  note?: string
  noteEn?: string
  prompt?: string
}

interface OsInstallTabsProps {
  variants: OsVariant[]
  /** Defaults to Linux, matching the landing Quick Install. */
  defaultOs?: OsId
  ariaLabel: string
  layout?: 'hero' | 'docs'
  language?: 'id' | 'en'
  renderMarkdown?: (text?: string | null) => ReactNode
  copyLabel?: string
  copiedLabel?: string
}

async function copyText(text: string) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
  } else {
    const textArea = document.createElement('textarea')
    textArea.value = text
    textArea.style.position = 'fixed'
    textArea.style.opacity = '0'
    document.body.appendChild(textArea)
    textArea.focus()
    textArea.select()
    document.execCommand('copy')
    document.body.removeChild(textArea)
  }
}

export function OsInstallTabs({
  variants,
  defaultOs = 'linux',
  ariaLabel,
  layout = 'hero',
  language = 'id',
  renderMarkdown,
  copyLabel = 'Salin',
  copiedLabel = 'Tersalin!',
}: OsInstallTabsProps) {
  const [selectedOs, setSelectedOs] = useState<OsId>(defaultOs)
  const [copied, setCopied] = useState(false)
  const idBase = ariaLabel.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()
  const active = variants.find((v) => v.os === selectedOs) ?? variants[0]

  const handleCopy = async () => {
    try {
      await copyText(active.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback handled in copyText; ignore clipboard errors.
    }
  }

  return (
    <div className={layout === 'docs' ? 'space-y-3' : 'space-y-2.5 text-left'}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="grid w-full grid-cols-3 gap-1 rounded-lg border border-border/60 bg-muted/40 p-1"
      >
        {variants.map((variant) => {
          const isActive = variant.os === active.os
          return (
            <button
              key={variant.os}
              type="button"
              role="tab"
              id={`${idBase}-tab-${variant.os}`}
              aria-selected={isActive}
              aria-controls={`${idBase}-panel-${variant.os}`}
              onClick={() => {
                setSelectedOs(variant.os)
                setCopied(false)
              }}
              className={`min-h-[36px] min-w-0 truncate rounded-md px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-card text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {variant.label}
            </button>
          )
        })}
      </div>

      <div
        role="tabpanel"
        id={`${idBase}-panel-${active.os}`}
        aria-labelledby={`${idBase}-tab-${active.os}`}
        className={layout === 'docs' ? 'space-y-3' : 'space-y-2.5'}
      >
        {(active.step || active.stepEn) && (
          <p className={`text-xs leading-relaxed text-muted-foreground ${layout === 'hero' ? 'min-h-[52px] sm:min-h-[20px]' : ''}`}>
            {language === 'en' && active.stepEn ? active.stepEn : active.step}
          </p>
        )}

        {layout === 'docs' && (active.text || active.textEn) && (
          <div className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
            {renderMarkdown ? renderMarkdown(language === 'en' ? active.textEn : active.text) : <p>{language === 'en' ? active.textEn : active.text}</p>}
          </div>
        )}

        {layout === 'hero' ? (
          <div className="group relative flex items-center justify-between rounded-xl border border-border/80 bg-card p-1.5 sm:p-2 shadow-xs transition-colors hover:border-border">
            <div className="flex items-center gap-2 min-w-0 flex-1 px-2.5 py-1 overflow-x-auto scrollbar-none">
              <span className="font-mono text-xs sm:text-sm font-semibold text-muted-foreground/60 select-none">
                {active.prompt ?? '$'}
              </span>
              <code className="font-mono text-xs sm:text-sm font-medium text-foreground whitespace-nowrap select-all">
                {active.code}
              </code>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              aria-label={copied ? copiedLabel : copyLabel}
              className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                copied
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-2xs'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                  <span>{copiedLabel}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 stroke-[2]" />
                  <span>{copyLabel}</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <CodeBlock code={active.code} language={active.codeLang ?? (active.os === 'windows' ? 'powershell' : 'bash')} />
        )}

        {layout === 'docs' && (active.note || active.noteEn) && (
          <div className="rounded-xl border border-border/50 bg-muted/20 px-4 py-3 sm:py-3.5 text-xs sm:text-[13.5px] text-muted-foreground leading-relaxed">
            {renderMarkdown ? renderMarkdown(language === 'en' ? active.noteEn : active.note) : <p>{language === 'en' ? active.noteEn : active.note}</p>}
          </div>
        )}
      </div>
    </div>
  )
}
