"use client"

import * as React from "react"

/** The options of the sonner Toaster that we set here. */
interface SonnerToasterProps {
  theme?: "light"
  position?: "top-center"
  duration?: number
  closeButton?: boolean
  offset?: { top: number }
  mobileOffset?: { top: number }
  containerAriaLabel?: string
  toastOptions?: {
    closeButtonAriaLabel?: string
    actionButtonStyle?: React.CSSProperties
  }
  style?: React.CSSProperties
}

/**
 * Toast container for the tool apps. An app passes the `Toaster` of its own
 * `sonner` dependency, so that `toast()` and the container share one copy.
 * Toasts show under the header: the bottom edge has the Feedback button and,
 * on phones, the main action of a form.
 */
function Toaster({
  sonner: Sonner,
  label,
  closeLabel,
}: {
  sonner: React.ComponentType<SonnerToasterProps>
  /** Accessible name of the toast region */
  label: string
  closeLabel: string
}) {
  return (
    <Sonner
      theme="light"
      position="top-center"
      duration={6000}
      closeButton
      offset={{ top: 80 }}
      mobileOffset={{ top: 76 }}
      containerAriaLabel={label}
      toastOptions={{
        closeButtonAriaLabel: closeLabel,
        actionButtonStyle: {
          background: "var(--tool-primary)",
          color: "var(--tool-primary-foreground)",
          borderRadius: "9999px",
          height: "2rem",
          paddingInline: "0.875rem",
        },
      }}
      style={
        {
          "--normal-bg": "#ffffff",
          "--normal-text": "#1a1a1a",
          "--normal-border": "rgb(0 0 0 / 0.1)",
          "--border-radius": "1rem",
          fontFamily: "var(--font-hanken-grotesk)",
        } as React.CSSProperties
      }
    />
  )
}

export { Toaster }
