import React from 'react';
import InviteAcceptPage from '@/components/invite/InviteAcceptPage';

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function InvitePage({ params }: PageProps) {
  const resolvedParams = await params;
  const token = resolvedParams.token;

  return <InviteAcceptPage token={token} />;
}