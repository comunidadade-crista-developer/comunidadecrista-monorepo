import { useState } from "react";
import { Button } from "@/components/Button";
import { useOnline } from "@/lib/hooks/useOnline";
import { ChangeUsernameDialog } from "./ChangeUsernameDialog";
import { Avatar } from "@/components/Avatar";
import { Card } from "@/components/Card";

export function ProfileHeader({
  username,
  ownerId,
  isAdmin = false,
}: {
  username: string;
  ownerId: string;
  isAdmin?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const online = useOnline();
  return (
    <Card className="flex flex-col items-center gap-3 py-6 text-center">
      <div aria-hidden="true">
        <Avatar username={username} size="xl" />
      </div>
      <div className="min-w-0 max-w-full">
        <h2 className="font-semibold break-all text-[length:var(--fs-xl)]">
          {username}
        </h2>
        <p className="text-[color:var(--color-text-muted)] text-[length:var(--fs-sm)]">
          {isAdmin && online ? "Administrador" : "Membro da comunidade"}
        </p>
      </div>
      <Button
        variant="secondary"
        disabled={!online}
        onClick={() => setEditing(true)}
      >
        Alterar nome de utilizador
      </Button>
      {!online && (
        <p className="text-sm text-[color:var(--color-text-muted)]">
          Alterar o nome requer ligação à internet.
        </p>
      )}
      {editing && (
        <ChangeUsernameDialog
          ownerId={ownerId}
          currentUsername={username}
          onClose={() => setEditing(false)}
        />
      )}
    </Card>
  );
}
