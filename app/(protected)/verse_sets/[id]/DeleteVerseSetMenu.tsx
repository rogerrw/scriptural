'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { EllipsisVertical } from 'lucide-react';
import { Button } from '@/component-library/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/component-library/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/component-library/dialog';
import { FormError } from '@/app/ui/formMessage';
import { deleteVerseSet } from '@/actions/deleteVerseSet';

const DeleteVerseSetMenu = ({ verseSetId }: { verseSetId: string }) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const closeDialog = () => {
    setError(undefined);
    setOpen(false);
  };

  const handleDelete = () => {
    setError(undefined);
    startTransition(async () => {
      const result = await deleteVerseSet({ verseSetId });
      if ('error' in result) {
        setError(result.error);
        return;
      }
      closeDialog();
      router.push('/verse_sets');
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" aria-label="Verse set actions">
            <EllipsisVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setOpen(true)}>Delete set</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            closeDialog();
            return;
          }
          setOpen(true);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete verse set</DialogTitle>
            <DialogDescription>
              This deletes the set. Your verses and reviews stay in All verses.
            </DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={closeDialog} disabled={isPending}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleDelete} disabled={isPending}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DeleteVerseSetMenu;
