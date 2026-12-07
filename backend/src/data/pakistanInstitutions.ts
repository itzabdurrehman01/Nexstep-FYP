/**
 * Extra names for the "School / college / university" dropdown, grouped by stage.
 * These are real Pakistani institutions (HEC-recognised universities, well-known
 * colleges, school systems and technical colleges). They only feed the dropdown:
 * detailed university data (fees, merit, programs) stays in the universities table.
 * Students can always type an institution that is not listed.
 */
import type { InstitutionOption } from './institutions.js';

const list = (hint: string, names: string[]): InstitutionOption[] => names.map((name) => ({ name, hint }));

export const MORE_UNIVERSITIES: InstitutionOption[] = [
  // Islamabad / Rawalpindi
  ...list('Islamabad', [
    'Quaid-i-Azam University', 'Allama Iqbal Open University', 'International Islamic University Islamabad',
    'COMSATS University Islamabad', 'National University of Sciences and Technology (NUST)', 'Air University',
    'Bahria University', 'National University of Modern Languages (NUML)', 'Pakistan Institute of Engineering and Applied Sciences (PIEAS)',
    'Institute of Space Technology', 'Federal Urdu University of Arts, Science and Technology', 'Shaheed Zulfiqar Ali Bhutto Medical University',
    'National Defence University', 'Capital University of Science and Technology (CUST)', 'Riphah International University',
    'Foundation University Islamabad', 'Pakistan Institute of Development Economics (PIDE)', 'National Skills University',
    'Shifa Tameer-e-Millat University', 'Preston University', 'Iqra University Islamabad Campus',
    'SZABIST Islamabad Campus', 'FAST-NUCES Islamabad Campus', 'National University of Medical Sciences (NUMS)',
  ]),
  ...list('Rawalpindi / Taxila / Wah', [
    'Fatima Jinnah Women University', 'PMAS Arid Agriculture University', 'Rawalpindi Medical University',
    'Rawalpindi Women University', 'University of Engineering and Technology Taxila', 'HITEC University',
    'University of Wah', 'Kohsar University Murree',
  ]),
  // Punjab
  ...list('Lahore', [
    'University of the Punjab', 'University of Engineering and Technology (UET) Lahore', 'Government College University Lahore',
    'Lahore College for Women University', 'Kinnaird College for Women', 'Forman Christian College (A Chartered University)',
    'University of Health Sciences Lahore', 'King Edward Medical University', 'Fatima Jinnah Medical University',
    'University of Veterinary and Animal Sciences', 'Information Technology University (ITU)', 'University of Education',
    'National College of Arts', 'Virtual University of Pakistan', 'Lahore University of Management Sciences (LUMS)',
    'University of Management and Technology (UMT)', 'University of Central Punjab', 'The University of Lahore',
    'Lahore School of Economics', 'Beaconhouse National University', 'The Superior University', 'Lahore Garrison University',
    'Minhaj University Lahore', 'Hajvery University', 'University of South Asia', 'Lahore Leads University',
    'FAST-NUCES Lahore Campus', 'University of Home Economics', 'Punjab Tianjin University of Technology',
    'University of Child Health Sciences', 'Pakistan Institute of Fashion and Design (PIFD)', 'Qarshi University',
    'Lahore University of Biological and Applied Sciences', 'Green International University', 'COMSATS University Lahore Campus',
    'Institute of Management Sciences (Pak-AIMS)', 'Government College University Lahore (Kala Shah Kaku Campus)',
  ]),
  ...list('Faisalabad', [
    'University of Agriculture Faisalabad', 'Government College University Faisalabad', 'Government College Women University Faisalabad',
    'National Textile University', 'Faisalabad Medical University', 'The University of Faisalabad', 'Riphah International University Faisalabad Campus',
    'FAST-NUCES Chiniot-Faisalabad Campus',
  ]),
  ...list('Multan', [
    'Bahauddin Zakariya University', 'Women University Multan', 'Muhammad Nawaz Sharif University of Agriculture',
    'Muhammad Nawaz Sharif University of Engineering and Technology', 'Nishtar Medical University', 'Emerson University Multan',
    'NFC Institute of Engineering and Technology', 'Times Institute Multan', 'Institute of Southern Punjab',
  ]),
  ...list('Bahawalpur / Rahim Yar Khan', [
    'The Islamia University of Bahawalpur', 'Cholistan University of Veterinary and Animal Sciences',
    'Government Sadiq College Women University', 'Khwaja Fareed University of Engineering and Information Technology',
  ]),
  ...list('Punjab', [
    'University of Sargodha', 'University of Gujrat', 'University of Sialkot', 'Government College Women University Sialkot',
    'University of Narowal', 'University of Okara', 'University of Sahiwal', 'Ghazi University Dera Ghazi Khan',
    'Mir Chakar Khan Rind University', 'University of Jhang', 'Thal University Bhakkar', 'University of Mianwali',
    'University of Chakwal', 'Baba Guru Nanak University Nankana Sahib', 'University of Layyah',
    'Punjab University of Technology Rasul', 'GIFT University Gujranwala', 'University of Engineering and Technology (UET) Lahore — Gujranwala Campus',
    'Government College University Faisalabad — Sahiwal Campus',
  ]),
  // Sindh
  ...list('Karachi', [
    'University of Karachi', 'NED University of Engineering and Technology', 'Dow University of Health Sciences',
    'Institute of Business Administration (IBA) Karachi', 'Aga Khan University', 'Habib University',
    'Sir Syed University of Engineering and Technology', 'Hamdard University', 'SZABIST Karachi', 'Iqra University',
    'Indus University', 'Institute of Business Management (IoBM)', 'DHA Suffa University',
    'Karachi Institute of Economics and Technology (KIET)', 'Greenwich University', 'Jinnah Sindh Medical University',
    'Dawood University of Engineering and Technology', 'Benazir Bhutto Shaheed University Lyari', 'Sindh Madressatul Islam University',
    'Ziauddin University', 'Baqai Medical University', 'Jinnah University for Women', 'Nazeer Hussain University',
    'Indus Valley School of Art and Architecture', 'Newports Institute of Communications and Economics', 'Textile Institute of Pakistan',
    'Mohammad Ali Jinnah University (MAJU)', 'Karachi School of Business and Leadership', 'FAST-NUCES Karachi Campus',
    'Bahria University Karachi Campus', 'Federal Urdu University Karachi Campus', 'Commecs Institute of Business and Emerging Sciences',
  ]),
  ...list('Hyderabad / Jamshoro', [
    'University of Sindh', 'Mehran University of Engineering and Technology', 'Liaquat University of Medical and Health Sciences',
    'Isra University', 'Sindh Agriculture University Tandojam', 'Shaheed Allah Bux Soomro University of Art, Design and Heritages',
    'Government College University Hyderabad',
  ]),
  ...list('Sindh', [
    'Shah Abdul Latif University Khairpur', 'Sukkur IBA University', 'Shaheed Mohtarma Benazir Bhutto Medical University Larkana',
    'Quaid-e-Awam University of Engineering, Science and Technology Nawabshah', 'Peoples University of Medical and Health Sciences for Women Nawabshah',
    'Shaheed Benazir Bhutto University Shaheed Benazirabad', 'Begum Nusrat Bhutto Women University Sukkur',
    'University of Sufism and Modern Sciences Bhitshah', 'Shaikh Ayaz University Shikarpur', 'Mehran University — SZAB Campus Khairpur',
  ]),
  // Khyber Pakhtunkhwa
  ...list('Peshawar', [
    'University of Peshawar', 'University of Engineering and Technology (UET) Peshawar', 'Khyber Medical University',
    'Islamia College Peshawar', 'The University of Agriculture Peshawar', 'Shaheed Benazir Bhutto Women University',
    'Institute of Management Sciences (IMSciences)', 'CECOS University', 'City University of Science and Information Technology',
    'Sarhad University of Science and Information Technology', 'Qurtuba University of Science and Information Technology',
    'Iqra National University', 'Gandhara University', 'Abasyn University', 'FAST-NUCES Peshawar Campus',
  ]),
  ...list('Khyber Pakhtunkhwa', [
    'Northern University Nowshera', 'Abdul Wali Khan University Mardan', 'Women University Mardan',
    'University of Engineering and Technology Mardan', 'Hazara University Mansehra', 'Abbottabad University of Science and Technology',
    'COMSATS University Abbottabad Campus', 'University of Swat', 'University of Malakand', 'Shaheed Benazir Bhutto University Sheringal',
    'Kohat University of Science and Technology', 'Gomal University', 'University of Science and Technology Bannu',
    'Women University Swabi', 'University of Swabi', 'Bacha Khan University Charsadda', 'University of Haripur',
    'University of Chitral', 'University of Buner', 'University of Lakki Marwat', 'Khushal Khan Khattak University Karak',
    'Ghulam Ishaq Khan Institute of Engineering Sciences and Technology (GIKI)', 'Pak-Austria Fachhochschule Institute of Applied Sciences and Technology',
    'FATA University Kohat', 'University of Engineering and Technology Peshawar — Abbottabad Campus',
  ]),
  // Balochistan
  ...list('Balochistan', [
    'University of Balochistan', 'Balochistan University of Information Technology, Engineering and Management Sciences (BUITEMS)',
    'Sardar Bahadur Khan Women\'s University', 'Balochistan University of Engineering and Technology Khuzdar',
    'Lasbela University of Agriculture, Water and Marine Sciences', 'University of Turbat', 'University of Loralai',
    'Bolan University of Medical and Health Sciences', 'University of Gwadar', 'Al-Hamd Islamic University', 'University of Makran',
  ]),
  // Azad Jammu & Kashmir and Gilgit-Baltistan
  ...list('Azad Jammu & Kashmir', [
    'University of Azad Jammu and Kashmir', 'Mirpur University of Science and Technology (MUST)', 'University of Poonch Rawalakot',
    'Women University of Azad Jammu and Kashmir Bagh', 'University of Management Sciences and Information Technology Kotli',
    'Mohi-ud-Din Islamic University', 'Al-Khair University',
  ]),
  ...list('Gilgit-Baltistan', ['Karakoram International University', 'University of Baltistan Skardu']),
];

export const MORE_COLLEGES: InstitutionOption[] = [
  ...list('Lahore', [
    'Government Islamia College Civil Lines', 'Government MAO Graduate College', 'Government Dyal Singh Graduate College',
    'Government Science College Wahdat Road', 'Queen Mary Graduate College', 'APWA Government College for Women',
    'Government College for Women Gulberg', 'Forman Christian College (Intermediate)', 'Government College University Lahore (Intermediate)',
    'Kinnaird College for Women (Intermediate)', 'Lahore College for Women University (Intermediate)', 'Crescent Model Higher Secondary School',
    'Central Model School', 'Lahore American School',
  ]),
  ...list('Rawalpindi / Islamabad', [
    'Government Asghar Mall College', 'Government Viqar-un-Nisa Post Graduate College for Women', 'F.G. Sir Syed College',
    'Islamabad College for Boys G-6/3', 'Bahria College Islamabad', 'Fazaia College of Education for Women',
    'Army Public School & College', 'Roots IVY International College', 'Military College Murree', 'Lawrence College Ghora Gali',
  ]),
  ...list('Punjab', [
    'Government College University Faisalabad (Intermediate)', 'Government Postgraduate College Sahiwal',
    'Government Emerson College Multan', 'Government Sadiq Egerton College Bahawalpur', 'Government Postgraduate College Sargodha',
    'Government Zamindar Postgraduate College Gujrat', 'Government Murray College Sialkot', 'Government Postgraduate College Jhelum',
    'Government Postgraduate College Gujranwala', 'Cadet College Jhelum', 'Military College Jhelum', 'Cadet College Chakwal (Choa Saidan Shah)',
    'Punjab Daanish School & Centre of Excellence', 'Concordia Colleges', 'Unique Group of Institutions', 'Allied School (Higher Secondary)',
  ]),
  ...list('Karachi', [
    'Government Premier College Nazimabad', 'Government College for Men Nazimabad', 'Sir Syed Government Girls College',
    'St. Joseph\'s College for Women', 'St. Patrick\'s Government College', 'Pakistan Shipowners\' Government College',
    'Government College of Commerce and Economics', 'Nixor College', 'Aga Khan Higher Secondary School', 'Habib Public School (Intermediate)',
    'Bahria College Karachi', 'Cadet College Malir', 'Karachi American School',
  ]),
  ...list('Sindh', [
    'Government College Kali Mori Hyderabad', 'Government Islamia College Sukkur', 'Cadet College Larkana', 'Cadet College Sanghar',
    'Public School Hyderabad',
  ]),
  ...list('Khyber Pakhtunkhwa', [
    'Government College Peshawar', 'Peshawar Public School and College', 'Cadet College Kohat', 'Cadet College Razmak',
    'Cadet College Wana', 'Army Burn Hall College Abbottabad', 'Abbottabad Public School', 'Government Postgraduate College Mardan',
    'Government Postgraduate Jahanzeb College Swat', 'Government Postgraduate College Abbottabad',
  ]),
  ...list('Balochistan', [
    'Government Science College Quetta', 'Tameer-e-Nau Public College Quetta', 'Cadet College Ormara', 'Cadet College Mastung',
    'Balochistan Residential College Loralai',
  ]),
  ...list('AJK / Gilgit-Baltistan', ['Cadet College Palandri', 'Government Boys Degree College Gilgit', 'Government Postgraduate College Mirpur']),
];

export const MORE_SCHOOLS: InstitutionOption[] = [
  ...list('Nationwide', [
    'The Citizens Foundation (TCF) School', 'Punjab Daanish School', 'Federal Government Educational Institutions (Cantt/Garrison)',
    'Garrison Academy', 'Punjab Education Foundation partner school', 'Unique Science Academy / Unique School',
    'Concordia School', 'Siddeeq Public School', 'Read Foundation School',
  ]),
  ...list('Lahore', [
    'Crescent Model Higher Secondary School', 'Central Model School', 'Sacred Heart High School', 'Cathedral School',
    'Lahore American School', 'Government Central Model School',
  ]),
  ...list('Karachi', [
    'Bay View High School', 'Foundation Public School', 'Mama Parsi Girls Secondary School', 'BVS Parsi High School',
    'The Generation\'s School', 'Happy Palace Grammar School', 'Shahwilayat Public School', 'St. Joseph\'s Convent School',
    'St. Michael\'s Convent School', 'Karachi American School', 'Aga Khan School',
  ]),
  ...list('Islamabad / Rawalpindi', [
    'International School of Islamabad', 'Islamabad College for Boys', 'Presentation Convent High School Rawalpindi',
    'St. Mary\'s Academy Rawalpindi', 'Silver Oaks School', 'Lawrence College Ghora Gali',
  ]),
  ...list('Khyber Pakhtunkhwa', ['Peshawar Public School and College', 'Burn Hall School Abbottabad', 'Abbottabad Public School']),
  ...list('Balochistan', ['St. Francis Grammar School Quetta', 'Tameer-e-Nau Public School Quetta']),
];

export const MORE_POLYTECHNICS: InstitutionOption[] = [
  { name: 'Government College of Technology, Taxila', hint: 'Taxila' },
  { name: 'Government College of Technology, Multan', hint: 'Multan' },
  { name: 'Government College of Technology, Sahiwal', hint: 'Sahiwal' },
  { name: 'Government College of Technology, SITE Karachi', hint: 'Karachi' },
  { name: 'Government College of Technology, Hyderabad', hint: 'Hyderabad' },
  { name: 'Government College of Technology, Peshawar', hint: 'Peshawar' },
  { name: 'Government Polytechnic Institute, Quetta', hint: 'Quetta' },
  { name: 'Punjab TEVTA institute (your city)', hint: 'Punjab' },
  { name: 'KP TEVTA institute (your city)', hint: 'Khyber Pakhtunkhwa' },
  { name: 'Sindh TEVTA institute (your city)', hint: 'Sindh' },
  { name: 'NAVTTC partner institute (your city)', hint: 'Nationwide' },
];

/** Keeps the first of any names that match after lower-casing and dropping punctuation. */
export function mergeUnique(...groups: InstitutionOption[][]): InstitutionOption[] {
  const seen = new Set<string>();
  const out: InstitutionOption[] = [];
  for (const o of groups.flat()) {
    const key = o.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(o);
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
