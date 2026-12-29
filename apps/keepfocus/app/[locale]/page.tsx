import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { routing } from "@switch-to-eu/i18n/routing";
import { createPageMetadata } from "@switch-to-eu/i18n/seo";
import { hasLocale, useTranslations } from "next-intl";
import { PomodoroTimer } from '../../components/pomodoro-timer';
import { TodoList } from '../../components/todo-list';
import { PomodoroSettingsProvider } from '../../hooks/use-pomodoro-settings';
import { TasksProvider } from '../../hooks/use-tasks';
import { Banner } from '@switch-to-eu/blocks/components/banner';
import { PageLayout } from '@switch-to-eu/blocks/components/page-layout';
import { Container } from '@switch-to-eu/blocks/components/container';

export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return createPageMetadata(parent, "", locale);
}

export default function HomePage() {
  const t = useTranslations('homepage');

  return (
    <TasksProvider>
      <PomodoroSettingsProvider>
        <PageLayout paddingTopMobile>
          <Container>
            <div className="mb-5 text-center sm:mb-6">
              <h1 className="text-balance font-heading [font-kerning:none] text-3xl uppercase text-tool-primary sm:text-4xl">
                {t('title')}
              </h1>
              <p className="mt-1 text-balance text-sm sm:text-base">{t('description')}</p>
            </div>

            <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
              <PomodoroTimer />
              <TodoList />
            </div>
          </Container>

          <Container noPaddingMobile>
            <Banner
              color="bg-tool-surface"
              shapes={[
                { shape: "spark", className: "-top-10 -right-10 size-44 [&>svg]:animate-none", opacity: 0.25 },
                { shape: "circle", className: "-bottom-16 -left-16 size-44 [&>svg]:animate-none", opacity: 0.2 },
              ]}
              contentClassName="mx-auto max-w-2xl text-tool-surface-foreground"
            >
              <h2 className="mb-6 text-balance font-heading text-3xl uppercase sm:text-4xl">
                {t('howItWorks.title')}
              </h2>
              <ol className="list-decimal space-y-3 ps-6 text-lg">
                <li>{t('howItWorks.focus')}</li>
                <li>{t('howItWorks.break')}</li>
                <li>{t('howItWorks.repeat')}</li>
              </ol>
              <p className="mt-6">{t('howItWorks.settings')}</p>
            </Banner>
          </Container>
        </PageLayout>
      </PomodoroSettingsProvider>
    </TasksProvider>
  );
}
