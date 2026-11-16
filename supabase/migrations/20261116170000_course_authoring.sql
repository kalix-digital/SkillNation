-- 0017 platform course authoring
--
-- SN-FS-CM-F04 lets an author create lessons of type video, text, image or resource, but
-- `catalogue.lesson_type` (0001) has no `image` member, so an image lesson could not be stored at
-- all. The value is added rather than overloading `text`, which would force the delivery path to
-- guess the payload from a nullable column.
--
-- No policy or grant changes are needed: `courses_staff_insert`, `chapters_author_write` and
-- `lessons_author_write` already authorise admin and course_manager on platform courses through
-- identity.can_author_course.

alter type catalogue.lesson_type add value if not exists 'image';
