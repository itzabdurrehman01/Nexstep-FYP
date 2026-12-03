/** Hiring sectors, postgraduate routes, and salary bands for university-student degree→career mapping. */
export const CAREER_EMPLOYABILITY = {
  'car-1': {
    hiringSectors: ['Software product companies', 'IT services / BPOs', 'Fintech & banks', 'Freelance / remote global clients', 'Startups & incubators'],
    postgraduatePaths: [
      { degree: 'MS Computer Science / AI', test: 'GAT General or university test', note: 'Research or specialised engineering tracks' },
      { degree: 'MS Data Science', test: 'GAT / university test', note: 'Common after BS CS / SE' },
    ],
    salaryBands: { entryPkrMonth: 120000, midPkrMonth: 250000, seniorPkrMonth: 450000 },
  },
  'car-2': {
    hiringSectors: ['Public teaching hospitals', 'Private hospitals & clinics', 'Armed Forces medical services', 'NGOs / public health', 'Clinical research CROs'],
    postgraduatePaths: [
      { degree: 'FCPS / MD / MS (specialisation)', test: 'FCPS Part-I / university exams', note: 'After house job' },
      { degree: 'MPH / MPhil', test: 'University / GAT', note: 'Public health and academic routes' },
    ],
    salaryBands: { entryPkrMonth: 100000, midPkrMonth: 200000, seniorPkrMonth: 350000 },
  },
  'car-3': {
    hiringSectors: ['Banks & fintech SOC teams', 'Telecom security', 'Government cyber units', 'Consulting firms', 'Cloud / SaaS vendors'],
    postgraduatePaths: [
      { degree: 'MS Cyber Security / Data Science', test: 'GAT General', note: 'HEC-recognised MS strengthens analyst→lead path' },
      { degree: 'Professional certs (CISSP / OSCP track)', test: 'Vendor exams', note: 'Often valued alongside or instead of MS' },
    ],
    salaryBands: { entryPkrMonth: 110000, midPkrMonth: 220000, seniorPkrMonth: 400000 },
  },
  'car-4': {
    hiringSectors: ['Power & utilities', 'Telecom OEMs', 'Manufacturing plants', 'EPCs / construction firms', 'Embedded / IoT product companies'],
    postgraduatePaths: [
      { degree: 'MS Electrical / Computer Engineering', test: 'GAT Subject / General', note: 'PEC registration still required for practice titles' },
      { degree: 'MBA (tech management)', test: 'University test', note: 'Move into project or product leadership' },
    ],
    salaryBands: { entryPkrMonth: 90000, midPkrMonth: 180000, seniorPkrMonth: 300000 },
  },
  'car-5': {
    hiringSectors: ['Big Four / audit firms', 'Commercial banks', 'Corporate finance teams', 'Tax & advisory boutiques', 'Fintech & ERP consultancies'],
    postgraduatePaths: [
      { degree: 'CA / ACCA completion', test: 'ICAP / ACCA papers', note: 'Articleship is the main postgraduate path' },
      { degree: 'MBA / MS Finance', test: 'University test / GAT', note: 'Useful after BBA for leadership roles' },
    ],
    salaryBands: { entryPkrMonth: 100000, midPkrMonth: 250000, seniorPkrMonth: 500000 },
  },
  'car-6': {
    hiringSectors: ['Pharmaceutical manufacturing', 'Hospital pharmacies', 'Regulatory / DRAP-linked roles', 'Biotech labs', 'Medical sales & medical affairs'],
    postgraduatePaths: [
      { degree: 'MPhil / MS Pharmacy or Biotech', test: 'GAT Subject', note: 'Research, QA, and academia' },
      { degree: 'Pharm-D residency / clinical pharmacy diplomas', test: 'Hospital selection', note: 'Clinical track after Pharm-D' },
    ],
    salaryBands: { entryPkrMonth: 75000, midPkrMonth: 150000, seniorPkrMonth: 250000 },
  },
  'car-7': {
    hiringSectors: ['Digital agencies', 'Product design teams', 'Media & advertising', 'E-commerce brands', 'Freelance marketplaces'],
    postgraduatePaths: [
      { degree: 'MS Design / HCI (where offered)', test: 'Portfolio + university test', note: 'Portfolio often weighs more than the degree title' },
      { degree: 'Specialist certificates (UX, motion, brand)', test: 'Course assessments', note: 'Common industry upskilling path' },
    ],
    salaryBands: { entryPkrMonth: 80000, midPkrMonth: 180000, seniorPkrMonth: 350000 },
  },
  'car-8': {
    hiringSectors: ['Industrial plants', 'HVAC contractors', 'Solar EPCs', 'Textile / auto factories', 'TEVTA / GCT instructor roles'],
    postgraduatePaths: [
      { degree: 'DAE → BE lateral entry', test: 'University lateral merit', note: '2nd-year entry into related engineering technology degrees' },
      { degree: 'Advanced TEVTA / NAVTTC diplomas', test: 'Institute admission', note: 'Supervisory and PLC specialisation' },
    ],
    salaryBands: { entryPkrMonth: 65000, midPkrMonth: 120000, seniorPkrMonth: 200000 },
  },
};

export function withEmployability(career) {
  const extra = CAREER_EMPLOYABILITY[career.id] || {};
  return {
    ...career,
    hiringSectors: career.hiringSectors || extra.hiringSectors || [career.category || 'General industry'],
    postgraduatePaths: career.postgraduatePaths || extra.postgraduatePaths || [],
    salaryBands: career.salaryBands || extra.salaryBands || {
      entryPkrMonth: career.avgSalaryPkrMonth || 0,
      midPkrMonth: career.avgMidSalaryPkr || career.avgSalaryPkrMonth || 0,
      seniorPkrMonth: career.avgSalaryPkrSenior || career.avgLeadSalaryPkr || 0,
    },
  };
}
