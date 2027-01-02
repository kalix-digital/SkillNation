import { MyCoursesView } from '../../../components/my-courses';

/** Completed courses view (page 25). */
export default function CompletedCoursesScreen() {
  return <MyCoursesView filter="completed" showHeader />;
}
