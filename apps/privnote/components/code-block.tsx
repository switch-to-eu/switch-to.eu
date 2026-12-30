import { CopyButton } from "@components/copy-button";

interface CodeBlockProps {
  name: string;
  copyLabel: string;
  copiedLabel: string;
  failedLabel: string;
  children: string;
}

export function CodeBlock({
  name,
  copyLabel,
  copiedLabel,
  failedLabel,
  children,
}: CodeBlockProps) {
  return (
    <div className="space-y-3">
      <pre
        // Keyboard users can only scroll a region that takes the focus.
        tabIndex={0}
        role="region"
        aria-label={name}
        className="overflow-x-auto rounded-2xl bg-gray-900 p-4 text-sm text-gray-100"
      >
        <code>{children}</code>
      </pre>
      <CopyButton
        variant="secondary"
        text={children}
        label={copyLabel}
        aria-label={`${copyLabel}: ${name}`}
        copiedLabel={copiedLabel}
        failedLabel={failedLabel}
      />
    </div>
  );
}
