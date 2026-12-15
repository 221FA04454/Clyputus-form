import { z } from 'zod';

export const personalInformationSchema = z.object({
  name: z.string(),
  panNumber: z.string(),
  preferredLocation: z.string(),
  interviewLocation: z.string(),
  availability: z.string(),
  talentAcquisitionConsultant: z.string(),
  dateOfAssessment: z.string(),
});

export const generalInformationSchema = z.object({
  rocCheck: z.string(),
  appliedForIBM: z.string(),
  isEmployee: z.string(),
  isEmployeeAnswer: z.string().optional(),
  joiningDate: z.string(),
  deployedThroughClient1: z.string().optional(),
  deployedThroughClient2: z.string().optional(),
  interestedInRelocation: z.string(),
  willingToWorkShifts: z.string(),
});

export const professionalDetailsSchema = z.object({
  currentLocation: z.string(),
  hometown: z.string(),
  roleAppliedFor: z.string(),
  totalExperience: z.string(),
  relevantExperience: z.string(),
  certification: z.string(),
  reasonForChange: z.string(),
  currentRole: z.string(),
  noticePeriod: z.string(),
  payrollCompany: z.string(),
});

export const educationHistorySchema = z.object({
  type: z.string(),
  percentage: z.string(),
  yearOfCompletion: z.string(),
});

export const generalAssessmentSchema = z.object({
  generalAttitude: z.string(),
  oralCommunication: z.string(),
  educationAuthenticated: z.string(),
});

export const smeDeclarationSchema = z.object({
  certifyCandidate: z.string(),
  evaluatedResume: z.string(),
  spokenToCandidate: z.string(),
  smeName: z.string(),
  smeEmail: z.string(),
  smeMobile: z.string(),
});

export const otherInformationSchema = z.object({
  verifiedSalarySlips: z.string(),
  verifiedOfferLetter: z.string(),
});

export const identificationSchema = z.object({
  name: z.string(),
  title: z.string(),
  panNumber: z.string(),
  passportNumber: z.string(),
});

export const contactSchema = z.object({
  mobile: z.string(),
  email: z.string(),
  linkedin: z.string(),
});

export const skillExperienceSchema = z.object({
  skillName: z.string(),
  yearsOfExperience: z.string(),
  lastUsed: z.string(),
  smeAssessment: z.string(),
});

export const experienceSummarySchema = z.object({
  overallExperience: z.string(),
  skillLevelExperience: z.string(),
  skill: skillExperienceSchema,
});

export const educationDetailsSchema = z.object({
  degree: z.string(),
  duration: z.string(),
  college: z.string(),
  yearOfGraduation: z.string(),
  certifications: z.string(),
});

export const workExperienceSchema = z.object({
  organization: z.string(),
  endClient: z.string(),
  project: z.string(),
  start: z.string(),
  end: z.string(),
  technology: z.string(),
  role: z.string(),
  responsibility: z.array(z.object({ text: z.string() })),
});

export const publicationSchema = z.object({
  title: z.string(),
  date: z.string(),
  publisher: z.string(),
  description: z.string(),
});

export const applicationFormSchema = z.object({
  headerLogo: z.string().optional(),
  candidatePhoto: z.string().optional(),
  panCard: z.string().optional(),
  personalInformation: personalInformationSchema,
  generalInformation: generalInformationSchema,
  professionalDetails: professionalDetailsSchema,
  educationHistory: z.array(educationHistorySchema),
  generalAssessment: generalAssessmentSchema,
  smeDeclaration: smeDeclarationSchema,
  otherInformation: otherInformationSchema,
  
  identification: identificationSchema,
  contact: contactSchema,
  experienceSummary: experienceSummarySchema,
  educationDetails: educationDetailsSchema,
  workExperience: z.array(workExperienceSchema),
  publications: publicationSchema,
  references: z.string().optional(),
});

export type ApplicationFormValues = z.infer<typeof applicationFormSchema>;
