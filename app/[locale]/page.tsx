/** @layer app / Page — app/[locale]/page.tsx */

import { getDictionary, type Locale } from '@/shared/i18n';
import { AskAi } from '@/widgets/ask-ai';
import { Hero } from '@/widgets/hero';
import { Philosophy } from '@/widgets/philosophy';
import { Projects } from '@/widgets/projects';
import { TechnicalExpertise } from '@/widgets/technical-expertise';
import { Work } from '@/widgets/work';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  const locale = localeParam as Locale;
  const dictionary = await getDictionary(locale);

  return (
    <main className="relative">
      <Hero content={dictionary.hero} locale={locale} />
      <TechnicalExpertise content={dictionary.expertise} />
      <Projects content={dictionary.projects} />
      <Work content={dictionary.work} />
      <AskAi
        content={dictionary.ask}
        contactContent={dictionary.contactModal}
        social={dictionary.footer.social}
        locale={locale}
      />
      <Philosophy content={dictionary.philosophy} />
    </main>
  );
}
