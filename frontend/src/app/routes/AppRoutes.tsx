import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import Spinner from '@/components/ui/Spinner';
import type { Role } from '@/features/auth/types';
import ProtectedRoute from './ProtectedRoute';

// Auth pages
import LoginPage from '@/pages/auth/LoginPage';
import LandingPage from '@/pages/auth/LandingPage';
import AiClassroomPage from '@/pages/auth/AiClassroomPage';
import AiClassroomChapterPage from '@/pages/auth/AiClassroomChapterPage';
import AiClassroomSessionPage from '@/pages/auth/AiClassroomSessionPage';
import ContactPage from '@/pages/auth/ContactPage';

// Common
import Unauthorized from '@/pages/auth/Unauthorized';

// Protected feature pages are loaded on demand. Rollup groups these imports into
// route chunks and shared dependency chunks, keeping unrelated features out of
// the initial application entry without changing route behavior.
const Courses = lazy(() => import('@/pages/course/CoursesPage'));
const ContentViewer = lazy(() => import('@/features/courses/components/player/ContentViewer'));
const PlatformDashboard = lazy(() => import('@/pages/dashboard/superadmin/PlatformDashboard'));
const RegisterAdmin = lazy(() => import('@/pages/dashboard/superadmin/RegisterAdmin'));
const ClientsPage = lazy(() => import('@/pages/dashboard/superadmin/ClientsPage'));
const PacksPage = lazy(() => import('@/pages/dashboard/superadmin/PacksPage'));
const PackManagePage = lazy(() => import('@/pages/dashboard/superadmin/PackManagePage'));
const EntitlementsPage = lazy(() => import('@/pages/dashboard/superadmin/EntitlementsPage'));
const QuestionBankEntitlementsPage = lazy(() => import('@/pages/dashboard/superadmin/QuestionBankEntitlementsPage'));
const ExamEntitlementsPage = lazy(() => import('@/pages/dashboard/superadmin/ExamEntitlementsPage'));
const UsersPage = lazy(() => import('@/pages/dashboard/superadmin/UsersPage'));
const PermissionsPage = lazy(() => import('@/pages/dashboard/superadmin/PermissionsPage'));
const AdminDashboard = lazy(() => import('@/pages/dashboard/admin/admindashboard'));
const OrgDashboard = lazy(() => import('@/pages/dashboard/admin/OrgDashboard'));
const CourseContent = lazy(() => import('@/pages/course/admin/CourseContent'));
const EnrollUsers = lazy(() => import('@/pages/course/admin/EnrollUsersBulk'));
const TeacherDashboard = lazy(() => import('@/pages/dashboard/teacher/Dashboard'));
const StudentDashboard = lazy(() => import('@/pages/dashboard/student/StudentDashboard'));
const StudentCourseView = lazy(() => import('@/pages/course/student/StudentCourseView'));
const StudentExamResultPlaceholderPage = lazy(() => import('@/pages/exams/student/StudentExamResultPlaceholderPage'));
const StudentExamRuntimePage = lazy(() => import('@/pages/exams/student/StudentExamRuntimePage'));
const ContentAuthorizerProfile = lazy(() => import('@/pages/dashboard/content_authorizer/Profile'));
const ContentAuthorizerCourseContent = lazy(() => import('@/pages/course/content_authorizer/CourseContent'));
const ContentAuthorizerCourses = lazy(() => import('@/pages/dashboard/content_authorizer/Courses'));
const ContentAuthorizerDashboard = lazy(() => import('@/pages/dashboard/content_authorizer/Dashboard'));
const ContentAuthorizerPacksPage = lazy(() => import('@/pages/dashboard/content_authorizer/PacksPage'));
const ContentAuthorizerPackManagePage = lazy(() => import('@/pages/dashboard/content_authorizer/PackManagePage'));
const ContentAuthorizerCommunity = lazy(() => import('@/pages/dashboard/content_authorizer/Community'));
const SchoolOwnerProfile = lazy(() => import('@/pages/dashboard/school_owner/Profile'));
const SchoolOwnerCourseContent = lazy(() => import('@/pages/course/school_owner/CourseContent'));
const SchoolOwnerEnrollUsers = lazy(() => import('@/pages/course/school_owner/EnrollUsers'));
const SchoolOwnerCourses = lazy(() => import('@/pages/dashboard/school_owner/Courses'));
const SchoolOwnerDashboard = lazy(() => import('@/pages/dashboard/school_owner/Dashboard'));
const AdminProfile = lazy(() => import('@/pages/dashboard/admin/Profile'));
const LicensedContentPage = lazy(() => import('@/pages/dashboard/admin/LicensedContentPage'));
const TeacherCourseContent = lazy(() => import('@/pages/course/teacher/CourseContent'));
const TeacherProfile = lazy(() => import('@/pages/dashboard/teacher/Profile'));
const TeacherHome = lazy(() => import('@/pages/dashboard/teacher/TeacherHome'));
const QuestionBankPage = lazy(() => import('@/pages/questions/QuestionBankPage'));
const QuestionCreatePage = lazy(() => import('@/pages/questions/QuestionCreatePage'));
const QuestionEditPage = lazy(() => import('@/pages/questions/QuestionEditPage'));
const QuestionDeletePage = lazy(() => import('@/pages/questions/QuestionDeletePage'));
const QuestionBulkUploadPage = lazy(() => import('@/pages/questions/QuestionBulkUploadPage'));
const QuestionConverterPage = lazy(() => import('@/pages/questions/QuestionConverterPage'));
const QuestionProgramsPage = lazy(() => import('@/pages/questions/QuestionProgramsPage'));
const QuestionProgramCreatePage = lazy(() => import('@/pages/questions/QuestionProgramCreatePage'));
const QuestionProgramEditPage = lazy(() => import('@/pages/questions/QuestionProgramEditPage'));
const QuestionGradesPage = lazy(() => import('@/pages/questions/QuestionGradesPage'));
const QuestionGradeCreatePage = lazy(() => import('@/pages/questions/QuestionGradeCreatePage'));
const QuestionGradeEditPage = lazy(() => import('@/pages/questions/QuestionGradeEditPage'));
const QuestionSubjectsPage = lazy(() => import('@/pages/questions/QuestionSubjectsPage'));
const QuestionSubjectCreatePage = lazy(() => import('@/pages/questions/QuestionSubjectCreatePage'));
const QuestionSubjectEditPage = lazy(() => import('@/pages/questions/QuestionSubjectEditPage'));
const QuestionChaptersPage = lazy(() => import('@/pages/questions/QuestionChaptersPage'));
const QuestionChapterCreatePage = lazy(() => import('@/pages/questions/QuestionChapterCreatePage'));
const QuestionChapterEditPage = lazy(() => import('@/pages/questions/QuestionChapterEditPage'));
const QuestionTopicsPage = lazy(() => import('@/pages/questions/QuestionTopicsPage'));
const QuestionTopicCreatePage = lazy(() => import('@/pages/questions/QuestionTopicCreatePage'));
const QuestionTopicEditPage = lazy(() => import('@/pages/questions/QuestionTopicEditPage'));
const QuestionPassagesPage = lazy(() => import('@/pages/questions/QuestionPassagesPage'));
const QuestionPassageCreatePage = lazy(() => import('@/pages/questions/QuestionPassageCreatePage'));
const QuestionPassageEditPage = lazy(() => import('@/pages/questions/QuestionPassageEditPage'));
const ExamListPage = lazy(() => import('@/pages/exams/ExamListPage'));
const ExamCreatePage = lazy(() => import('@/pages/exams/ExamCreatePage'));
const ExamBuilderPage = lazy(() => import('@/pages/exams/ExamBuilderPage'));
const ExamPaperPreviewPage = lazy(() => import('@/pages/exams/ExamPaperPreviewPage'));
const ExamSectionQuestionsPage = lazy(() => import('@/pages/exams/ExamSectionQuestionsPage'));
const BlueprintsPage = lazy(() => import('@/pages/exams/BlueprintsPage'));
const ProgramMicroScheduleUploadPage = lazy(() => import('@/pages/teaching-sessions/ProgramMicroScheduleUploadPage'));
const ProgramLessonPlannerUploadPage = lazy(() => import('@/pages/teaching-sessions/ProgramLessonPlannerUploadPage'));
const ProgramTemplateMappingPage = lazy(() => import('@/pages/teaching-sessions/ProgramTemplateMappingPage'));
const ClientEntitlementsPage = lazy(() => import('@/pages/teaching-sessions/ClientEntitlementsPage'));
const TeachingSessionSetupPage = lazy(() => import('@/pages/teaching-sessions/TeachingSessionSetupPage'));
const TeacherTrackerPermissionsPage = lazy(() => import('@/pages/teaching-sessions/TeacherTrackerPermissionsPage'));
const TeachingSessionsListPage = lazy(() => import('@/pages/teaching-sessions/TeachingSessionsListPage'));
const MyTeachingSessionsPage = lazy(() => import('@/pages/teaching-sessions/MyTeachingSessionsPage'));
const TeachingSessionDetailPage = lazy(() => import('@/pages/teaching-sessions/TeachingSessionDetailPage'));
const TeachingSessionAnalyticsPage = lazy(() => import('@/pages/teaching-sessions/TeachingSessionAnalyticsPage'));
const TeachingStudioPage = lazy(() => import('@/features/teaching-studio/TeachingStudioPage'));
const StudioSessionSetupPage = lazy(() => import('@/features/teaching-studio/setup/StudioSessionSetupPage'));
const StudioDashboardPage = lazy(() => import('@/features/teaching-studio/StudioDashboardPage'));
const StudioCurriculumPage = lazy(() => import('@/features/teaching-studio/StudioCurriculumPage'));
const StudioSessionPlanPage = lazy(() => import('@/features/teaching-studio/StudioSessionPlanPage'));
const StudioSessionScriptsPage = lazy(() => import('@/features/teaching-studio/StudioSessionScriptsPage'));
const StudioResourceLibraryPage = lazy(() => import('@/features/teaching-studio/StudioResourceLibraryPage'));
const StudioResourceDetailsPage = lazy(() => import('@/features/teaching-studio/StudioResourceDetailsPage'));
const StudioEditorEntryPage = lazy(() => import('@/features/teaching-studio/StudioEditorEntryPage'));
const StudioSessionPlayerPage = lazy(() => import('@/features/teaching-studio/StudioSessionPlayerPage'));
const StudioSessionLibraryPage = lazy(() => import('@/features/teaching-studio/StudioSessionLibraryPage'));
const StudioReviewQueuePage = lazy(() => import('@/features/teaching-studio/StudioReviewQueuePage'));
const StudioSessionReviewPage = lazy(() => import('@/features/teaching-studio/StudioSessionReviewPage'));

const RouteLoadingFallback = () => (
  <div className="flex min-h-[12rem] items-center justify-center" role="status" aria-live="polite">
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-600">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-700 border-t-transparent" aria-hidden="true" />
      Loading page…
    </div>
  </div>
);

export default function AppRoutes() {
  const { loading } = useAuth();

  if (loading) return <Spinner />;

  // Helper to group protected routes and reduce repetition
  const Protect = ({ roles, permissions }: { roles: Role[]; permissions?: string[] }) => (
    <ProtectedRoute allowedRoles={roles} requiredPermissions={permissions}>
      <Outlet />
    </ProtectedRoute>
  );

  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/ai-classroom" element={<AiClassroomPage />} />
      <Route path="/ai-classroom/future-foundation/:grade/:subject/:chapterId" element={<AiClassroomChapterPage />} />
      <Route path="/ai-classroom/future-foundation/:grade/:subject/:chapterId/:sessionId" element={<AiClassroomSessionPage />} />
      <Route path="/ai-classroom/:exam/:subject/:chapterId" element={<AiClassroomChapterPage />} />
      <Route path="/ai-classroom/:exam/:subject/:chapterId/:sessionId" element={<AiClassroomSessionPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/courses" element={<Courses />} />
      <Route path="/content/:contentId" element={<ContentViewer />} />
      <Route path="/unauthorized" element={<Unauthorized />} />
      {/* SuperAdmin */}
      <Route element={<Protect roles={['super_admin']} />}>
        <Route path="/superadmin/dashboard" element={<PlatformDashboard />} />
        <Route path="/superadmin/clients" element={<ClientsPage />} />
        <Route path="/superadmin/packs" element={<PacksPage />} />
        <Route path="/superadmin/packs/:packId" element={<PackManagePage />} />
        <Route path="/superadmin/entitlements" element={<EntitlementsPage />} />
        <Route
          path="/superadmin/question-bank/entitlements"
          element={<QuestionBankEntitlementsPage />}
        />
        <Route path="/superadmin/exams/entitlements" element={<ExamEntitlementsPage />} />
        <Route
          path="/superadmin/teaching-sessions/entitlements"
          element={<ClientEntitlementsPage />}
        />
        <Route path="/superadmin/users" element={<UsersPage />} />
        <Route path="/superadmin/permissions" element={<PermissionsPage />} />
        <Route path="/superadmin/register" element={<RegisterAdmin />} />
      </Route>

      {/* Client / School (alias routes for SaaS separation) 
      <Route element={<Protect roles={['client_admin', 'content_authorizer']} />}>
        <Route path="/client/dashboard" element={<AdminDashboard />} />
      </Route>
      <Route element={<Protect roles={['school_owner']} />}>
        <Route path="/school/dashboard" element={<AdminDashboard />} />
      </Route>*/}

      {/* Admin */}
      <Route
        element={
          <Protect roles={['super_admin', 'client_admin', 'content_authorizer', 'school_owner']} />
        }
      >
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/profile" element={<AdminProfile />} />
      </Route>

      <Route
        element={
          <Protect
            roles={['super_admin', 'client_admin', 'content_authorizer']}
            permissions={['courses.read']}
          />
        }
      >
        <Route path="/admin/courses/:courseId/content" element={<CourseContent />} />
      </Route>

      <Route
        element={
          <Protect
            roles={['super_admin', 'client_admin', 'content_authorizer']}
            permissions={['courses.update']}
          />
        }
      >
        <Route path="/admin/courses/:courseId/enroll" element={<EnrollUsers />} />
      </Route>

      <Route element={<Protect roles={['client_admin']} />}>
        <Route path="/admin/licensed-content" element={<LicensedContentPage />} />
      </Route>

      <Route element={<Protect roles={['super_admin', 'client_admin', 'school_owner']} />}>
        <Route path="/admin/org" element={<OrgDashboard />} />
      </Route>

      {/* Content Authorizer */}
      <Route element={<Protect roles={['content_authorizer']} />}>
        <Route path="/content-authorizer/dashboard" element={<ContentAuthorizerDashboard />} />
        <Route path="/content-authorizer/courses" element={<ContentAuthorizerCourses />} />
        <Route path="/content-authorizer/packs" element={<ContentAuthorizerPacksPage />} />
        <Route
          path="/content-authorizer/packs/:packId"
          element={<ContentAuthorizerPackManagePage />}
        />
        <Route path="/content-authorizer/community" element={<ContentAuthorizerCommunity />} />
        <Route
          path="/content-authorizer/courses/:courseId/content"
          element={<ContentAuthorizerCourseContent />}
        />
        <Route path="/content-authorizer/profile" element={<ContentAuthorizerProfile />} />
        <Route
          path="/content-authorizer/teaching-sessions/micro-schedules"
          element={<ProgramMicroScheduleUploadPage />}
        />
        <Route
          path="/content-authorizer/teaching-sessions/lesson-planners"
          element={<ProgramLessonPlannerUploadPage />}
        />
        <Route
          path="/content-authorizer/teaching-sessions/templates"
          element={<ProgramTemplateMappingPage />}
        />
      </Route>

      {/* Published Digital Studio viewing is shared by all staff roles. */}
      <Route
        element={
          <Protect
            roles={['super_admin', 'content_authorizer', 'client_admin', 'school_owner', 'teacher']}
          />
        }
      >
        <Route path="/studio" element={<StudioDashboardPage />} />
        <Route
          path="/studio/player/:sessionId/releases/:releaseNumber"
          element={<StudioSessionPlayerPage />}
        />
      </Route>

      {/* Digital Studio authoring is shared equally by Super Admin and Content Authorizer. */}
      <Route element={<Protect roles={['super_admin', 'content_authorizer']} />}>
        <Route path="/studio/curriculum" element={<StudioCurriculumPage />} />
        <Route path="/studio/sessions" element={<StudioSessionLibraryPage />} />
        <Route path="/studio/review" element={<StudioReviewQueuePage />} />
        <Route path="/studio/review/:sessionId" element={<StudioSessionReviewPage />} />
        <Route path="/studio/session-setup" element={<StudioSessionSetupPage />} />
        <Route path="/studio/session-plans" element={<StudioSessionPlanPage />} />
        <Route path="/studio/sessions/:sessionId/plan" element={<StudioSessionPlanPage />} />
        <Route path="/studio/sessions/:sessionId/scripts" element={<StudioSessionScriptsPage />} />
        <Route path="/studio/editor" element={<StudioEditorEntryPage />} />
        <Route path="/studio/editor/:sessionId" element={<TeachingStudioPage />} />
        <Route path="/studio/player/:sessionId/preview" element={<StudioSessionPlayerPage />} />
        <Route path="/studio/resources" element={<StudioResourceLibraryPage />} />
        <Route path="/studio/resources/:resourceId" element={<StudioResourceDetailsPage />} />
        <Route path="/studio/sessions/:sessionId" element={<TeachingStudioPage />} />
        {/* Compatibility aliases retained for existing Day 9/10 links. */}
        <Route path="/content-authorizer/studio" element={<StudioDashboardPage />} />
        <Route path="/content-authorizer/studio/curriculum" element={<StudioCurriculumPage />} />
        <Route path="/content-authorizer/studio/sessions" element={<StudioSessionLibraryPage />} />
        <Route path="/content-authorizer/studio/review" element={<StudioReviewQueuePage />} />
        <Route
          path="/content-authorizer/studio/review/:sessionId"
          element={<StudioSessionReviewPage />}
        />
        <Route
          path="/content-authorizer/studio/session-setup"
          element={<StudioSessionSetupPage />}
        />
        <Route
          path="/content-authorizer/studio/session-plans"
          element={<StudioSessionPlanPage />}
        />
        <Route
          path="/content-authorizer/studio/sessions/:sessionId/plan"
          element={<StudioSessionPlanPage />}
        />
        <Route
          path="/content-authorizer/studio/sessions/:sessionId/scripts"
          element={<StudioSessionScriptsPage />}
        />
        <Route path="/content-authorizer/studio/editor" element={<StudioEditorEntryPage />} />
        <Route
          path="/content-authorizer/studio/editor/:sessionId"
          element={<TeachingStudioPage />}
        />
        <Route
          path="/content-authorizer/studio/resources"
          element={<StudioResourceLibraryPage />}
        />
        <Route
          path="/content-authorizer/studio/resources/:resourceId"
          element={<StudioResourceDetailsPage />}
        />
        <Route
          path="/content-authorizer/studio/sessions/:sessionId"
          element={<TeachingStudioPage />}
        />
      </Route>

      {/* School Owner */}
      <Route element={<Protect roles={['school_owner', 'client_admin', 'super_admin']} />}>
        <Route path="/school-owner/dashboard" element={<SchoolOwnerDashboard />} />
        <Route path="/school-owner/profile" element={<SchoolOwnerProfile />} />
        <Route
          path="/school-owner/teaching-sessions/analytics"
          element={<TeachingSessionAnalyticsPage />}
        />
      </Route>

      <Route
        element={
          <Protect
            roles={['school_owner', 'client_admin', 'super_admin']}
            permissions={['courses.read']}
          />
        }
      >
        <Route path="/school-owner/courses" element={<SchoolOwnerCourses />} />
      </Route>

      <Route
        element={
          <Protect
            roles={['school_owner', 'client_admin', 'super_admin']}
            permissions={['courses.read']}
          />
        }
      >
        <Route
          path="/school-owner/courses/:courseId/content"
          element={<SchoolOwnerCourseContent />}
        />
      </Route>

      <Route
        element={
          <Protect
            roles={['school_owner', 'client_admin', 'super_admin']}
            permissions={['courses.update']}
          />
        }
      >
        <Route path="/school-owner/courses/:courseId/enroll" element={<SchoolOwnerEnrollUsers />} />
      </Route>

      {/* Teaching Studio authoring */}
      <Route element={<Protect roles={['super_admin', 'content_authorizer']} />}>
        <Route path="/teaching-studio" element={<TeachingStudioPage />} />
        <Route path="/teaching-studio/sessions/:sessionId" element={<TeachingStudioPage />} />
      </Route>
      {/* Teacher */}
      <Route
        element={<Protect roles={['super_admin', 'client_admin', 'school_owner', 'teacher']} />}
      >
        <Route path="/teacher" element={<TeacherHome />} />
        <Route path="/teacher/dashboard" element={<TeacherHome />} />
        <Route path="/teacher/profile" element={<TeacherProfile />} />
        <Route path="/teacher/teaching-sessions" element={<MyTeachingSessionsPage />} />
        <Route path="/teacher/teaching-sessions/:id" element={<TeachingSessionDetailPage />} />
        <Route
          path="/teacher/teaching-sessions/analytics"
          element={<TeachingSessionAnalyticsPage />}
        />
      </Route>

      <Route element={<Protect roles={['client_admin']} />}>
        <Route path="/admin/teaching-sessions/setup" element={<TeachingSessionSetupPage />} />
        <Route
          path="/admin/teaching-sessions/permissions"
          element={<TeacherTrackerPermissionsPage />}
        />
        <Route path="/admin/teaching-sessions/sessions" element={<TeachingSessionsListPage />} />
        <Route
          path="/admin/teaching-sessions/analytics"
          element={<TeachingSessionAnalyticsPage />}
        />
      </Route>

      <Route
        element={
          <Protect
            roles={['super_admin', 'client_admin', 'school_owner', 'teacher']}
            permissions={['courses.read']}
          />
        }
      >
        <Route path="/teacher/courses" element={<TeacherDashboard />} />
      </Route>

      <Route
        element={
          <Protect
            roles={['super_admin', 'client_admin', 'school_owner', 'teacher']}
            permissions={['courses.read']}
          />
        }
      >
        <Route path="/teacher/courses/:courseId/content" element={<TeacherCourseContent />} />
      </Route>

      {/* Student */}
      <Route element={<Protect roles={['student']} />}>
        <Route path="/student/dashboard" element={<StudentDashboard />} />
        <Route
          path="/student/exams/:examId/result"
          element={<StudentExamResultPlaceholderPage />}
        />
        <Route path="/student/exams/attempt/:attemptId" element={<StudentExamRuntimePage />} />
        <Route path="/student/course/:courseId" element={<StudentCourseView />}>
          <Route
            index
            element={
              <div className="p-6 text-gray-500">Select a topic from the left to view content.</div>
            }
          />
          <Route path="content/:contentId" element={<ContentViewer />} />
        </Route>
      </Route>

      {/* Question Bank */}
      <Route
        element={
          <Protect
            roles={['super_admin', 'client_admin', 'content_authorizer', 'school_owner', 'teacher']}
            permissions={['questions.read']}
          />
        }
      >
        <Route path="/question-bank" element={<QuestionBankPage />} />
        <Route path="/question-bank/programs" element={<QuestionProgramsPage />} />
        <Route path="/question-bank/grades" element={<QuestionGradesPage />} />
        <Route path="/question-bank/subjects" element={<QuestionSubjectsPage />} />
        <Route path="/question-bank/chapters" element={<QuestionChaptersPage />} />
        <Route path="/question-bank/topics" element={<QuestionTopicsPage />} />
        <Route path="/question-bank/folders" element={<Navigate to="/question-bank" replace />} />
        <Route
          path="/question-bank/folders/:id"
          element={<Navigate to="/question-bank" replace />}
        />
        <Route path="/question-bank/passages" element={<QuestionPassagesPage />} />
      </Route>

      <Route
        element={
          <Protect
            roles={['super_admin', 'client_admin', 'content_authorizer', 'school_owner', 'teacher']}
            permissions={['questions.create']}
          />
        }
      >
        <Route path="/question-bank/new" element={<QuestionCreatePage />} />
        <Route path="/question-bank/:id/edit" element={<QuestionEditPage />} />
        <Route path="/question-bank/converter" element={<QuestionConverterPage />} />
        <Route path="/question-bank/bulk-upload" element={<QuestionBulkUploadPage />} />
        <Route path="/question-bank/programs/new" element={<QuestionProgramCreatePage />} />
        <Route path="/question-bank/programs/:id/edit" element={<QuestionProgramEditPage />} />
        <Route path="/question-bank/grades/new" element={<QuestionGradeCreatePage />} />
        <Route path="/question-bank/grades/:id/edit" element={<QuestionGradeEditPage />} />
        <Route path="/question-bank/subjects/new" element={<QuestionSubjectCreatePage />} />
        <Route path="/question-bank/subjects/:id/edit" element={<QuestionSubjectEditPage />} />
        <Route path="/question-bank/chapters/new" element={<QuestionChapterCreatePage />} />
        <Route path="/question-bank/chapters/:id/edit" element={<QuestionChapterEditPage />} />
        <Route path="/question-bank/topics/new" element={<QuestionTopicCreatePage />} />
        <Route path="/question-bank/topics/:id/edit" element={<QuestionTopicEditPage />} />
        <Route
          path="/question-bank/folders/new"
          element={<Navigate to="/question-bank" replace />}
        />
        <Route
          path="/question-bank/folders/:id/edit"
          element={<Navigate to="/question-bank" replace />}
        />
        <Route path="/question-bank/passages/new" element={<QuestionPassageCreatePage />} />
        <Route path="/question-bank/passages/:id/edit" element={<QuestionPassageEditPage />} />
      </Route>

      <Route
        element={
          <Protect
            roles={['super_admin', 'client_admin', 'content_authorizer', 'school_owner', 'teacher']}
            permissions={['questions.delete']}
          />
        }
      >
        <Route path="/question-bank/:id/delete" element={<QuestionDeletePage />} />
      </Route>

      {/* Exam Management */}
      <Route
        element={
          <Protect
            roles={['super_admin', 'client_admin', 'content_authorizer', 'school_owner', 'teacher']}
            permissions={['exams.read']}
          />
        }
      >
        <Route path="/exams" element={<ExamListPage />} />
        <Route path="/exams/blueprints" element={<BlueprintsPage />} />
        <Route path="/exams/:id/paper-preview" element={<ExamPaperPreviewPage />} />
      </Route>

      <Route
        element={
          <Protect
            roles={['super_admin', 'client_admin', 'content_authorizer', 'school_owner', 'teacher']}
            permissions={['exams.create']}
          />
        }
      >
        <Route path="/exams/new" element={<ExamCreatePage />} />
      </Route>

      <Route
        element={
          <Protect
            roles={['super_admin', 'client_admin', 'content_authorizer', 'school_owner', 'teacher']}
            permissions={['exams.update']}
          />
        }
      >
        <Route path="/exams/:id/builder" element={<ExamBuilderPage />} />
        <Route
          path="/exams/:id/sections/:sectionId/questions"
          element={<ExamSectionQuestionsPage />}
        />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
}
