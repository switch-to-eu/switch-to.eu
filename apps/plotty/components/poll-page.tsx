/** Width and spacing of the create, poll and admin pages. On phones the cards run edge to edge. */
export function PollPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8 sm:px-6 sm:py-8">
      {children}
    </div>
  );
}
