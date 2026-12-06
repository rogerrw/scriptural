'use client';
import React, { useTransition, useState } from 'react';
import { z } from 'zod';
import { useForm, useWatch } from 'react-hook-form';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/component-library/button';
import { VERSE_SET_NAME_MAX_LENGTH, VerseSetSchema } from '@/app/(protected)/verse_sets/schema';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/component-library/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel } from '@/component-library/form';
import { Input } from '@/component-library/input';
import { createVerseSet } from '@/actions/createVerseSet';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

const CreateVerseSetDialog = () => {
  const session = useSession();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const form = useForm<z.infer<typeof VerseSetSchema>>({
    defaultValues: {
      userId: session.data?.user?.id,
      name: '',
    },
  });
  const setName = useWatch({ control: form.control, name: 'name' });

  const handleSubmit = (values: z.infer<typeof VerseSetSchema>) => {
    startTransition(() => {
      createVerseSet(values).then((data) => {
        if (data?.error) {
          // TODO: Add error toast`
        }
        if (data?.success) {
          router.push(`/verse_sets/${data?.verseSet.id}`);
          router.refresh();
        }
      });
    });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost">
          <PlusIcon className="h-4 w-4" />
        </Button>
      </DialogTrigger>

      <DialogContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <DialogHeader>
              <DialogTitle>Create set</DialogTitle>
              <DialogDescription>Give a name to your new set.</DialogDescription>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => {
                  return (
                    <FormItem>
                      <FormLabel>Set name</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          disabled={isPending}
                          id="name"
                          maxLength={VERSE_SET_NAME_MAX_LENGTH}
                          onChange={(event) => {
                            field.onChange(event.target.value.slice(0, VERSE_SET_NAME_MAX_LENGTH));
                          }}
                        />
                      </FormControl>
                      <p className="text-right text-sm text-muted-foreground">
                        {field.value.length} / {VERSE_SET_NAME_MAX_LENGTH}
                      </p>
                    </FormItem>
                  );
                }}
              />
            </DialogHeader>
            <DialogFooter>
              <Button type="submit" disabled={!setName} className="mt-4">
                Submit
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default CreateVerseSetDialog;
