/**
 * The FAQ and help-centre content (Product Owner mock, 14 December 2026).
 *
 * Every answer states what the product does today, so the counts on both pages are the real
 * number of answers each category holds. The wording follows the help record the CMS seeded
 * (`supabase/migrations/20261130120000_static_page_cms.sql`) and the teach page's terms: a 75%
 * instructor share, a five-business-day application review and a two-business-day support reply.
 */

export type IconName = 'general' | 'courses' | 'payments' | 'account' | 'award' | 'teach' | 'technical' | 'others';

export type FaqItem = {
  /** Unique anchor, so `/faq#<id>` opens the right answer from the help centre. */
  id: string;
  question: string;
  answer: string;
  /** Set where a fuller page already answers it. */
  href?: { label: string; url: string };
};

export type FaqCategory = {
  id: string;
  title: string;
  icon: IconName;
  description: string;
  items: FaqItem[];
};

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: 'general',
    title: 'General Questions',
    icon: 'general',
    description: 'What SkillNation is, and how to start.',
    items: [
      {
        id: 'general-what-is-skillnation',
        question: 'What is SkillNation?',
        answer:
          'SkillNation is a digital learning platform. Instructors publish courses, and learners study them at their own pace. Every course page shows what the course covers, who teaches it and its price.',
      },
      {
        id: 'general-free-to-join',
        question: 'Is SkillNation free to join?',
        answer:
          'Yes. An account costs nothing, and free courses start as soon as you sign in. A paid course shows its price on its card and on its page before you buy.',
      },
      {
        id: 'general-create-account',
        question: 'How do I create an account?',
        answer:
          'Choose Register, then enter your name, email address and a password. Open the verification link we email you, and your account is ready. You must sign in to start a course or keep your progress.',
      },
    ],
  },
  {
    id: 'courses',
    title: 'Courses & Learning',
    icon: 'courses',
    description: 'Enrolling, lessons and progress.',
    items: [
      {
        id: 'courses-enrol',
        question: 'How do I enrol in a course?',
        answer:
          'Open a course page and choose the enrol or start option. Free courses start straight away once you are signed in. A paid course needs a completed purchase first.',
      },
      {
        id: 'courses-progress',
        question: 'Will my progress be saved?',
        answer:
          'Yes. Lesson completion and your playback position are saved to your account, so you can stop at any point and continue where you left off.',
      },
      {
        id: 'courses-cannot-open',
        question: 'Why can’t I open a lesson?',
        answer:
          'Some lessons are only open to signed-in learners who are enrolled or entitled to that course. Check that you are signed in and that the course is in your dashboard.',
      },
      {
        id: 'courses-access-length',
        question: 'How long do I have access to a course?',
        answer:
          'A course you are enrolled in stays in your dashboard. If an instructor unpublishes a course, learners who already paid keep their access.',
      },
    ],
  },
  {
    id: 'payments',
    title: 'Payments & Billing',
    icon: 'payments',
    description: 'Prices, receipts and refunds.',
    items: [
      {
        id: 'payments-methods',
        question: 'What payment methods are supported?',
        answer:
          'Paid purchases and receipts are being rolled out. Free courses need no payment, and a paid course shows its price and currency before you confirm an order.',
      },
      {
        id: 'payments-receipt',
        question: 'Where can I find a receipt?',
        answer:
          'Your orders and their receipts are in the Purchases area of your dashboard.',
      },
      {
        id: 'payments-refund',
        question: 'How do refunds work?',
        answer:
          'The refund rules are set out on the Refund policy page. To ask for a refund, send a message through the Contact page and include your order reference.',
        href: { label: 'Read the refund policy', url: '/refunds' },
      },
    ],
  },
  {
    id: 'account',
    title: 'Account Management',
    icon: 'account',
    description: 'Sign-in, profile and data.',
    items: [
      {
        id: 'account-password',
        question: 'How do I reset my password?',
        answer:
          'Use the “Forgot password” link on the sign-in page. We send a reset link if an account exists for that email address.',
      },
      {
        id: 'account-profile',
        question: 'How do I update my profile?',
        answer:
          'Open Profile and settings from your dashboard. There you can change your display name, bio and language, change your password and request a copy of your data.',
      },
      {
        id: 'account-deactivate',
        question: 'What happens if I deactivate my account?',
        answer:
          'Deactivating signs you out and blocks sign-in. Your learning and account records are kept in line with the Privacy policy.',
        href: { label: 'Read the privacy policy', url: '/privacy' },
      },
    ],
  },
  {
    id: 'certificates',
    title: 'Certificates & Achievements',
    icon: 'award',
    description: 'Course certificates and records.',
    items: [
      {
        id: 'certificates-available',
        question: 'Can I get a certificate?',
        answer:
          'Some courses offer a certificate. When you complete one, the certificate appears under My Certificates in your dashboard, and anyone can verify it with its certificate ID.',
      },
      {
        id: 'certificates-finished',
        question: 'How do I know I finished a course?',
        answer:
          'Each lesson you complete is ticked in the course outline, and the course card in your dashboard shows how far through the course you are.',
      },
    ],
  },
  {
    id: 'instructors',
    title: 'Instructor Questions',
    icon: 'teach',
    description: 'Applying, earning and reviews.',
    items: [
      {
        id: 'instructors-apply',
        question: 'How do I become an instructor?',
        answer:
          'Apply from the Instructor Application page while signed in with a verified email. Give your headline, your expertise, your teaching experience, a sample course outline and a link to your portfolio. The team reviews the application within five business days.',
        href: { label: 'Apply to teach', url: '/instructor/apply' },
      },
      {
        id: 'instructors-earn',
        question: 'How much do instructors earn?',
        answer:
          'An instructor keeps 75% of the net course price. The platform keeps 25%. Earnings settle after the refund window and can be withdrawn from your earnings area once the balance reaches the minimum.',
      },
      {
        id: 'instructors-review',
        question: 'How long does course review take?',
        answer:
          'Every course passes moderation before it goes live. An instructor sees the reviewer’s decision and, when a course comes back, the notes to fix.',
      },
      {
        id: 'instructors-ownership',
        question: 'Who owns the courses I create?',
        answer:
          'You keep the rights to your course material. SkillNation holds a licence to host it and show it to learners while the course is published.',
      },
    ],
  },
  {
    id: 'technical',
    title: 'Technical Support',
    icon: 'technical',
    description: 'Browsers, video and email.',
    items: [
      {
        id: 'technical-browser',
        question: 'Which browsers work best?',
        answer:
          'Use a current version of Chrome, Edge, Firefox or Safari, and keep it up to date. Lessons and the dashboard use modern web features.',
      },
      {
        id: 'technical-video',
        question: 'A lesson will not play. What can I do?',
        answer:
          'Check that you are signed in and enrolled, then reload the page. If it still fails, send a message through the Contact page with the course name and the lesson title.',
      },
      {
        id: 'technical-email',
        question: 'I did not get the verification email.',
        answer:
          'Look in your spam folder first. If it is not there, open the verification page and ask for a new link. A link expires, so use the newest one.',
        href: { label: 'Open the verification page', url: '/verify' },
      },
    ],
  },
  {
    id: 'others',
    title: 'Others',
    icon: 'others',
    description: 'Referrals, support and privacy.',
    items: [
      {
        id: 'others-referrals',
        question: 'How do referrals work?',
        answer:
          'Your referral link and code are on the Referrals page of your dashboard. A friend who joins through your link is tracked to your account, and the page shows how many registered and qualified.',
        href: { label: 'Open referrals', url: '/referrals' },
      },
      {
        id: 'others-contact',
        question: 'How do I contact support?',
        answer:
          'Use the form on the Contact page. Every message gets a reference ID, and we aim to reply within two business days.',
        href: { label: 'Contact us', url: '/contact' },
      },
      {
        id: 'others-data',
        question: 'Is my data safe?',
        answer:
          'We collect only what the service needs, and we do not sell your information. The Privacy policy explains what we store and how to request a copy of your data.',
        href: { label: 'Read the privacy policy', url: '/privacy' },
      },
    ],
  },
];

export const FAQ_ITEM_COUNT = FAQ_CATEGORIES.reduce((total, category) => total + category.items.length, 0);

/** The four answers the help centre lists first; each opens on the FAQ page. */
export const POPULAR_ARTICLES = [
  'courses-enrol',
  'payments-refund',
  'instructors-apply',
  'account-password',
] as const;

export function findFaqItem(id: string): { item: FaqItem; category: FaqCategory } | null {
  for (const category of FAQ_CATEGORIES) {
    const item = category.items.find((entry) => entry.id === id);
    if (item) return { item, category };
  }
  return null;
}

/** Plain-text search over a question and its answer, used by the FAQ page. */
export function matchesQuery(item: FaqItem, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return `${item.question} ${item.answer}`.toLowerCase().includes(needle);
}
