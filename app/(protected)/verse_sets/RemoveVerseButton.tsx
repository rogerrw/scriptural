'use client';

import { useState, useTransition } from 'react';
import { TrashIcon } from 'lucide-react';
import { Button } from '@/component-library/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/component-library/dialog';
import { FormError } from '@/app/ui/formMessage';
import { removeUserVerse } from '@/actions/removeUserVerse';

const RemoveVerseButton = ({ userVerseId }: { userVerseId: number }) => {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const closeDialog = () => {
    setError(undefined);
    setOpen(false);
  };

  const handleRemove = () => {
    setError(undefined);
    startTransition(async () => {
      const result = await removeUserVerse({ userVerseId });
      if ('error' in result) {
        setError(result.error);
        return;
      }
      closeDialog();
    });
  };

  return (
    <>
      <Button type="button" variant="ghost" aria-label="Remove verse" onClick={() => setOpen(true)}>
        <TrashIcon />
      </Button>
      <RemoveVerseDialog
        open={open}
        error={error}
        isPending={isPending}
        onOpenChange={(next) => {
          if (!next) {
            closeDialog();
            return;
          }
          setOpen(true);
        }}
        onCancel={closeDialog}
        onConfirm={handleRemove}
      />
    </>
  );
};

export function RemoveVerseDialog({
  open,
  error,
  isPending,
  onOpenChange,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  error?: string;
  isPending: boolean;
  onOpenChange: (open: boolean) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove verse</DialogTitle>
          <DialogDescription>
            This removes the verse from your verses. Your reviews stay, and adding the verse again
            brings them back.
          </DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={isPending}>
            Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default RemoveVerseButton;
