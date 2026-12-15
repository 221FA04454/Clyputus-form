import { z } from 'zod';

/**
 * Schema of the data the AI extracts from a resume.
 *
 * It mirrors `frontend/src/app/form-schema.ts` (minus the image upload fields,
 * which the user supplies manually). Every field is lenient: a missing/null value
 * becomes '' (or [] / {} for arrays/objects) so a sloppy model response never crashes.
 */

const str = z.preprocess((v) => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(', ');
  return JSON.stringify(v);
}, z.string());

const obj = <T extends z.ZodRawShape>(shape: T) =>
  z.preprocess((v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), z.object(shape));

const arr = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(item));

/** Accepts a bullet string, an array of strings, or an array of { text } and returns [{ text }]. */
const responsibilities = z.preprocess((v) => {
  let items: unknown[] = [];
  if (typeof v === 'string') items = v.split('\n');
  else if (Array.isArray(v)) items = v;
  const texts = items
    .map((x) => (typeof x === 'string' ? x : x && typeof x === 'object' && 'text' in x ? String((x as { text: unknown }).text ?? '') : ''))
    .map((t) => t.replace(/^\s*[•\-*]\s*/, '').trim())
    .filter(Boolean);
  return (texts.length ? texts : ['']).map((text) => ({ text }));
}, z.array(z.object({ text: z.string() })));

export const extractedFormSchema = z.object({
  personalInformation: obj({
    name: str,
    panNumber: str,
    preferredLocation: str,
    interviewLocation: str,
    availability: str,
    talentAcquisitionConsultant: str,
    dateOfAssessment: str,
  }),
  generalInformation: obj({
    rocCheck: str,
    appliedForIBM: str,
    isEmployee: str,
    isEmployeeAnswer: str,
    joiningDate: str,
    deployedThroughClient1: str,
    deployedThroughClient2: str,
    interestedInRelocation: str,
    willingToWorkShifts: str,
  }),
  professionalDetails: obj({
    currentLocation: str,
    hometown: str,
    roleAppliedFor: str,
    totalExperience: str,
    relevantExperience: str,
    certification: str,
    reasonForChange: str,
    currentRole: str,
    noticePeriod: str,
    payrollCompany: str,
  }),
  educationHistory: arr(obj({ type: str, percentage: str, yearOfCompletion: str })),
  generalAssessment: obj({
    generalAttitude: str,
    oralCommunication: str,
    educationAuthenticated: str,
  }),
  smeDeclaration: obj({
    certifyCandidate: str,
    evaluatedResume: str,
    spokenToCandidate: str,
    smeName: str,
    smeEmail: str,
    smeMobile: str,
  }),
  otherInformation: obj({ verifiedSalarySlips: str, verifiedOfferLetter: str }),
  identification: obj({ name: str, title: str, panNumber: str, passportNumber: str }),
  contact: obj({ mobile: str, email: str, linkedin: str }),
  experienceSummary: obj({
    overallExperience: str,
    skillLevelExperience: str,
    skill: obj({ skillName: str, yearsOfExperience: str, lastUsed: str, smeAssessment: str }),
  }),
  educationDetails: obj({
    degree: str,
    duration: str,
    college: str,
    yearOfGraduation: str,
    certifications: str,
  }),
  workExperience: arr(
    obj({
      organization: str,
      endClient: str,
      project: str,
      start: str,
      end: str,
      technology: str,
      role: str,
      responsibility: responsibilities,
    })
  ),
  publications: obj({ title: str, date: str, publisher: str, description: str }),
  references: str,
});

export type ExtractedForm = z.infer<typeof extractedFormSchema>;

/** JSON skeleton shown to the model so every provider returns the same shape. */
export const FORM_JSON_TEMPLATE = {
  personalInformation: {
    name: '', panNumber: '', preferredLocation: '', interviewLocation: '', availability: '',
    talentAcquisitionConsultant: '', dateOfAssessment: '',
  },
  generalInformation: {
    rocCheck: '', appliedForIBM: '', isEmployee: '', isEmployeeAnswer: '', joiningDate: '',
    deployedThroughClient1: '', deployedThroughClient2: '', interestedInRelocation: '', willingToWorkShifts: '',
  },
  professionalDetails: {
    currentLocation: '', hometown: '', roleAppliedFor: '', totalExperience: '', relevantExperience: '',
    certification: '', reasonForChange: '', currentRole: '', noticePeriod: '', payrollCompany: '',
  },
  educationHistory: [{ type: 'e.g. X (SSLC) / XII/DIP / BSc / BE', percentage: '', yearOfCompletion: '' }],
  generalAssessment: { generalAttitude: '', oralCommunication: '', educationAuthenticated: '' },
  smeDeclaration: { certifyCandidate: '', evaluatedResume: '', spokenToCandidate: '', smeName: '', smeEmail: '', smeMobile: '' },
  otherInformation: { verifiedSalarySlips: '', verifiedOfferLetter: '' },
  identification: { name: '', title: 'current job title', panNumber: '', passportNumber: '' },
  contact: { mobile: '', email: '', linkedin: '' },
  experienceSummary: {
    overallExperience: 'summary paragraph of overall experience',
    skillLevelExperience: '',
    skill: { skillName: '', yearsOfExperience: '', lastUsed: '', smeAssessment: '' },
  },
  educationDetails: { degree: '', duration: '', college: '', yearOfGraduation: '', certifications: '' },
  workExperience: [
    {
      organization: '', endClient: '', project: '', start: '', end: '', technology: '', role: '',
      responsibility: '• first responsibility\n• second responsibility',
    },
  ],
  publications: { title: '', date: '', publisher: '', description: '' },
  references: '',
};
