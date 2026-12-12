/**
 * Blog posts.
 *
 * The suite has no blog model yet (`SN-WEB-001` O4: no blog), so the posts live in this file as
 * typed content rather than in the database. The list page, the post pages, the home page insights
 * cards and the sitemap all read from here, so a new post is one entry and no page changes.
 * Move the posts into a table when editors, drafts or scheduling are needed.
 *
 * The copy is written by the team. It names tool examples but states no prices, statistics or
 * claims about a named product.
 */
export type PostSection = {
  heading?: string;
  paragraphs?: string[];
  list?: string[];
};

export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  /** ISO date. Shown and sorted by this value only. */
  date: string;
  image: string;
  imageAlt: string;
  sections: PostSection[];
};

export const POSTS: Post[] = [
  {
    slug: 'ai-tools-every-student-should-know',
    title: '5 AI Tools Every Student Should Know',
    excerpt:
      'AI tools can save you time on research, writing and practice. Here are five kinds of tool worth learning, and how to use each one without letting it do your thinking.',
    date: '2026-12-10',
    image: '/images/blog-ai-tools.jpg',
    imageAlt: 'Students working on laptops together in a classroom',
    sections: [
      {
        paragraphs: [
          'AI tools are now part of most study routines. The useful question is not whether to use them, but which ones to use and how to keep your own judgement in the work.',
          'These five kinds of tool cover most of what a student needs. Each one has a clear job and a clear risk.',
        ],
      },
      {
        heading: '1. A chat assistant for first drafts and explanations',
        paragraphs: [
          'A chat assistant such as ChatGPT, Claude or Gemini can explain a hard idea in simpler words, give you an example, or act as a practice partner. Ask it to explain a topic to you, then try to explain it back in your own words.',
          'The risk is accepting an answer that sounds right. Chat assistants can state wrong facts with full confidence. Check every fact that matters against a source you trust.',
        ],
      },
      {
        heading: '2. A research summariser for long reading',
        paragraphs: [
          'Tools that summarise documents help you get through a long report or paper quickly. They are good at giving you a map of the text before you read the parts that matter.',
          'Never cite a summary as if you read the source. Use the summary to decide what to read, then read it.',
        ],
      },
      {
        heading: '3. A code assistant for practice and debugging',
        paragraphs: [
          'If you are learning to code, an assistant that explains an error message or suggests a fix is a patient tutor. It is most useful when you ask why, not only what.',
          'Do not paste code you do not understand into a project. Type it yourself, run it, then change one line and see what breaks.',
        ],
      },
      {
        heading: '4. A design or slide helper for faster layout',
        paragraphs: [
          'Layout and slide tools can turn rough notes into a clean structure in minutes. They remove the empty-page problem.',
          'Your content still decides the quality. Use the tool for the frame, then rewrite the words on each slide in your own voice.',
        ],
      },
      {
        heading: '5. A flashcard or quiz generator for recall practice',
        paragraphs: [
          'Tools that turn your notes into questions help you test yourself instead of rereading. Recall practice is one of the strongest study methods we have.',
          'Check the generated questions for errors before you drill them. A wrong card teaches the wrong answer well.',
        ],
      },
      {
        heading: 'Use them, do not hide behind them',
        paragraphs: [
          'AI tools save time on the parts of study that are mechanical: formatting, searching, summarising, checking syntax. They do not replace understanding, and they cannot sit your exam.',
          'A simple rule: if you cannot explain the result without the tool open, you are not finished yet.',
        ],
      },
    ],
  },
  {
    slug: 'build-a-career-in-tech',
    title: 'How to Build a Successful Career in Tech',
    excerpt:
      'A tech career is built from a few repeatable steps: pick one skill, prove it with work, and keep showing up. Here is a plan you can start this week.',
    date: '2026-12-08',
    image: '/images/blog-career-tech.jpg',
    imageAlt: 'Two professionals reviewing code at a desk',
    sections: [
      {
        paragraphs: [
          'People often ask which tech role is best. The better question is which role fits the work you enjoy doing for hours. The steps below turn that answer into a plan.',
        ],
      },
      {
        heading: 'Step 1: pick one skill and finish it',
        paragraphs: [
          'Design, front-end development, data, marketing and project work all hire. Choose one and stay with it long enough to be useful. A finished course and a finished project beat five half-finished ones.',
          'Give yourself a short, fixed period — for example, eight to twelve weeks — and pick a course that ends with a project you can show.',
        ],
      },
      {
        heading: 'Step 2: build things, not only notes',
        paragraphs: [
          'Employers hire evidence. Every skill you learn should produce something you can open in a browser or send as a link: a page, a small app, a report, a campaign plan.',
          'Small finished work is stronger than large unfinished work. Two simple projects with a clear purpose show more than one half-built idea.',
        ],
      },
      {
        heading: 'Step 3: write down what you did',
        paragraphs: [
          'For each project, keep a short note of the problem, what you built, and what you would change next time. This becomes your portfolio text, your interview answers and your proof of progress.',
        ],
      },
      {
        heading: 'Step 4: meet people doing the work',
        paragraphs: [
          'Most first roles come through people who have seen your work. Join a community in your field, ask for feedback on a project, and help others with what you have already learned.',
          'Feedback from someone doing the work is worth more than another tutorial.',
        ],
      },
      {
        heading: 'Step 5: apply before you feel ready',
        paragraphs: [
          'You will rarely feel ready. Apply when you can show one project and explain your choices. Rejection gives you information: the skill that was missing, the wording that did not land, the role that was wrong.',
          'Treat the first role as a starting point. The skills that get you in are rarely the skills that grow your pay.',
        ],
      },
      {
        heading: 'The habit that carries the career',
        paragraphs: [
          'Tech changes. People who keep learning stay valuable. Set aside regular time each week to study, build and read, and protect it the way you protect a meeting.',
          'Start this week with one skill, one project and one person to ask for feedback. That is enough for a first step.',
        ],
      },
    ],
  },
  {
    slug: 'future-of-online-learning',
    title: 'The Future of Online Learning in 2027',
    excerpt:
      'Online learning is moving away from long video libraries and towards short lessons, visible progress and proof of skill. These are the changes learners should expect next year.',
    date: '2026-12-05',
    image: '/images/blog-future-learning.jpg',
    imageAlt: 'A learner studying online with a laptop and notebook',
    sections: [
      {
        paragraphs: [
          'The first wave of online learning put courses on the internet. The next wave is about making that learning work: shorter lessons, better practice and proof that the skill is real.',
          'Here is what we expect to matter in 2027.',
        ],
      },
      {
        heading: 'Short lessons that fit a work day',
        paragraphs: [
          'Long video libraries have a completion problem. Lessons that run for five to ten minutes, with a clear task at the end, are easier to finish and easier to remember.',
          'Expect more courses to be built around a single skill per lesson, with the practice at the centre and the video as support.',
        ],
      },
      {
        heading: 'Practice over watching',
        paragraphs: [
          'Watching someone work is not the same as doing the work. Courses are adding exercises, projects and review steps because that is where the learning happens.',
          'A course that ends with something you built is worth more to you than a course that ends with a certificate alone.',
        ],
      },
      {
        heading: 'AI as a tutor, not a shortcut',
        paragraphs: [
          'AI is becoming a study partner: it explains, questions and gives feedback at any hour. Used well, it makes practice easier to get and easier to repeat.',
          'The risk is the same as in any shortcut. Learners who let a tool do the thinking lose the skill they came for. The best courses will teach how to use these tools honestly.',
        ],
      },
      {
        heading: 'Proof of skill travels with you',
        paragraphs: [
          'Certificates still help, but a portfolio travels further. Expect more platforms to keep your projects, your progress and your public work in one place you can share with an employer.',
        ],
      },
      {
        heading: 'Local content, global reach',
        paragraphs: [
          'Learners want examples from their own market, priced in their own currency, and taught by people who know it. Courses made for a local context are growing, and they travel well when the skill is universal.',
        ],
      },
      {
        heading: 'What this means for you',
        paragraphs: [
          'Choose courses that give you practice, feedback and something to show. Finish them. Then take the next one.',
          'The tools will keep changing. The habit of learning steadily is the part that lasts.',
        ],
      },
    ],
  },
];

/** Newest first. */
export function listPosts(): Post[] {
  return [...POSTS].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function getPost(slug: string): Post | undefined {
  return POSTS.find((post) => post.slug === slug);
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Fixed format ("Dec 10, 2026"), so the server and browser always render the same text. */
export function formatPostDate(date: string): string {
  const value = new Date(`${date}T00:00:00Z`);
  return `${MONTHS[value.getUTCMonth()]} ${value.getUTCDate()}, ${value.getUTCFullYear()}`;
}

/** Minutes at about 200 words a minute, never below one. */
export function readingMinutes(post: Post): number {
  const words = post.sections.reduce((total, section) => {
    const text = [...(section.paragraphs ?? []), ...(section.list ?? [])].join(' ');
    return total + text.split(/\s+/).filter(Boolean).length;
  }, 0);
  return Math.max(1, Math.round(words / 200));
}
