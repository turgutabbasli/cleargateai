import App from '@/components/App';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { demo } = await searchParams;
  return <App demo={demo === '1'} />;
}
