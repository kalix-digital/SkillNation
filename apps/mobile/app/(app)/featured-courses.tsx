import { CourseListScreen } from '../../components/course-list';

/** Featured Courses (page 39): the newest published courses. */
export default function FeaturedCoursesScreen() {
  return (
    <CourseListScreen
      title="Featured"
      accent="Courses"
      subtitle="New and highlighted courses chosen for you."
      params={{ sort: 'newest' }}
      emptyTitle="No featured courses yet"
    />
  );
}
