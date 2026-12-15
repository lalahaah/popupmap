import { prisma } from '@/lib/prisma';
import PopupsClient from './PopupsClient';

export const dynamic = 'force-dynamic';

export default async function AdminPopupsPage({ searchParams }: { searchParams?: { edit?: string } }) {
  const initialPopups = await prisma.popup.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      brand: true,
      autoPublication: true,
      reviews: { orderBy: { createdAt: 'desc' } },
    },
  });

  return (
    <div className="min-h-screen bg-paper p-8">
      <div className="max-w-4xl mx-auto">
        <PopupsClient initialPopups={initialPopups} initialEditingId={searchParams?.edit ?? null} />
      </div>
    </div>
  );
}
