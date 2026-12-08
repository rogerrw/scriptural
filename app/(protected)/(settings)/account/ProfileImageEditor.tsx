'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';

import { updateProfileImage } from '@/actions/profileImage';
import { Button } from '@/component-library/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/component-library/dialog';
import { toast } from '@/component-library/toast/use-toast';
import { PROFILE_IMAGE_SIZE } from '@/lib/profileImage';

type Circle = { x: number; y: number; size: number };

const ProfileImageEditor = ({ onSaved }: { onSaved: (image: string) => void }) => {
  const router = useRouter();
  const { update } = useSession();
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [circle, setCircle] = useState<Circle | null>(null);
  const [saving, setSaving] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const dragging = useRef(false);

  const closePreview = () => {
    if (saving) {
      return;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setCircle(null);
    if (fileRef.current) {
      fileRef.current.value = '';
    }
  };

  const chooseFile = (file: File | undefined) => {
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast({ variant: 'error', description: 'Choose an image.' });
      if (fileRef.current) {
        fileRef.current.value = '';
      }
      return;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setCircle(null);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const placeCircle = () => {
    const image = imageRef.current;
    if (!image) {
      return;
    }
    const width = image.clientWidth;
    const height = image.clientHeight;
    if (width < 1 || height < 1) {
      return;
    }
    const size = Math.min(width, height, Math.round(Math.min(width, height) * 0.72));
    setCircle({
      x: (width - size) / 2,
      y: (height - size) / 2,
      size,
    });
  };

  const moveCircle = (event: PointerEvent<HTMLDivElement>) => {
    const image = imageRef.current;
    if (!image || !circle || !dragging.current) {
      return;
    }
    const bounds = image.getBoundingClientRect();
    const x = Math.min(
      Math.max(event.clientX - bounds.left - dragOffset.current.x, 0),
      bounds.width - circle.size,
    );
    const y = Math.min(
      Math.max(event.clientY - bounds.top - dragOffset.current.y, 0),
      bounds.height - circle.size,
    );
    setCircle({ ...circle, x, y });
  };

  const saveCrop = async () => {
    const image = imageRef.current;
    if (!image || !circle || saving) {
      return;
    }

    const bounds = image.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    canvas.width = PROFILE_IMAGE_SIZE;
    canvas.height = PROFILE_IMAGE_SIZE;
    const context = canvas.getContext('2d');
    if (!context || bounds.width < 1 || bounds.height < 1) {
      toast({ variant: 'error', description: 'That image could not be saved.' });
      return;
    }

    context.drawImage(
      image,
      (circle.x / bounds.width) * image.naturalWidth,
      (circle.y / bounds.height) * image.naturalHeight,
      (circle.size / bounds.width) * image.naturalWidth,
      (circle.size / bounds.height) * image.naturalHeight,
      0,
      0,
      PROFILE_IMAGE_SIZE,
      PROFILE_IMAGE_SIZE,
    );

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', 0.8);
    });
    if (!blob) {
      toast({ variant: 'error', description: 'That image could not be saved.' });
      return;
    }

    const formData = new FormData();
    formData.set('image', new File([blob], 'profile.jpg', { type: 'image/jpeg' }));
    setSaving(true);
    try {
      const result = await updateProfileImage(formData);
      if ('error' in result) {
        toast({ variant: 'error', description: result.error });
        return;
      }
      const nextSession = await update();
      if (!nextSession) {
        toast({ variant: 'error', description: 'That image could not be saved.' });
        return;
      }
      onSaved(result.image);
      router.refresh();
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setPreviewUrl(null);
      setCircle(null);
      if (fileRef.current) {
        fileRef.current.value = '';
      }
    } catch {
      toast({ variant: 'error', description: 'That image could not be saved.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Choose a profile image"
        onChange={(event) => chooseFile(event.currentTarget.files?.[0])}
      />
      <Button
        type="button"
        variant="link"
        className="h-11 px-3"
        onClick={() => fileRef.current?.click()}
      >
        Edit
      </Button>
      <Dialog open={previewUrl !== null} onOpenChange={(open) => !open && closePreview()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Crop profile image</DialogTitle>
            <DialogDescription>Drag the circle onto the part you want to show.</DialogDescription>
          </DialogHeader>
          {previewUrl ? (
            <div className="overflow-hidden">
              <div className="relative mx-auto w-fit max-w-full">
                {/* The crop source is a local file the person just picked. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imageRef}
                  src={previewUrl}
                  alt=""
                  draggable={false}
                  className="block max-h-[50vh] w-auto max-w-full"
                  onLoad={placeCircle}
                />
                {circle ? (
                  <div
                    role="button"
                    aria-label="Drag to choose the part of the image to show"
                    tabIndex={0}
                    className="absolute cursor-grab touch-none rounded-full border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)] active:cursor-grabbing"
                    style={{
                      left: circle.x,
                      top: circle.y,
                      width: circle.size,
                      height: circle.size,
                    }}
                    onPointerDown={(event) => {
                      const bounds = event.currentTarget.getBoundingClientRect();
                      dragOffset.current = {
                        x: event.clientX - bounds.left,
                        y: event.clientY - bounds.top,
                      };
                      dragging.current = true;
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={moveCircle}
                    onPointerUp={() => {
                      dragging.current = false;
                    }}
                    onPointerCancel={() => {
                      dragging.current = false;
                    }}
                  />
                ) : null}
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={closePreview}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saving || circle === null}
              onClick={() => void saveCrop()}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ProfileImageEditor;
