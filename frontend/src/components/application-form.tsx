'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormLabel } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { applicationFormSchema, type ApplicationFormValues } from '@/app/form-schema';
import { PlusCircle, Printer, Trash2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { FileUploadField } from './file-upload-field';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { AutoSizingTextarea } from './ui/autosize-textarea';
import Image from 'next/image';
import { cn } from '@/lib/utils';

const defaultValues: ApplicationFormValues = {
  headerLogo: '',
  candidatePhoto: '',
  panCard: '',
  personalInformation: {
    name: 'M B Pooja',
    panNumber: 'DUWPP5491M',
    preferredLocation: 'Bangalore/Bangalore',
    interviewLocation: '',
    availability: 'Both',
    talentAcquisitionConsultant: 'Experis IT',
    dateOfAssessment: '2024-02-16',
  },
  generalInformation: {
    rocCheck: 'YES',
    appliedForIBM: 'NO',
    isEmployee: 'NO',
    isEmployeeAnswer: 'NA',
    joiningDate: 'NA',
    deployedThroughClient1: '',
    deployedThroughClient2: '',
    interestedInRelocation: 'No',
    willingToWorkShifts: 'Yes',
  },
  professionalDetails: {
    currentLocation: '',
    hometown: '',
    roleAppliedFor: '',
    totalExperience: '',
    relevantExperience: '',
    certification: 'NA',
    reasonForChange: 'Looking for a better opportunity',
    currentRole: '',
    noticePeriod: 'Immediate',
    payrollCompany: '',
  },
  educationHistory: [
    { type: 'X (SSLC)', percentage: '', yearOfCompletion: '' },
    { type: 'XII/DIP', percentage: '', yearOfCompletion: '' },
    { type: 'BSc', percentage: '', yearOfCompletion: '' },
    { type: '', percentage: '', yearOfCompletion: '' },
  ],
  generalAssessment: {
    generalAttitude: '3. Good - Candidate is good team player with Positive attitude.',
    oralCommunication: '3. Good - Candidate having good knowledge in the skill',
    educationAuthenticated: 'Yes',
  },
smeDeclaration: {
    certifyCandidate: 'Yes',
    evaluatedResume: 'Yes',
    spokenToCandidate: 'Yes',
    smeName: 'Mohammad Karishma',
    smeEmail: 'karishma.mohammad@in.experis.com',
    smeMobile: '9346842073',
  },
  otherInformation: {
    verifiedSalarySlips: '',
    verifiedOfferLetter: '',
  },
  identification: {
    name: '',
    title: '',
    panNumber: '',
    passportNumber: '',
  },
  contact: {
    mobile: '',
    email: '',
    linkedin: 'NA',
  },
  experienceSummary: {
    overallExperience: '',
    skillLevelExperience: '',
    skill: {
      skillName: '',
      yearsOfExperience: '',
      lastUsed: '',
      smeAssessment: '',
    }
  },
  educationDetails: {
    degree: '',
    duration: '',
    college: '',
    yearOfGraduation: '',
    certifications: 'NA',
  },
  workExperience: [
    { 
      organization: '', 
      endClient: '', 
      project: '', 
      start: '', 
      end: '', 
      technology: '', 
      role: '', 
      responsibility: [
        { text: 'This is the first sentence of the first bullet point which is very important. This is the second sentence, continuing the detailed description of the responsibility. The third sentence adds more specific context to the task performed. Sentence four explains the outcome or the result of this particular action. In the fifth sentence, we elaborate on the technologies that were used. The sixth sentence provides information about the team collaboration aspect. Seventh sentence, we are talking about the challenges that were faced.' },
      ]
    },
  ],
  publications: {
    title: 'NA',
    date: 'NA',
    publisher: 'NA',
    description: 'NA',
  },
  references: 'NA',
};

type ApplicationFormProps = {
    initialValues?: ApplicationFormValues | null;
}

const EditableField = ({ control, name }: { control: any, name: any }) => {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <Input
          {...field}
          className={cn('border-0 h-auto p-0 whitespace-normal break-words', { 'text-red-500': !field.value })}
          placeholder="Not Provided"
        />
      )}
    />
  );
};


export function ApplicationForm({ initialValues }: ApplicationFormProps) {
  const form = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationFormSchema),
    defaultValues: initialValues 
      ? {
        ...defaultValues,
        ...initialValues,
        workExperience: initialValues.workExperience.map(we => {
          const responsibility = we.responsibility as unknown;
          return {
            ...we,
            responsibility: Array.isArray(responsibility)
              ? (responsibility as { text: string }[])
              : (typeof responsibility === 'string' ? responsibility.split('\n').map((r: string) => ({text: r.replace(/• /g, '')})) : [{ text: '' }])
          };
        })
      }
      : defaultValues,
    mode: 'onChange',
  });
  
  const { fields: workExperienceFields, append: appendWorkExperience, remove: removeWorkExperience } = useFieldArray({ control: form.control, name: 'workExperience' });
  const { fields: educationHistoryFields, append: appendEducationHistory, remove: removeEducationHistory } = useFieldArray({ control: form.control, name: 'educationHistory' });

  const handlePrint = () => {
    window.print();
  };
  
  const headerLogoPlaceholder = PlaceHolderImages.find(p => p.id === 'header-logo');
  const candidatePhotoPlaceholder = PlaceHolderImages.find(p => p.id === 'candidate-photo');
  const panCardPlaceholder = PlaceHolderImages.find(p => p.id === 'pan-card');
  
  const headerLogo = form.watch('headerLogo');
  const imageUrl = headerLogo || headerLogoPlaceholder?.imageUrl;

  return (
    <Form {...form}>
      <form className="space-y-8">
        
        <div className="space-y-4 print-hide">
            <h2 className="text-lg font-semibold">Print Header</h2>
            <FileUploadField
              control={form.control}
              name="headerLogo"
              label="Upload a logo for the print header"
              placeholderImage={headerLogoPlaceholder}
              width={300}
              height={72}
            />
        </div>

        <table className="w-full">
            <thead className="print-header">
                <tr>
                    <th className="h-[60px]">
                        <div className="flex items-center">
                         {imageUrl && <Image src={imageUrl} alt="Header Logo" width={150} height={36} />}
                        </div>
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>
        <div className="flex flex-col md:flex-row items-start gap-8">
            <div className="w-full md:w-[200px] flex-shrink-0">
                <FileUploadField
                control={form.control}
                name="candidatePhoto"
                label=""
                placeholderImage={candidatePhotoPlaceholder}
                width={200}
                height={313}
                />
            </div>
            <div className="w-full md:w-[360px] flex-shrink-0 md:ml-auto">
                <FileUploadField
                control={form.control}
                name="panCard"
                label=""
                placeholderImage={panCardPlaceholder}
                width={360}
                height={231}
                />
            </div>
        </div>
        <Table className="card-print border-2 border-black">
            <TableBody>
                <TableRow>
                    <TableCell className="border-2 border-black bg-gray-200"><FormLabel>Candidate Name</FormLabel></TableCell>
                    <TableCell className="border-2 border-black"><FormField control={form.control} name="personalInformation.name" render={({ field }) => <Input {...field} className='border-0 h-auto p-0' />} /></TableCell>
                    <TableCell className="border-2 border-black bg-gray-200"><FormLabel>PAN Number</FormLabel></TableCell>
                    <TableCell className="border-2 border-black"><FormField control={form.control} name="personalInformation.panNumber" render={({ field }) => <Input {...field} className='border-0 h-auto p-0' />} /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className="border-2 border-black bg-gray-200" colSpan={2}><FormLabel>Candidate’s Preferred Location / Interview Location</FormLabel></TableCell>
                    <TableCell className="border-2 border-black bg-gray-200" colSpan={2}><FormLabel>Availability for interview on weekends / weekdays</FormLabel></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className="border-2 border-black" colSpan={2}><FormField control={form.control} name="personalInformation.preferredLocation" render={({ field }) => <Input {...field} className='border-0 h-auto p-0' />} /></TableCell>
                    <TableCell className="border-2 border-black" colSpan={2}><FormField control={form.control} name="personalInformation.availability" render={({ field }) => <Input {...field} className='border-0 h-auto p-0' />} /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className="border-2 border-black bg-gray-200"><FormLabel>Talent Acquisition Consultant:</FormLabel></TableCell>
                    <TableCell className="border-2 border-black"><FormField control={form.control} name="personalInformation.talentAcquisitionConsultant" render={({ field }) => <Input {...field} className='border-0 h-auto p-0' />} /></TableCell>
                    <TableCell className="border-2 border-black bg-gray-200"><FormLabel>Date of Assessment:</FormLabel></TableCell>
                    <TableCell className="border-2 border-black"><FormField control={form.control} name="personalInformation.dateOfAssessment" render={({ field }) => <Input {...field} className='border-0 h-auto p-0' />} /></TableCell>
                </TableRow>
            </TableBody>
        </Table>

        <Table className="card-print border-2 border-black">
            <TableHeader>
                <TableRow>
                    <TableHead colSpan={4} className="font-bold text-base text-card-foreground border-2 border-black bg-gray-200">General Information</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                <TableRow>
                    <TableCell className="w-10 border-2 border-black">1</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Registrar of Companies (ROC) Check done (Current or Previous organization of the resource, as applicable)</FormLabel></TableCell>
                    <TableCell colSpan={2} className="w-48 border-2 border-black"><EditableField control={form.control} name="generalInformation.rocCheck" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>2</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Has the candidate applied for IBM before?</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="generalInformation.appliedForIBM" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>3</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Is the resource employee of your organization</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="generalInformation.isEmployee" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black align-top pt-2'>4</TableCell>
                    <TableCell className='p-0' colSpan={3}>
                        <Table className='border-collapse'>
                            <TableBody>
                                <TableRow>
                                    <TableCell className='border-2 border-black'><FormLabel>If the answer to Section 3 is “YES” Please answer below</FormLabel></TableCell>
                                    <TableCell className='border-2 border-black'><EditableField control={form.control} name="generalInformation.isEmployeeAnswer" /></TableCell>
                                </TableRow>
                                <TableRow>
                                    <TableCell className='border-2 border-black'><FormLabel>What is the date of joining of the resource in your organization</FormLabel></TableCell>
                                    <TableCell className='border-2 border-black'><EditableField control={form.control} name="generalInformation.joiningDate" /></TableCell>
                                </TableRow>
                                <TableRow>
                                    <TableCell className='border-2 border-black'><FormLabel>Which client the resource has been deployed through your organization</FormLabel></TableCell>
                                    <TableCell className='border-2 border-black space-y-1'>
                                        <div className="flex items-center gap-2">
                                            <FormLabel>Client 1</FormLabel>
                                            <EditableField control={form.control} name="generalInformation.deployedThroughClient1" />
                                        </div>
                                         <div className="flex items-center gap-2">
                                            <FormLabel>Client 2</FormLabel>
                                            <EditableField control={form.control} name="generalInformation.deployedThroughClient2" />
                                        </div>
                                    </TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>5</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Interested in relocation?</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="generalInformation.interestedInRelocation" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>6</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Willingness to work in Shifts – Under 24/7 working environment (with rotating shifts)</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="generalInformation.willingToWorkShifts" /></TableCell>
                </TableRow>
                 <TableRow>
                    <TableCell className="w-10 border-2 border-black">7</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Location</FormLabel></TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Current Location</FormLabel><EditableField control={form.control} name="professionalDetails.currentLocation" /></TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Hometown</FormLabel><EditableField control={form.control} name="professionalDetails.hometown" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>8</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Role applied for</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="professionalDetails.roleAppliedFor" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>9</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Total Years of experience</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="professionalDetails.totalExperience" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>10</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Relevant Years of experience</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="professionalDetails.relevantExperience" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>11</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Certification if any:</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="professionalDetails.certification" /></TableCell>
                </TableRow>
                 <TableRow>
                    <TableCell className='border-2 border-black'>12</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Reason for changing the Current job / Previous Job</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="professionalDetails.reasonForChange" /></TableCell>
                </TableRow>
                 <TableRow>
                    <TableCell className='border-2 border-black'>13</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Current Role</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="professionalDetails.currentRole" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>14</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Notice Period / Negotiable / Compensated payout</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="professionalDetails.noticePeriod" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className="w-10 align-top pt-2 border-2 border-black">15</TableCell>
                    <TableCell className='p-0' colSpan={3}>
                        <Table className='border-collapse'>
                        <TableBody>
                            <TableRow>
                                <TableCell className='border-2 border-black font-bold p-2 whitespace-normal break-words'><FormLabel className="font-bold">Education History:</FormLabel></TableCell>
                                <TableCell className="border-2 border-black font-bold p-2 text-center whitespace-normal break-words"><FormLabel>X (SSLC)</FormLabel></TableCell>
                                <TableCell className="border-2 border-black font-bold p-2 text-center whitespace-normal break-words"><FormLabel>XII/DIP</FormLabel></TableCell>
                                <TableCell className="border-2 border-black font-bold p-2 text-center whitespace-normal break-words"><FormLabel>BSc</FormLabel></TableCell>
                                <TableCell className="border-2 border-black font-bold p-2 text-center whitespace-normal break-words"><EditableField control={form.control} name="educationHistory.3.type" /></TableCell>
                            </TableRow>
                            <TableRow>
                                <TableCell className='border-2 border-black font-bold p-2 whitespace-normal break-words'><FormLabel className="font-bold">Percentage scored</FormLabel></TableCell>
                                <TableCell className="border-2 border-black p-1 whitespace-normal break-words"><EditableField control={form.control} name="educationHistory.0.percentage" /></TableCell>
                                <TableCell className="border-2 border-black p-1 whitespace-normal break-words"><EditableField control={form.control} name="educationHistory.1.percentage" /></TableCell>
                                <TableCell className="border-2 border-black p-1 whitespace-normal break-words"><EditableField control={form.control} name="educationHistory.2.percentage" /></TableCell>
                                <TableCell className="border-2 border-black p-1 whitespace-normal break-words"><EditableField control={form.control} name="educationHistory.3.percentage" /></TableCell>
                            </TableRow>
                            <TableRow>
                                <TableCell className='border-2 border-black font-bold p-2 whitespace-normal break-words'><FormLabel className="font-bold">Year of Completion</FormLabel></TableCell>
                                <TableCell className="border-2 border-black p-1 whitespace-normal break-words"><EditableField control={form.control} name="educationHistory.0.yearOfCompletion" /></TableCell>
                                <TableCell className="border-2 border-black p-1 whitespace-normal break-words"><EditableField control={form.control} name="educationHistory.1.yearOfCompletion" /></TableCell>
                                <TableCell className="border-2 border-black p-1 whitespace-normal break-words"><EditableField control={form.control} name="educationHistory.2.yearOfCompletion" /></TableCell>
                                <TableCell className="border-2 border-black p-1 whitespace-normal break-words"><EditableField control={form.control} name="educationHistory.3.yearOfCompletion" /></TableCell>
                            </TableRow>
                        </TableBody>
                        </Table>
                    </TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className="w-10 border-2 border-black">16</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Have you authenticated resource’s education history with fake list of universities published by UGC http://www.ugc.ac.in/page/fake-universities.aspx</FormLabel></TableCell>
                    <TableCell colSpan={2} className="w-48 border-2 border-black"><EditableField control={form.control} name="generalAssessment.educationAuthenticated" /></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>17</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Pay-rolling company name</FormLabel></TableCell>
                    <TableCell colSpan={2} className='border-2 border-black'><EditableField control={form.control} name="professionalDetails.payrollCompany" /></TableCell>
                </TableRow>
            </TableBody>
        </Table>

        <Table className="card-print border-2 border-black">
            <TableHeader>
                <TableRow><TableHead colSpan={3} className="text-base font-bold text-card-foreground border-2 border-black">General Assessment</TableHead></TableRow>
            </TableHeader>
            <TableBody>
                <TableRow>
                    <TableCell className='w-10 border-2 border-black'>1</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Assessment of candidate’s general attitude (team player, willing to learn, positive attitude, responsive etc.): (score 1 to 4)</FormLabel></TableCell>
                    <TableCell className='w-1/3 border-2 border-black'><p className="font-bold">{defaultValues.generalAssessment.generalAttitude}</p></TableCell>
                </TableRow>
                <TableRow>
                    <TableCell className='border-2 border-black'>2</TableCell>
                    <TableCell className='border-2 border-black'><FormLabel>Assessment of the candidate’s oral communication skills: (score 1 to 4)</FormLabel></TableCell>
                    <TableCell className='border-2 border-black'><p className="font-bold">{defaultValues.generalAssessment.oralCommunication}</p></TableCell>
                </TableRow>
            </TableBody>
        </Table>

        <Card className="card-print border-2 border-black">
          <CardHeader><CardTitle className="text-base font-bold">SME Declaration Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center">
              <FormLabel className='flex-1'>I do not know the candidate. Please certify with YES.</FormLabel>
              <p className="w-48 font-bold text-right">Yes</p>
            </div>
            <div className="flex items-center">
              <FormLabel className='flex-1'>I have evaluated the resume with respect to the Job Description shared.</FormLabel>
              <p className="w-48 font-bold text-right">Yes</p>
            </div>
            <div className="flex items-center">
              <FormLabel className='flex-1'>I have personally spoken to the candidate, assessed the candidates' skills with respect to the job description &amp; find the candidate is suitable. I have filled in the assessment accordingly.</FormLabel>
              <p className="w-48 font-bold text-right">Yes</p>
            </div>
            <p className='font-medium pt-4'>I am available for clarification on any technical aspect of the profile. Below are the details:</p>
            <div className='pl-4 space-y-2'>
              <div className="flex items-center"><FormLabel className='w-48 font-bold'>SME Name:</FormLabel><p className="font-bold">{defaultValues.smeDeclaration.smeName}</p></div>
              <div className="flex items-center"><FormLabel className='w-48 font-bold'>SME Email id:</FormLabel><p className="font-bold">{defaultValues.smeDeclaration.smeEmail}</p></div>
              <div className="flex items-center"><FormLabel className='w-48 font-bold'>SME Mobile Number:</FormLabel><p className="font-bold">{defaultValues.smeDeclaration.smeMobile}</p></div>
            </div>
          </CardContent>
        </Card>
        
        <Table className='card-print border-2 border-black'>
            <TableHeader>
                <TableRow><TableHead colSpan={2} className='text-base font-bold text-card-foreground border-2 border-black'>Others</TableHead></TableRow>
            </TableHeader>
            <TableBody>
                <TableRow>
                    <TableCell className='border-2 border-black'><FormLabel>Have you verified last 3 months of salary slip of candidate's current company</FormLabel></TableCell>
                    <TableCell className='w-1/3 border-2 border-black'><EditableField control={form.control} name="otherInformation.verifiedSalarySlips" /></TableCell>
                </TableRow>
                    <TableRow>
                    <TableCell className='border-2 border-black'><FormLabel>Have you verified current company offer letter / revised offer letter</FormLabel></TableCell>
                    <TableCell className='border-2 border-black'><EditableField control={form.control} name="otherInformation.verifiedOfferLetter" /></TableCell>
                </TableRow>
            </TableBody>
        </Table>

        {/* Part 2 */}
        <div className="mt-12 mb-8 border-t-2 border-solid border-gray-300"></div>

        <Card className="card-print shadow-none border-0">
          <CardHeader>
            <CardTitle>1. Identification</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center"><FormLabel className="w-48">a. Name:</FormLabel> <EditableField control={form.control} name="identification.name" /></div>
            <div className="flex items-center"><FormLabel className="w-48">b. Title/Position:</FormLabel> <EditableField control={form.control} name="identification.title" /></div>
            <div className="flex items-center"><FormLabel className="w-48">c. PAN Number:</FormLabel> <EditableField control={form.control} name="identification.panNumber" /></div>
            <div className="flex items-center"><FormLabel className="w-48">d. Passport No. (blank if unavailable):</FormLabel> <EditableField control={form.control} name="identification.passportNumber" /></div>
          </CardContent>
        </Card>

        <Card className="card-print shadow-none border-0">
          <CardHeader>
            <CardTitle>2. Contact</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center"><FormLabel className="w-48">a. Mobile:</FormLabel> <EditableField control={form.control} name="contact.mobile" /></div>
            <div className="flex items-center"><FormLabel className="w-48">b. Email:</FormLabel> <EditableField control={form.control} name="contact.email" /></div>
            <div className="flex items-center"><FormLabel className="w-48">c. LinkedIn profile:</FormLabel> <EditableField control={form.control} name="contact.linkedin" /></div>
          </CardContent>
        </Card>
        
        <Card className="card-print shadow-none border-0">
          <CardHeader>
            <CardTitle>3. Experience and Skill Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
             <div className="flex items-center"><FormLabel className="w-48">a. Overall years of experience:</FormLabel><EditableField control={form.control} name="experienceSummary.overallExperience" /></div>
             <div className="flex items-center"><FormLabel className="w-48">b. Skill level experience:</FormLabel><EditableField control={form.control} name="experienceSummary.skillLevelExperience" /></div>
            <Table className='card-print border-2 border-black'>
                <TableHeader>
                    <TableRow>
                        <TableHead className='border-2 border-black'><FormLabel>Skill Name</FormLabel></TableHead>
                        <TableHead className='border-2 border-black'><FormLabel>Years of Experience (Only Numeric Value)</FormLabel></TableHead>
                        <TableHead className='border-2 border-black'><FormLabel>Last Used in Year (Only Numeric Value)</FormLabel></TableHead>
                        <TableHead className='border-2 border-black'><FormLabel>**Vendor SME Assessment (Score 1 to 4)</FormLabel></TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow>
                        <TableCell className='border-2 border-black'><EditableField control={form.control} name="experienceSummary.skill.skillName" /></TableCell>
                        <TableCell className='border-2 border-black'><EditableField control={form.control} name="experienceSummary.skill.yearsOfExperience" /></TableCell>
                        <TableCell className='border-2 border-black'><EditableField control={form.control} name="experienceSummary.skill.lastUsed" /></TableCell>
                        <TableCell className='border-2 border-black'><EditableField control={form.control} name="experienceSummary.skill.smeAssessment" /></TableCell>
                    </TableRow>
                </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="card-print shadow-none border-0">
          <CardHeader>
            <CardTitle>4. Education</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
             <FormLabel>a. Highest Qualification</FormLabel>
            <div className='pl-6 space-y-2'>
              <div className="flex items-center"><FormLabel className="w-48">• Degree:</FormLabel> <EditableField control={form.control} name="educationDetails.degree" /></div>
              <div className="flex items-center"><FormLabel className="w-48">• Duration:</FormLabel> <EditableField control={form.control} name="educationDetails.duration" /></div>
              <div className="flex items-center"><FormLabel className="w-48">• College/University:</FormLabel> <EditableField control={form.control} name="educationDetails.college" /></div>
              <div className="flex items-center"><FormLabel className="w-48">• Year of graduation:</FormLabel> <EditableField control={form.control} name="educationDetails.yearOfGraduation" /></div>
              <div className="flex items-center"><FormLabel className="w-48">• Additional information (certifications):</FormLabel> <EditableField control={form.control} name="educationDetails.certifications" /></div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-print shadow-none border-0">
          <CardHeader className='flex-row items-center justify-between'>
            <CardTitle>5. Work Experience</CardTitle>
            <Button type="button" size="sm" onClick={() => appendWorkExperience({ organization: '', endClient: '', project: '', start: '', end: '', technology: '', role: '', responsibility: [{ text: ''}] })} className="print-hide">
              <PlusCircle className="mr-2 h-4 w-4" /> Add Experience
            </Button>
          </CardHeader>
          <CardContent className="space-y-6">
            {workExperienceFields.map((field, index) => {
              const { fields: responsibilityFields, append: appendResponsibility, remove: removeResponsibility } = useFieldArray({
                control: form.control,
                name: `workExperience.${index}.responsibility`,
              });

              return (
                <div key={field.id} className="space-y-2 relative border-t pt-4">
                   <Button type="button" variant="ghost" size="icon" className="absolute top-2 right-2 h-7 w-7 print-hide" onClick={() => removeWorkExperience(index)}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  <div className="flex items-center">
                    <FormLabel className='font-bold w-48'>{String.fromCharCode(97 + index)}. Current Organization:</FormLabel>
                    <EditableField control={form.control} name={`workExperience.${index}.organization`} />
                  </div>
                  <div className='pl-6 space-y-2'>
                    <div className="flex items-center"><FormLabel className='w-48'>• End Client:</FormLabel><EditableField control={form.control} name={`workExperience.${index}.endClient`} /></div>
                    <div className="flex items-center"><FormLabel className='w-48'>• Project:</FormLabel><EditableField control={form.control} name={`workExperience.${index}.project`} /></div>
                    <div className="flex items-center"><FormLabel className='w-48'>• Start month &amp; year:</FormLabel><EditableField control={form.control} name={`workExperience.${index}.start`} /></div>
                    <div className="flex items-center"><FormLabel className='w-48'>• End month &amp; year:</FormLabel><EditableField control={form.control} name={`workExperience.${index}.end`} /></div>
                    <div className="flex items-center"><FormLabel className='w-48'>• Technology/Tools used:</FormLabel><EditableField control={form.control} name={`workExperience.${index}.technology`} /></div>
                    <div className="flex items-center"><FormLabel className='w-48'>• Role/Designation:</FormLabel><EditableField control={form.control} name={`workExperience.${index}.role`} /></div>
                    <div className="flex items-start">
                      <FormLabel className='w-48 pt-2'>• Responsibility:</FormLabel>
                      <div className="w-full">
                        {responsibilityFields.map((respField, respIndex) => (
                          <div key={respField.id} className="flex items-start gap-2">
                            <span className="self-start pt-2">•</span>
                            <FormField
                              control={form.control}
                              name={`workExperience.${index}.responsibility.${respIndex}.text`}
                              render={({ field }) => (
                                <AutoSizingTextarea {...field} className="border-0 h-auto p-0 flex-grow" />
                              )}
                            />
                            <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0 self-start print-hide" onClick={() => removeResponsibility(respIndex)}>
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>

        <Card className="card-print shadow-none border-0">
          <CardHeader>
            <CardTitle>7. Publications (optional)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center"><FormLabel className="w-48">Title:</FormLabel><EditableField control={form.control} name="publications.title" /></div>
            <div className="flex items-center"><FormLabel className="w-48">Date of publication:</FormLabel><EditableField control={form.control} name="publications.date" /></div>
            <div className="flex items-center"><FormLabel className="w-48">Publisher:</FormLabel><EditableField control={form.control} name="publications.publisher" /></div>
            <div className="flex items-center"><FormLabel className="w-48">Description:</FormLabel><EditableField control={form.control} name="publications.description" /></div>
          </CardContent>
        </Card>
        
        <Card className="card-print shadow-none border-0">
          <CardHeader>
            <CardTitle>8. References (optional)</CardTitle>
          </CardHeader>
          <CardContent>
            <EditableField control={form.control} name="references" />
          </CardContent>
        </Card>
        </td>
                </tr>
            </tbody>
        </table>

        <div className="flex justify-end gap-4 print-hide">
          <Button type="button" variant="outline" size="lg" onClick={handlePrint}>
            <Printer className="mr-2 h-4 w-4" />
            Print
          </Button>
        </div>
      </form>
    </Form>
  );
}
