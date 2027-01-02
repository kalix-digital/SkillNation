import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { CourseListScreen } from '../../components/course-list';
import { Screen } from '../../components/ui';
import { listEnrolments } from '../../lib/api';
import { colors } from '../../lib/theme';

/**
 * Recommended Courses (page 40). The server has no recommendation engine, so this picks the
 * category of the learner's latest enrolment and lists its newest courses.
 */
export default function RecommendedCoursesScreen() {
  const [category, setCategory] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    listEnrolments(50)
      .then((items) => {
        const first = items.find((item) => item.status !== 'cancelled');
        if (active) setCategory(first ? first.category.slug : null);
      })
      .catch(() => {
        if (active) setCategory(null);
      });
    return () => {
      active = false;
    };
  }, []);

  if (category === undefined) {
    return (
      <Screen>
        <ActivityIndicator color={colors.ember} style={{ marginVertical: 60 }} />
      </Screen>
    );
  }

  return (
    <CourseListScreen
      title="Recommended"
      accent="For You"
      subtitle={
        category
          ? 'Courses from the subject area you learned last, newest first.'
          : 'New courses across ednori. Enrol in a course to tune these suggestions later.'
      }
      params={category ? { category, sort: 'newest' } : { sort: 'newest' }}
      note="Recommendations are chosen from your latest enrolled category. A personal learning profile is not on the server yet."
      emptyTitle="No recommended courses yet"
    />
  );
}
