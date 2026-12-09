'use client';

import { useState, useTransition } from 'react';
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
import { deleteVerseFromSet } from '@/actions/deleteVerseFromSet';
import { removeUserVerse } from '@/actions/removeUserVerse';
import { RemoveVerseDialog } from '../RemoveVerseButton';

const VerseInSetMenu = ({
  verseSetVerseId,
  userVerseId,
}: {
  verseSetVerseId: number;
  userVerseId: number;
}) => {
  const [fromSet, setFromSet] = useState(false);
  const [fromVerses, setFromVerses] = useState(false);
  const [setError, setSetError] = useState<string>();
  const [verseError, setVerseError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const closeSet = () => {
    setSetError(undefined);
    setFromSet(false);
  };

  const closeVerse = () => {
    setVerseError(undefined);
    setFromVerses(false);
  };

  const handleRemoveFromSet = () => {
    setSetError(undefined);
    startTransition(async () => {
      const result = await deleteVerseFromSet({ verseSetVerseId });
      if ('error' in result) {
        setSetError(result.error);
        return;
      }
      closeSet();
    });
  };

  const handleRemoveVerse = () => {
    setVerseError(undefined);
    startTransition(async () => {
      const result = await removeUserVerse({ userVerseId });
      if ('error' in result) {
        setVerseError(result.error);
        return;
      }
      closeVerse();
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" aria-label="Verse actions">
            <EllipsisVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setFromSet(true)}>Remove from set</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setFromVerses(true)}>Remove verse</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog
        open={fromSet}
        onOpenChange={(next) => {
          if (!next) {
            closeSet();
            return;
          }
          setFromSet(true);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove from set</DialogTitle>
            <DialogDescription>This removes the verse from the set.</DialogDescription>
          </DialogHeader>
          <FormError message={setError} />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={closeSet} disabled={isPending}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleRemoveFromSet}
              disabled={isPending}
            >
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <RemoveVerseDialog
        open={fromVerses}
        error={verseError}
        isPending={isPending}
        onOpenChange={(next) => {
          if (!next) {
            closeVerse();
            return;
          }
          setFromVerses(true);
        }}
        onCancel={closeVerse}
        onConfirm={handleRemoveVerse}
      />
    </>
  );
};

export default VerseInSetMenu;
