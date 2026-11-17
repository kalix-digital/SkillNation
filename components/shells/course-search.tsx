'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, useState } from 'react';

export function CourseSearch({ className = '' }: { className?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(searchParams.get('search') ?? '');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = value.trim();
    router.push(query ? `/courses?search=${encodeURIComponent(query)}` : '/courses');
  }

  return (
    <form onSubmit={submit} role="search" className={className}>
      <label htmlFor="learner-course-search" className="sr-only">
        Search courses
      </label>
      <input
        id="learner-course-search"
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search courses"
        className="w-full rounded-full border border-surface-line bg-surface-base px-4 py-2 text-sm text-ink-primary placeholder:text-ink-muted"
      />
    </form>
  );
}
