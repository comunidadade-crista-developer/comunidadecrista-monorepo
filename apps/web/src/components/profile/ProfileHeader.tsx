import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';

export function ProfileHeader({ username }: { username: string }) {
  return (
    <Card className="flex flex-col items-center gap-3 py-6 text-center">
      <Avatar username={username} size="xl" />
      <div className="min-w-0 max-w-full">
        <h2 className="font-semibold break-all text-[length:var(--fs-xl)]">{username}</h2>
        <p className="text-[color:var(--color-text-muted)] text-[length:var(--fs-sm)]">Membro da comunidade</p>
      </div>
    </Card>
  );
}
