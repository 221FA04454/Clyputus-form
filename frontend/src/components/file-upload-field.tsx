'use client';

import type { Control } from 'react-hook-form';
import { useController } from 'react-hook-form';
import Image from 'next/image';

import { Button } from '@/components/ui/button';
import { FormControl, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { type ImagePlaceholder } from '@/lib/placeholder-images';

import { ImageIcon, Trash2, UploadCloud } from 'lucide-react';
import type { ApplicationFormValues } from '@/app/form-schema';
import { useMemo } from 'react';

type FileUploadFieldProps = {
  control: Control<ApplicationFormValues>;
  name: "candidatePhoto" | "panCard" | "headerLogo";
  label: string;
  placeholderImage?: ImagePlaceholder;
  width?: number;
  height?: number;
};

export function FileUploadField({ control, name, label, placeholderImage, width, height }: FileUploadFieldProps) {
  const { field } = useController({ name, control });

  const preview = useMemo(() => field.value || placeholderImage?.imageUrl, [field.value, placeholderImage]);
  
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        field.onChange(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearFile = () => {
    field.onChange('');
  };

  const aspectStyle = width && height ? { aspectRatio: 'auto', width: `${width}px`, height: `${height}px` } : {aspectRatio: '16/9'};

  return (
    <FormItem className="flex flex-col">
      {label && <FormLabel>{label}</FormLabel>}
      <FormControl>
        <div 
          className="relative flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed bg-card"
          style={aspectStyle}
        >
          {preview ? (
            <>
              <Image
                src={preview}
                alt={label}
                fill
                className="rounded-lg object-contain"
                data-ai-hint={placeholderImage?.imageHint}
              />
              <Button
                type="button"
                variant="destructive"
                size="icon"
                className="absolute right-2 top-2 z-10 h-8 w-8 print-hide"
                onClick={clearFile}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <div className="text-center text-muted-foreground">
              <ImageIcon className="mx-auto h-12 w-12" />
              <p className="mt-2 text-sm">No file selected</p>
            </div>
          )}
          <label
            htmlFor={name}
            className={cn(
              'absolute inset-0 z-0 flex cursor-pointer items-center justify-center rounded-lg bg-black/50 opacity-0 transition-opacity hover:opacity-100',
              { 'opacity-100 bg-transparent hover:bg-black/50': !preview }
            )}
          >
            <div className="flex flex-col items-center text-white">
              <UploadCloud className="h-8 w-8" />
              <span className="mt-2 text-sm font-medium">Click to upload</span>
            </div>
          </label>
          <Input id={name} type="file" className="hidden" onChange={handleFileChange} accept="image/*" />
        </div>
      </FormControl>
      <FormMessage />
    </FormItem>
  );
}
