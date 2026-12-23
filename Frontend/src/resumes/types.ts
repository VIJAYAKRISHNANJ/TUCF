export type Education = { school?: string; degree?: string; start?: string; end?: string; details?: string };
export type Experience = { company?: string; role?: string; start?: string; end?: string; details?: string };
export type Project = { name?: string; link?: string; details?: string };

export type ResumeSections = {
  personal: { fullName: string; headline: string; email: string; phone: string; location: string; website: string };
  summary: string;
  education: Education[];
  experience: Experience[];
  skills: string[];
  projects: Project[];
};

/** GET /resumes/:id */
export type Resume = { id: string; title: string; sections: ResumeSections; createdAt: string; updatedAt: string };

/** One row of GET /resumes */
export type ResumeSummary = Pick<Resume, 'id' | 'title' | 'createdAt' | 'updatedAt'>;

export type ListSection = 'education' | 'experience' | 'projects';
