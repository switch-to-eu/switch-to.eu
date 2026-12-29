interface QuestionHeadingProps {
  text: string;
  /** For a screen that the whole room reads */
  isLarge?: boolean;
}

/** The question itself. In the body font, because capitals make a long text hard to read
 * (`font-bold` on a heading forces the heading font). */
export function QuestionHeading({ text, isLarge }: QuestionHeadingProps) {
  return (
    <h1
      className={`font-sans font-extrabold wrap-anywhere hyphens-auto text-balance ${
        isLarge ? "text-3xl leading-tight sm:text-5xl" : "text-2xl leading-snug sm:text-4xl"
      }`}
    >
      {text}
    </h1>
  );
}
