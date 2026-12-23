export type Course = {
  id: string;
  title: string;
  description: string;
  lang: string;
  pass_percent: number;
  published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};
export type Lesson = {
  id: string;
  course_id: string;
  position: number;
  title: string;
  body: string;
  media_path: string | null;
  media_type: 'pdf' | 'image' | 'video' | null;
  media_name: string | null;
  video_url: string | null;
};
export type MyCourse = {
  id: string;
  title: string;
  description: string;
  lang: string;
  due_date: string | null;
  lessons: number;
  lessons_done: number;
  has_quiz: boolean;
  quiz_passed: boolean | null;
  completed_at: string | null;
};
export type QuizQuestion = { id: string; pos: number; question: string; options: string[] };
