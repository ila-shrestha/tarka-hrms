import { MemberDetailPage } from "@/features/manager/TeamPages";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MemberDetailPage id={id}/>;
}