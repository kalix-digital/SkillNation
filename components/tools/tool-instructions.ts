/** Seeded Free Tools slugs and their "How it works" instructions (SN-FS-TOOLS-001 §6/§7). */
export const TOOL_SLUGS = [
  'cgpa-calculator',
  'gpa-calculator',
  'waec-grade-calculator',
  'jamb-score-calculator',
  'percentage-calculator',
  'profit-calculator',
  'vat-calculator',
  'loan-calculator',
  'invoice-generator',
  'word-counter',
  'text-formatter',
  'qr-code-generator',
  'cv-builder',
  'career-interest-assessment',
  'password-generator',
  'json-formatter',
  'colour-palette-generator',
  'paint-calculator',
  'farm-profit-calculator',
  'construction-material-estimator',
] as const;

export type ToolSlug = (typeof TOOL_SLUGS)[number];

export const TOOL_INSTRUCTIONS: Record<ToolSlug, string[]> = {
  'cgpa-calculator': [
    'Choose a grade from A to F and enter the credit units for each course.',
    'Add the courses from each semester you want to include.',
    'Press Calculate to get your credit-weighted CGPA on the 5-point scale.',
    'A=5, B=4, C=3, D=2, E=1, F=0. Credits must be 0.5 to 10.',
  ],
  'gpa-calculator': [
    'Choose the 4.0 or 5.0 grade scale.',
    'Enter each course grade and its credit units.',
    'Press Calculate to get your credit-weighted GPA, rounded to 2 decimals.',
  ],
  'waec-grade-calculator': [
    'Add each subject and choose its grade from A1 to F9.',
    'Press Calculate to see the subject count, aggregate and average grade.',
    'A1=1 up to F9=9. This is a planning estimate, not an official result.',
  ],
  'jamb-score-calculator': [
    'Enter your English score and three other subject scores, each out of 100.',
    'Press Calculate to see your total out of 400 and your average.',
    'A score outside 0 to 100 or a missing subject is refused.',
  ],
  'percentage-calculator': [
    'Pick one of the three modes: percentage of a number, X as a percentage of Y, or percentage change.',
    'Enter the two numbers and press Calculate.',
    'Results are rounded to 4 decimals. Division by zero is refused.',
  ],
  'profit-calculator': [
    'Enter your cost price and selling price in naira.',
    'Press Calculate to see profit or loss, margin and markup.',
    'Margin and markup need cost and selling prices above zero. Results round half-up to 2 decimals.',
  ],
  'vat-calculator': [
    'Enter an amount in naira.',
    'Choose Add 7.5% VAT, or Remove VAT when the amount already includes VAT.',
    'Press Calculate to see the net amount, VAT and total, rounded to 2 decimals.',
  ],
  'loan-calculator': [
    'Enter the principal, the annual interest rate and the term in months.',
    'Press Calculate to see the monthly payment, total repaid and total interest.',
    'At 0% interest the principal is split evenly across the months.',
  ],
  'invoice-generator': [
    'Fill in your business details, client details, invoice number, date and line items.',
    'Press Create invoice to add each line and the invoice total.',
    'Choose Download PDF to save the invoice from your browser. Nothing is uploaded or saved.',
  ],
  'word-counter': [
    'Paste or type your text.',
    'Press Count to see words, characters with and without spaces, sentences and paragraphs.',
    'Reading time uses 200 words per minute, rounded up to the nearest minute.',
  ],
  'text-formatter': [
    'Paste your text and choose an action.',
    'Press Format to trim, collapse spaces, remove extra blank lines or change case.',
    'Unicode text is preserved and the result is shown ready to copy.',
  ],
  'qr-code-generator': [
    'Enter the text or URL you want to encode and choose an image size.',
    'Press Generate to draw the QR code in your browser.',
    'Download the code as PNG or SVG. The encoded text is shown under the code.',
  ],
  'cv-builder': [
    'Enter your name, contact details, summary, experience, education and skills.',
    'Press Build CV to see the clean one-column CV.',
    'Download the PDF or print it before you leave the page. Nothing is saved.',
  ],
  'career-interest-assessment': [
    'For each of the 9 either-or choices, pick the activity you like more.',
    'Press See my top three types to score your 18 answers across six interest types.',
    'The result is guidance only, ties follow a fixed order, and nothing is saved.',
  ],
  'password-generator': [
    'Choose a length from 8 to 64 and select the character sets you want.',
    'Optionally exclude ambiguous characters such as 0, O, 1, l, I and |.',
    'Press Generate password. The browser secure random generator runs on your device only.',
  ],
  'json-formatter': [
    'Paste JSON text and choose format or minify.',
    'Press the action button. Format adds a 2-space indent; minify removes extra whitespace.',
    'Invalid JSON shows the parser error without guessing a fix.',
  ],
  'colour-palette-generator': [
    'Type a hex colour or pick one with the colour picker.',
    'Press Generate palette to make tints and shades at 12-point lightness steps.',
    'Each colour shows its contrast against white and black, with AA when normal-text contrast is at least 4.5:1.',
  ],
  'paint-calculator': [
    'Enter the room perimeter, wall height, number of coats and deductions for doors and windows.',
    'Check the coverage per litre (default 10 m²/L) and press Calculate.',
    'The tool shows litres rounded up to 0.5 L and a suggested mix of 4 L, 10 L and 20 L packs.',
  ],
  'farm-profit-calculator': [
    'Enter yield in kilograms, selling price per kilogram and your cost lines in naira.',
    'Optionally enter the farm area in hectares.',
    'Press Calculate to see revenue, total cost, profit or loss, margin and profit per hectare.',
  ],
  'construction-material-estimator': [
    'Enter the length, width and thickness in metres and choose a mix ratio.',
    'Press Calculate to see wet volume, dry volume, cement bags, sand and gravel.',
    'Dry volume is wet volume × 1.54. Sand and gravel round up to 0.1 m³.',
  ],
};
