import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Flag, MoreHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import { DeletePostDialog } from "./DeletePostDialog";
import { ReportPostDialog } from "./ReportPostDialog";
import type { Post } from "@/lib/api/posts";
import { useReportPost } from "@/lib/hooks/mutations/useReportPost";

export interface PostMenuProps {
  post: Post;
  onDelete?: () => void;
}

export function PostMenu({ post, onDelete }: PostMenuProps) {
  const { isMine, viewerReportStatus, reportPending } = post;
  const submitReport = useReportPost(post);
  const [reportMode, setReportMode] = useState<"report" | "withdraw" | null>(
    null,
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  if (isMine && !onDelete) return null;
  const withdraw = viewerReportStatus === "open";
  const canReport = viewerReportStatus === null && post.status === "published";

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="Menu da partilha"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)] text-[color:var(--color-text-muted)]"
          >
            <MoreHorizontal size={16} aria-hidden />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={4}
            className="min-w-[10rem] rounded-[var(--radius-md)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-[var(--shadow-md)] p-1 animate-fade-in z-50"
          >
            {isMine ? (
              <DropdownMenu.Item
                onSelect={() => setConfirmOpen(true)}
                className="flex items-center gap-2 min-h-11 px-3 py-2 rounded-[var(--radius-sm)] text-[length:var(--fs-sm)] text-[color:var(--color-danger)] cursor-pointer outline-none focus:bg-[color:var(--color-surface-2)]"
              >
                <Trash2 size={14} aria-hidden />
                Apagar
              </DropdownMenu.Item>
            ) : (
              <DropdownMenu.Item
                disabled={reportPending || (!withdraw && !canReport)}
                onSelect={() => setReportMode(withdraw ? "withdraw" : "report")}
                className="flex items-center gap-2 min-h-11 px-3 py-2 rounded-[var(--radius-sm)] text-[length:var(--fs-sm)] cursor-pointer outline-none focus:bg-[color:var(--color-surface-2)] data-[disabled]:opacity-60"
              >
                <Flag size={14} aria-hidden />
                {reportPending
                  ? "Denúncia a sincronizar"
                  : withdraw
                    ? "Cancelar denúncia"
                    : canReport
                      ? "Denunciar"
                      : viewerReportStatus === "withdrawn"
                        ? "Denúncia retirada"
                        : viewerReportStatus
                          ? "Denúncia encerrada"
                          : "Denúncia indisponível"}
              </DropdownMenu.Item>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {reportMode && (
        <ReportPostDialog
          withdraw={reportMode === "withdraw"}
          onOpenChange={(open) => {
            if (!open) setReportMode(null);
          }}
          onConfirm={submitReport}
        />
      )}
      {isMine && (
        <DeletePostDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          onConfirm={() => {
            if (!confirmOpen) return;
            setConfirmOpen(false);
            onDelete?.();
          }}
        />
      )}
    </>
  );
}
