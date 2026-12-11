import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { appName } from '@/config/app';
import { getLocale } from 'next-intl/server';

// Renders docs/CHANGELOG.md (kept dependency-free: headings, bullets, paragraphs).
export default async function ChangelogPage() {
  const t = await getTranslations('common');
  const locale = await getLocale();
  const raw = await readFile(join(process.cwd(), 'docs', 'CHANGELOG.md'), 'utf8');
  const lines = raw.split('\n');
  return <main className="mx-auto max-w-3xl px-4 py-8">
    <PageHeader title={t('changelog')} description={appName(locale)} />
    <Card className="mt-4 space-y-4">
      {lines.map((line, index) => {
        if (line.startsWith('# ')) return <h2 key={index} className="text-2xl font-bold">{line.slice(2)}</h2>;
        if (line.startsWith('## ')) return <h3 key={index} className="pt-2 text-xl font-bold">{line.slice(3)}</h3>;
        if (line.startsWith('- ')) return <p key={index} className="ms-4 list-item">• {line.slice(2)}</p>;
        if (!line.trim()) return null;
        return <p key={index}>{line}</p>;
      })}
    </Card>
  </main>;
}
