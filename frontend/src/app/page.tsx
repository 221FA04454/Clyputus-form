'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { ApplicationForm } from '@/components/application-form';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { extractResume, wakeBackend } from '@/lib/api';
import type { ApplicationFormValues } from './form-schema';

export default function Home() {
  const [resumeData, setResumeData] = useState<ApplicationFormValues | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const { toast } = useToast();

  // Free hosting puts the backend to sleep: start waking it as soon as the page loads.
  useEffect(() => {
    wakeBackend();
  }, []);

  const handleFileChange = async (file: File | null) => {
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast({
        variant: 'destructive',
        title: 'Invalid File Type',
        description: 'Please upload a PDF file.',
      });
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast({
        variant: 'destructive',
        title: 'File Too Large',
        description: 'Please upload a PDF smaller than 10 MB.',
      });
      return;
    }

    setIsParsing(true);
    try {
      const { data, provider } = await extractResume(file, {
        onRetry: () =>
          toast({
            title: 'Server is waking up, retrying…',
            description: 'The first request after a quiet period can take up to a minute.',
          }),
      });
      console.info(`Resume parsed by ${provider}`);
      setResumeData(data);
    } catch (error) {
      console.error('Error parsing resume:', error);
      toast({
        variant: 'destructive',
        title: 'Parsing Error',
        description: `Could not parse the resume. ${error instanceof Error ? error.message : 'Please try another file.'}`,
      });
    } finally {
      setIsParsing(false);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    handleFileChange(file);
  };

  if (resumeData) {
    return (
      <div className="flex min-h-screen w-full flex-col">
        <main className="flex-1 p-4 md:p-8 lg:p-10">
          <div className="mx-auto grid max-w-5xl gap-8">
            <Card>
              <CardContent className="pt-6">
                <ApplicationForm initialValues={resumeData} />
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-muted/40">
      <main className="flex-1 p-4 md:p-8 lg:p-10 flex flex-col items-center">
        <div className="w-full max-w-4xl text-center">
            
          <h1 className="text-3xl font-bold">IBM resume Formatter</h1>
          <p className="text-muted-foreground mt-2">
            Upload a resume to auto-fill the form, then edit and export.
          </p>
          <Card 
            className="mt-8"
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            <CardContent className="p-8">
              <div className="flex flex-col items-center justify-center space-y-4 rounded-lg border-2 border-dashed border-gray-300 p-12">
                {isParsing ? (
                  <>
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                    <p className="text-muted-foreground">Parsing your resume...</p>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-12 w-12 text-gray-400" />
                    <p className="font-semibold">
                      Drag & drop a resume here, or{' '}
                      <label htmlFor="resume-upload" className="cursor-pointer text-primary hover:underline">
                        click to select
                      </label>
                    </p>
                    <p className="text-sm text-muted-foreground">Supports .pdf format</p>
                    <input
                      id="resume-upload"
                      type="file"
                      className="hidden"
                      accept=".pdf"
                      onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                    />
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
