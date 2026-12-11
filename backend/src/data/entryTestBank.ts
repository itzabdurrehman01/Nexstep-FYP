/**
 * Additional practice questions for the entry tests (MDCAT, NUMS, ECAT, NUST NET,
 * NTS-NAT, GAT), so repeat attempts don't keep showing the same few items.
 * Inserted once at startup; questions already in the bank are skipped.
 */
import { pool } from '../routes/db.js';
import { balanceOptions } from './answerBalance.js';
import { MORE_BANK } from './entryTestBankMore.js';

// [subject, difficulty, question, A, B, C, D, correct, explanation]
type Q = [string, string, string, string, string, string, string, 'A' | 'B' | 'C' | 'D', string];

const BANK: Record<string, Q[]> = {
  MDCAT: [
    ['Biology', 'Easy', 'Which blood vessel carries oxygenated blood from the lungs to the heart?', 'Pulmonary artery', 'Pulmonary vein', 'Aorta', 'Vena cava', 'B', 'Pulmonary veins return oxygenated blood to the left atrium.'],
    ['Biology', 'Easy', 'The functional unit of the kidney is the:', 'Neuron', 'Nephron', 'Alveolus', 'Villus', 'B', 'Each kidney has about a million nephrons that filter blood.'],
    ['Biology', 'Medium', 'Which hormone is released by the posterior pituitary?', 'Insulin', 'Oxytocin', 'Thyroxine', 'Cortisol', 'B', 'The posterior pituitary releases oxytocin and ADH.'],
    ['Biology', 'Medium', 'DNA replication is described as:', 'Conservative', 'Semi-conservative', 'Dispersive', 'Non-conservative', 'B', 'Each new DNA molecule keeps one original strand (Meselson–Stahl).'],
    ['Biology', 'Easy', 'Which organelle contains hydrolytic (digestive) enzymes?', 'Ribosome', 'Golgi body', 'Lysosome', 'Centriole', 'C', 'Lysosomes are the cell\'s digestive organelles.'],
    ['Biology', 'Easy', 'How many chambers does the human heart have?', '2', '3', '4', '5', 'C', 'Two atria and two ventricles.'],
    ['Chemistry', 'Medium', 'What is the pH of a 0.01 M HCl solution?', '1', '2', '3', '12', 'B', '[H⁺] = 10⁻², so pH = 2.'],
    ['Chemistry', 'Medium', 'Which element has the highest first ionisation energy?', 'Sodium', 'Magnesium', 'Neon', 'Helium', 'D', 'Helium holds its electrons most tightly of all elements.'],
    ['Chemistry', 'Easy', 'The functional group of an aldehyde is:', '–OH', '–CHO', '–COOH', '–NH₂', 'B', 'Aldehydes contain the –CHO group.'],
    ['Chemistry', 'Medium', 'The oxidation number of Mn in KMnO₄ is:', '+2', '+4', '+6', '+7', 'D', '+1 + x + 4(−2) = 0, so x = +7.'],
    ['Chemistry', 'Easy', 'P₁V₁ = P₂V₂ at constant temperature is:', 'Charles\'s law', 'Boyle\'s law', 'Avogadro\'s law', 'Graham\'s law', 'B', 'Boyle\'s law: pressure and volume are inversely proportional.'],
    ['Physics', 'Easy', 'The SI unit of electric charge is the:', 'Ampere', 'Volt', 'Coulomb', 'Ohm', 'C', 'Charge is measured in coulombs.'],
    ['Physics', 'Easy', 'A wave has a time period of 0.02 s. Its frequency is:', '20 Hz', '50 Hz', '200 Hz', '0.5 Hz', 'B', 'f = 1/T = 1/0.02 = 50 Hz.'],
    ['Physics', 'Easy', 'Which of these is a vector quantity?', 'Energy', 'Mass', 'Momentum', 'Temperature', 'C', 'Momentum has both magnitude and direction.'],
    ['English', 'Easy', '"He has been working here ___ 2020." Choose the correct word.', 'for', 'since', 'from', 'by', 'B', '"Since" is used with a point in time.'],
    ['Logical Reasoning', 'Easy', 'What comes next: 5, 10, 20, 40, ?', '60', '70', '80', '100', 'C', 'Each number doubles.'],
  ],
  NUMS: [
    ['Biology', 'Easy', 'Photosynthesis takes place in the:', 'Mitochondrion', 'Chloroplast', 'Nucleus', 'Ribosome', 'B', 'Chloroplasts contain chlorophyll.'],
    ['Biology', 'Easy', 'A lack of insulin causes:', 'Anaemia', 'Diabetes mellitus', 'Goitre', 'Rickets', 'B', 'Without insulin, blood glucose stays high.'],
    ['Biology', 'Easy', 'In adults, red blood cells are made in the:', 'Liver', 'Spleen', 'Bone marrow', 'Kidney', 'C', 'Red bone marrow produces RBCs.'],
    ['Biology', 'Easy', 'Which vitamin is made in the skin in sunlight?', 'Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin K', 'C', 'UV light converts a skin precursor into vitamin D.'],
    ['Biology', 'Medium', 'The universal blood donor group is:', 'AB positive', 'A negative', 'O negative', 'B positive', 'C', 'O negative red cells carry no A, B or Rh antigens.'],
    ['Biology', 'Easy', 'The largest gland in the human body is the:', 'Pancreas', 'Liver', 'Thyroid', 'Pituitary', 'B', 'The liver is the largest gland.'],
    ['Chemistry', 'Easy', 'The molar mass of NaCl is about:', '23 g/mol', '35.5 g/mol', '58.5 g/mol', '74.5 g/mol', 'C', '23 + 35.5 = 58.5 g/mol.'],
    ['Chemistry', 'Easy', 'The bond in sodium chloride is:', 'Covalent', 'Ionic', 'Metallic', 'Hydrogen', 'B', 'Na⁺ and Cl⁻ are held by electrostatic attraction.'],
    ['Chemistry', 'Easy', 'Isotopes of an element differ in their number of:', 'Protons', 'Electrons', 'Neutrons', 'Shells', 'C', 'Same protons, different neutrons.'],
    ['Chemistry', 'Medium', 'A catalyst speeds up a reaction by:', 'Raising the temperature', 'Lowering the activation energy', 'Increasing the product amount', 'Changing the equilibrium constant', 'B', 'It provides a lower-energy pathway.'],
    ['Chemistry', 'Medium', 'The hybridisation of carbon in ethene (C₂H₄) is:', 'sp', 'sp²', 'sp³', 'sp³d', 'B', 'Three sigma bonds and one pi bond → sp².'],
    ['Chemistry', 'Easy', 'Which is the strongest acid?', 'HCl', 'CH₃COOH', 'H₂CO₃', 'H₂O', 'A', 'HCl ionises completely in water.'],
    ['Physics', 'Easy', 'Kinetic energy is given by:', 'mgh', '½mv²', 'mv', 'Fd', 'B', 'KE = ½mv².'],
    ['Physics', 'Easy', 'A 2 kg mass moves at 3 m/s. Its momentum is:', '1.5 kg m/s', '5 kg m/s', '6 kg m/s', '9 kg m/s', 'C', 'p = mv = 6 kg m/s.'],
    ['Physics', 'Easy', 'The SI unit of frequency is the:', 'Hertz', 'Second', 'Metre', 'Joule', 'A', '1 Hz = 1 cycle per second.'],
    ['Physics', 'Medium', 'Short-sightedness (myopia) is corrected with a:', 'Convex lens', 'Concave lens', 'Plane mirror', 'Prism', 'B', 'A diverging (concave) lens moves the image back onto the retina.'],
    ['Physics', 'Easy', 'The speed of sound in air at room temperature is about:', '34 m/s', '340 m/s', '3,400 m/s', '3 × 10⁸ m/s', 'B', 'About 340 m/s.'],
    ['English', 'Easy', 'A synonym of "benevolent" is:', 'Cruel', 'Kind', 'Lazy', 'Proud', 'B', 'Benevolent means kind and generous.'],
    ['English', 'Easy', 'Which spelling is correct?', 'Neccessary', 'Necessary', 'Necesary', 'Neccesary', 'B', 'One "c", double "s".'],
    ['English', 'Easy', 'The antonym of "scarce" is:', 'Rare', 'Abundant', 'Small', 'Weak', 'B', 'Scarce means in short supply.'],
  ],
  ECAT: [
    ['Mathematics', 'Easy', 'If f(x) = 2x + 3, then f(2) is:', '5', '6', '7', '8', 'C', '2(2) + 3 = 7.'],
    ['Mathematics', 'Easy', 'The sum of the first 10 natural numbers is:', '45', '50', '55', '100', 'C', 'n(n + 1)/2 = 55.'],
    ['Mathematics', 'Easy', 'cos 60° equals:', '0', '1/2', '√3/2', '1', 'B', 'cos 60° = 1/2.'],
    ['Mathematics', 'Easy', 'd/dx (sin x) equals:', 'cos x', '−cos x', 'sin x', '−sin x', 'A', 'The derivative of sin x is cos x.'],
    ['Mathematics', 'Medium', '∫ (1/x) dx equals:', 'x² + C', 'ln|x| + C', '−1/x² + C', 'eˣ + C', 'B', 'The antiderivative of 1/x is ln|x|.'],
    ['Mathematics', 'Easy', 'In how many ways can the letters of "CAT" be arranged?', '3', '6', '9', '27', 'B', '3! = 6.'],
    ['Physics', 'Medium', 'The escape velocity from the Earth is about:', '7.9 km/s', '9.8 km/s', '11.2 km/s', '15 km/s', 'C', 'About 11.2 km/s.'],
    ['Physics', 'Easy', 'Two 6 Ω resistors in parallel have a total resistance of:', '3 Ω', '6 Ω', '12 Ω', '36 Ω', 'A', '1/R = 1/6 + 1/6, so R = 3 Ω.'],
    ['Physics', 'Medium', 'The work done moving a charge along an equipotential surface is:', 'Maximum', 'Zero', 'Negative', 'Infinite', 'B', 'There is no potential difference, so W = qΔV = 0.'],
    ['Physics', 'Medium', 'The SI unit of magnetic flux is the:', 'Tesla', 'Weber', 'Henry', 'Gauss', 'B', 'Magnetic flux is measured in webers.'],
    ['Chemistry', 'Easy', 'How many moles are in 36 g of water (H₂O = 18 g/mol)?', '1', '2', '3', '18', 'B', '36 ÷ 18 = 2 mol.'],
    ['Chemistry', 'Medium', 'The H–O–H bond angle in water is about:', '90°', '104.5°', '109.5°', '120°', 'B', 'Lone pairs squeeze it below 109.5°.'],
    ['Computer Science', 'Easy', 'Which of these is a programming language?', 'HTML', 'CSS', 'Python', 'JPEG', 'C', 'HTML and CSS are markup/style languages; JPEG is an image format.'],
    ['Computer Science', 'Easy', 'The binary number 1010 equals which decimal number?', '8', '10', '12', '20', 'B', '8 + 2 = 10.'],
    ['English', 'Medium', '"The committee ___ reached a decision." Choose the correct verb.', 'have', 'has', 'are', 'were', 'B', 'A committee acting as one unit takes a singular verb.'],
  ],
  NET: [
    ['Mathematics', 'Easy', 'If 2ˣ = 32, then x is:', '4', '5', '6', '16', 'B', '2⁵ = 32.'],
    ['Mathematics', 'Easy', 'The slope of the line through (1, 2) and (3, 6) is:', '1', '2', '3', '4', 'B', '(6 − 2)/(3 − 1) = 2.'],
    ['Mathematics', 'Easy', 'The roots of x² − 9 = 0 are:', '3 only', '−3 only', '±3', '±9', 'C', 'x² = 9, so x = ±3.'],
    ['Mathematics', 'Easy', 'sin²θ + cos²θ equals:', '0', '1', '2', 'tan θ', 'B', 'A fundamental identity.'],
    ['Mathematics', 'Medium', 'The determinant of the matrix [[2, 3], [1, 4]] is:', '5', '8', '11', '−5', 'A', '2×4 − 3×1 = 5.'],
    ['Mathematics', 'Easy', 'log₂ 64 equals:', '4', '6', '8', '32', 'B', '2⁶ = 64.'],
    ['Mathematics', 'Easy', 'The distance between (0, 0) and (3, 4) is:', '5', '7', '12', '25', 'A', '√(9 + 16) = 5.'],
    ['Mathematics', 'Medium', 'The 5th term of the sequence 2, 6, 18, … is:', '54', '108', '162', '486', 'C', '2 × 3⁴ = 162.'],
    ['Physics', 'Easy', 'Newton\'s second law is:', 'F = mv', 'F = ma', 'F = m/a', 'F = mgh', 'B', 'Force = mass × acceleration.'],
    ['Physics', 'Easy', 'A body falls from rest. Its speed after 2 s (g = 10 m/s²) is:', '5 m/s', '10 m/s', '20 m/s', '40 m/s', 'C', 'v = gt = 20 m/s.'],
    ['Physics', 'Easy', 'The SI unit of pressure is the:', 'Newton', 'Pascal', 'Joule', 'Watt', 'B', '1 Pa = 1 N/m².'],
    ['Physics', 'Easy', 'A 12 V supply is across a 4 Ω resistor. The current is:', '3 A', '8 A', '16 A', '48 A', 'A', 'I = V/R = 3 A.'],
    ['Physics', 'Medium', 'Light travels at 2 × 10⁸ m/s in a medium. Its refractive index is:', '0.67', '1.33', '1.5', '2', 'C', 'n = c/v = 3 × 10⁸ / 2 × 10⁸ = 1.5.'],
    ['Physics', 'Easy', 'Heat can travel through a vacuum by:', 'Conduction', 'Convection', 'Radiation', 'None of these', 'C', 'Radiation needs no medium.'],
    ['Intelligence', 'Easy', 'What comes next: 1, 4, 9, 16, ?', '20', '24', '25', '36', 'C', 'Square numbers: 5² = 25.'],
    ['Intelligence', 'Easy', 'Which is the odd one out?', 'Square', 'Triangle', 'Circle', 'Cube', 'D', 'A cube is three-dimensional; the rest are flat shapes.'],
    ['Intelligence', 'Medium', 'If CAT is coded 3-1-20, how is DOG coded?', '4-15-7', '4-14-7', '3-15-7', '4-15-8', 'A', 'Letters are replaced by their alphabet positions.'],
    ['Intelligence', 'Easy', 'A is taller than B, and B is taller than C. Who is the shortest?', 'A', 'B', 'C', 'Cannot be told', 'C', 'A > B > C.'],
  ],
  'NTS-NAT': [
    ['Quantitative', 'Easy', 'What is 25% of 80?', '15', '20', '25', '32', 'B', '0.25 × 80 = 20.'],
    ['Quantitative', 'Easy', '3/4 + 1/8 equals:', '4/12', '5/8', '7/8', '1', 'C', '6/8 + 1/8 = 7/8.'],
    ['Quantitative', 'Medium', 'After a 20% discount a shirt costs Rs 800. What was the original price?', 'Rs 960', 'Rs 1,000', 'Rs 1,200', 'Rs 1,600', 'B', '0.8 × price = 800, so price = 1,000.'],
    ['Quantitative', 'Easy', 'The average of 5, 10 and 15 is:', '5', '10', '15', '30', 'B', '30 ÷ 3 = 10.'],
    ['Quantitative', 'Easy', '50 is divided in the ratio 2 : 3. The larger part is:', '20', '25', '30', '35', 'C', '3/5 × 50 = 30.'],
    ['Verbal', 'Easy', 'A synonym of "candid" is:', 'Secret', 'Frank', 'Rude', 'Shy', 'B', 'Candid means honest and frank.'],
    ['Verbal', 'Easy', 'The antonym of "expand" is:', 'Grow', 'Contract', 'Extend', 'Spread', 'B', 'Contract means to become smaller.'],
    ['Verbal', 'Easy', '"She is good ___ mathematics." Choose the correct word.', 'in', 'at', 'on', 'with', 'B', '"Good at" a subject or skill.'],
    ['Verbal', 'Easy', 'Book : Library :: Painting : ?', 'Artist', 'Brush', 'Gallery', 'Frame', 'C', 'Books are kept in a library; paintings in a gallery.'],
    ['Verbal', 'Medium', 'Which sentence is correct?', 'Each of the students have a book.', 'Each of the students has a book.', 'Each of the student has books.', 'Each students has a book.', 'B', '"Each" takes a singular verb.'],
    ['Analytical', 'Easy', 'Ali is older than Sara, and Sara is older than Hina. Who is the youngest?', 'Ali', 'Sara', 'Hina', 'Cannot be told', 'C', 'Ali > Sara > Hina.'],
    ['Analytical', 'Easy', 'What comes next: A, C, E, G, ?', 'H', 'I', 'J', 'K', 'B', 'Every second letter.'],
    ['Analytical', 'Easy', 'If day 1 is a Monday, what day is day 10?', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'B', 'Day 8 is Monday again, so day 10 is Wednesday.'],
    ['Analytical', 'Easy', 'You face north and turn right twice. Which way are you facing?', 'East', 'West', 'South', 'North', 'C', 'North → East → South.'],
    ['Analytical', 'Easy', 'Which is the odd one out: 2, 3, 5, 9, 11?', '2', '3', '9', '11', 'C', '9 is not a prime number.'],
  ],
  GAT: [
    ['Quantitative', 'Medium', '15 workers finish a job in 12 days. How long would 20 workers take?', '8 days', '9 days', '10 days', '16 days', 'B', '15 × 12 = 180 worker-days; 180 ÷ 20 = 9.'],
    ['Quantitative', 'Medium', 'A price rises by 10% and then falls by 10%. The net change is:', 'No change', '1% increase', '1% decrease', '2% decrease', 'C', '1.1 × 0.9 = 0.99, a 1% decrease.'],
    ['Quantitative', 'Easy', 'At 60 km/h, how far do you travel in 2.5 hours?', '120 km', '140 km', '150 km', '160 km', 'C', '60 × 2.5 = 150 km.'],
    ['Quantitative', 'Medium', 'Rs 1,000 at 10% compound interest a year becomes how much after 2 years?', 'Rs 1,200', 'Rs 1,210', 'Rs 1,100', 'Rs 1,221', 'B', '1,000 × 1.1² = 1,210.'],
    ['Quantitative', 'Easy', 'If x + y = 10 and x − y = 4, then x is:', '3', '6', '7', '14', 'C', 'Adding: 2x = 14.'],
    ['Quantitative', 'Easy', 'The probability of heads when tossing a fair coin is:', '0', '1/4', '1/2', '1', 'C', 'Two equally likely outcomes.'],
    ['Verbal', 'Medium', 'A synonym of "ubiquitous" is:', 'Rare', 'Everywhere', 'Ancient', 'Hidden', 'B', 'Ubiquitous means found everywhere.'],
    ['Verbal', 'Easy', 'The antonym of "obscure" is:', 'Vague', 'Clear', 'Dark', 'Hidden', 'B', 'Obscure means unclear or little known.'],
    ['Verbal', 'Easy', 'Doctor : Hospital :: Teacher : ?', 'Student', 'Book', 'School', 'Class', 'C', 'Where each one works.'],
    ['Verbal', 'Medium', 'Which sentence is correct?', 'If I was you, I will apply.', 'If I were you, I would apply.', 'If I am you, I would apply.', 'If I were you, I will apply.', 'B', 'Hypothetical conditionals use "were … would".'],
    ['Verbal', 'Easy', 'The idiom "break the ice" means:', 'To start a conversation', 'To cause trouble', 'To cool down', 'To give up', 'A', 'It means easing the first awkwardness in a conversation.'],
    ['Verbal', 'Easy', 'A synonym of "diligent" is:', 'Lazy', 'Hardworking', 'Careless', 'Slow', 'B', 'Diligent means careful and hardworking.'],
    ['Analytical', 'Medium', 'All roses are flowers. Some flowers fade quickly. Which conclusion definitely follows?', 'All roses fade quickly', 'Some roses fade quickly', 'No rose fades quickly', 'None of these definitely follows', 'D', 'The flowers that fade may not include any roses.'],
    ['Analytical', 'Medium', 'What comes next: 2, 5, 10, 17, 26, ?', '35', '36', '37', '38', 'C', 'n² + 1: 6² + 1 = 37.'],
    ['Analytical', 'Medium', 'A clock seen in a mirror shows 3:00. What is the actual time?', '3:00', '6:00', '9:00', '12:00', 'C', 'A mirror image of 3:00 is read as 9:00.'],
    ['Analytical', 'Medium', 'If APPLE is coded BQQMF, how is MANGO coded?', 'NBOHP', 'NBNHP', 'LZMFN', 'NCOHP', 'A', 'Each letter moves one step forward.'],
    ['Analytical', 'Medium', 'Ahmed is 7th from the top and 13th from the bottom of his class. How many students are there?', '18', '19', '20', '21', 'B', '7 + 13 − 1 = 19.'],
    ['Analytical', 'Easy', 'Which is the odd one out?', 'Lahore', 'Karachi', 'Peshawar', 'Punjab', 'D', 'Punjab is a province; the others are cities.'],
  ],
};

/** Adds the questions above, skipping any the bank already has. Returns how many were added. */
export async function ensureEntryTestBank(): Promise<number> {
  let added = 0;
  for (const [testType, questions] of Object.entries({ ...BANK, ...MORE_BANK })) {
    for (const [i, [subject, difficulty, question, ...rest]] of questions.entries()) {
      // Spread the answer key across A–D so guessing one letter doesn't pay off.
      const [a0, b0, c0, d0, key, explanation] = rest as [string, string, string, string, Q[7], string];
      const { options: [a, b, c, d], correct } = balanceOptions([a0, b0, c0, d0], key, i);
      const r = await pool.query(
        `INSERT INTO entry_test_questions (test_type, subject, difficulty, question, option_a, option_b, option_c, option_d, correct, explanation, marks, negative_marks, is_sample)
         SELECT $1::varchar,$2::varchar,$3::varchar,$4::text,$5::text,$6::text,$7::text,$8::text,$9::char,$10::text,1,0,TRUE
          WHERE NOT EXISTS (SELECT 1 FROM entry_test_questions WHERE test_type = $1::varchar AND question = $4::text)`,
        [testType, subject, difficulty, question, a, b, c, d, correct, explanation]);
      added += r.rowCount ?? 0;
    }
  }
  return added;
}
