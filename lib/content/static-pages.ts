/**
 * R1 static page content records (SN-MOD-001, SN-MOD-018).
 * Policy/help pages render from these records and display a "Last updated" date.
 * CMS-backed editing is deferred to R2; this is the source of truth for R1.
 */

export type StaticSection = {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type StaticPageRecord = {
  slug: 'about' | 'contact' | 'help' | 'terms' | 'privacy' | 'refunds';
  title: string;
  description: string;
  lastUpdated: string; // ISO date
  intro?: string;
  sections: StaticSection[];
  faqs?: { group: string; items: { question: string; answer: string }[] }[];
};

export const STATIC_PAGES: Record<StaticPageRecord['slug'], StaticPageRecord> = {
  about: {
    slug: 'about',
    title: 'About SkillNation',
    description:
      'Learn about SkillNation’s mission to help people build practical skills and give instructors a fair way to teach and earn.',
    lastUpdated: '2026-11-16',
    intro:
      'SkillNation is a digital learning ecosystem built to make practical, high-quality learning accessible while giving knowledgeable people a place to teach and earn.',
    sections: [
      {
        heading: 'Our mission',
        paragraphs: [
          'We help learners invest in knowledge and their future through focused courses in UI/UX design, web development, digital marketing and practical skills.',
          'We believe learning should lead to real capability: clear lessons, honest outcomes and progress you can return to at any time.',
        ],
      },
      {
        heading: 'Our story',
        paragraphs: [
          'SkillNation is built by Kalix Digital Solutions to connect motivated learners with instructors who have real experience to share.',
          'We are starting with a curated catalogue and growing into a marketplace where teaching quality, learner trust and fair earnings go together.',
        ],
      },
      {
        heading: 'Teach on SkillNation',
        paragraphs: [
          'If you have expertise and a course idea that helps people do real work, we want to hear from you. Instructor applications open as the marketplace rolls out.',
        ],
      },
    ],
  },
  contact: {
    slug: 'contact',
    title: 'Contact support',
    description: 'Get help from the SkillNation team. Send us a message and we will get back to you.',
    lastUpdated: '2026-11-16',
    intro:
      'Need help with your account, learning or a course? Send us a message and we’ll respond as soon as we can.',
    sections: [
      {
        heading: 'Before you write',
        paragraphs: [
          'Check the Help centre for quick answers about learning, payments, teaching and your account.',
          'Please don’t include passwords or sensitive payment details in your message.',
        ],
      },
    ],
  },
  help: {
    slug: 'help',
    title: 'Help centre',
    description: 'Find answers about learning, payments, teaching and your SkillNation account.',
    lastUpdated: '2026-11-16',
    intro: 'Answers to common questions about learning on SkillNation, payments, teaching and managing your account.',
    sections: [],
    faqs: [
      {
        group: 'Learning',
        items: [
          {
            question: 'How do I enrol in a course?',
            answer:
              'Open a course page and choose the enrol or start option. Free courses can be started right away once you are signed in; paid courses require a completed purchase when payments are available.',
          },
          {
            question: 'Will my progress be saved?',
            answer:
              'Yes. Your lesson completion and playback position are saved to your account so you can continue where you left off.',
          },
          {
            question: 'Why can’t I open a lesson?',
            answer:
              'Some lessons are only available when you are signed in and enrolled or entitled to the course. Make sure you are logged in and have access to that course.',
          },
        ],
      },
      {
        group: 'Payments',
        items: [
          {
            question: 'What payment methods are supported?',
            answer:
              'Paid purchases and receipts are being rolled out with the payments release. Free courses are available without payment.',
          },
          {
            question: 'Where can I find a receipt?',
            answer:
              'When purchases are enabled, your order history and receipts will be available from your account purchases area.',
          },
        ],
      },
      {
        group: 'Teaching',
        items: [
          {
            question: 'How do I become an instructor?',
            answer:
              'Instructor applications and course authoring open with the instructor marketplace release. You’ll be able to apply, get reviewed and publish courses from your instructor area.',
          },
          {
            question: 'Who owns the courses I create?',
            answer:
              'Course ownership and publishing terms are set out in the instructor agreement provided during onboarding.',
          },
        ],
      },
      {
        group: 'Account',
        items: [
          {
            question: 'How do I reset my password?',
            answer:
              'Use the “Forgot password” link on the sign-in page. We’ll send a reset link if an account exists for that email address.',
          },
          {
            question: 'How do I update my profile or export my data?',
            answer:
              'Go to Profile and settings to update your display name, bio and language, change your password, request a copy of your data, or deactivate your account.',
          },
          {
            question: 'What happens if I deactivate my account?',
            answer:
              'Deactivating your account signs you out and prevents sign-in. Your learning and account records are retained in line with platform policy.',
          },
        ],
      },
    ],
  },
  terms: {
    slug: 'terms',
    title: 'Terms of service',
    description: 'The terms that govern your use of SkillNation.',
    lastUpdated: '2026-11-16',
    intro:
      'These terms explain the rules for using SkillNation. By using the platform you agree to them. Please read them carefully.',
    sections: [
      {
        heading: 'Using SkillNation',
        paragraphs: [
          'You must provide accurate information when creating an account and keep your sign-in details secure. You are responsible for activity that happens through your account.',
          'You may use SkillNation for personal learning and, where applicable, for teaching under the instructor terms. You must not misuse the platform, attempt to access content or data you are not entitled to, or interfere with other users.',
        ],
      },
      {
        heading: 'Courses and content',
        paragraphs: [
          'Course content is provided for your personal learning unless stated otherwise. You may not copy, redistribute or resell course materials without permission.',
          'We may update, unpublish or remove content that does not meet platform standards or legal requirements. Access to paid content is governed by your entitlement and the applicable refund policy.',
        ],
      },
      {
        heading: 'Accounts and access',
        paragraphs: [
          'We may suspend or restrict accounts that breach these terms or pose a risk to users or the platform. You may request deactivation of your account from your profile settings.',
        ],
      },
      {
        heading: 'Liability and changes',
        paragraphs: [
          'SkillNation is provided on an “as available” basis. To the extent permitted by law, we are not liable for indirect losses arising from use of the platform.',
          'We may update these terms from time to time. Material changes will be communicated through the platform or by email where appropriate. Continued use after changes take effect means you accept the updated terms.',
        ],
      },
      {
        heading: 'Contact',
        paragraphs: ['If you have questions about these terms, please contact us through the Contact page.'],
      },
    ],
  },
  privacy: {
    slug: 'privacy',
    title: 'Privacy policy',
    description: 'How SkillNation collects, uses and protects your personal information.',
    lastUpdated: '2026-11-16',
    intro:
      'This policy explains what personal information we collect, how we use it, and the choices you have. We aim to collect only what we need to provide and improve SkillNation.',
    sections: [
      {
        heading: 'Information we collect',
        paragraphs: [
          'We collect information you provide, such as your name, email address, profile details and messages you send to support.',
          'We collect learning and usage information needed to run the service, such as enrolments, progress and activity related to your account.',
        ],
      },
      {
        heading: 'How we use information',
        paragraphs: [
          'We use your information to provide and secure your account, deliver courses and progress tracking, communicate important notices, respond to support requests and improve the platform.',
          'We do not sell your personal information. We share information only with service providers who help us operate SkillNation, or when required by law.',
        ],
      },
      {
        heading: 'Your choices and rights',
        paragraphs: [
          'You can update your profile information and request an export of your data from your account settings. You may also request deactivation of your account; some records may be retained as required by law or for legitimate business purposes, as described in our policies.',
        ],
      },
      {
        heading: 'Security and retention',
        paragraphs: [
          'We take reasonable steps to protect your information. No system is completely secure, so we encourage you to use a strong password and keep it private.',
          'We keep information for as long as needed to provide the service and meet legal or operational obligations.',
        ],
      },
      {
        heading: 'Contact',
        paragraphs: ['If you have questions about privacy, please contact us through the Contact page.'],
      },
    ],
  },
  refunds: {
    slug: 'refunds',
    title: 'Refund policy',
    description: 'How refunds work for purchases on SkillNation.',
    lastUpdated: '2026-11-16',
    intro:
      'This policy explains when refunds may be available for paid courses and how requests are handled. It applies alongside our Terms of service.',
    sections: [
      {
        heading: 'Eligibility',
        paragraphs: [
          'Refund eligibility depends on the course purchase terms shown at checkout and the applicable platform rules in effect at the time of purchase.',
          'Where a refund window applies, requests made within that window and within the permitted level of course consumption may be considered. Purchases outside the stated conditions may not be eligible.',
        ],
      },
      {
        heading: 'How to request a refund',
        paragraphs: [
          'When purchases are enabled, you can request a refund from your order or purchase history where the option is available, or contact support with your order reference.',
          'We may ask for information needed to verify the purchase and assess the request.',
        ],
      },
      {
        heading: 'Processing and outcomes',
        paragraphs: [
          'Approved refunds are returned to the original payment method where possible. Processing times depend on the payment provider and your bank.',
          'If a refund is granted, access to the refunded course entitlement may be revoked in line with the purchase terms, while records required for accounting and compliance are retained.',
        ],
      },
      {
        heading: 'Free courses',
        paragraphs: [
          'Free courses do not involve a payment, so refunds do not apply. You can stop learning or unenrol according to the options available in your account.',
        ],
      },
      {
        heading: 'Contact',
        paragraphs: ['If you have questions about a refund, please contact us through the Contact page with your order details.'],
      },
    ],
  },
};

export function getStaticPage(slug: StaticPageRecord['slug']): StaticPageRecord {
  return STATIC_PAGES[slug];
}
