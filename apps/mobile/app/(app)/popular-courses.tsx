import { CourseListScreen } from '../../components/course-list';

/** Popular Courses (page 38). */
export default function PopularCoursesScreen() {
  return (
    <CourseListScreen
      title="Popular"
      accent="Courses"
      subtitle="The courses learners open and finish the most."
      params={{ sort: 'popular' }}
      emptyTitle="No popular courses yet"
    />
  );
}
