import { MyCoursesView } from '../../components/my-courses';

/** Recently viewed courses view (page 27). */
export default function RecentlyViewedScreen() {
  return <MyCoursesView filter="recently-viewed" showHeader />;
}
