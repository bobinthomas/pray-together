import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/AppLayout'
import { LoadingSpinner } from '@/components/ui/loading'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { ProtectedRoute } from '@/features/auth/ProtectedRoute'
import { RewardsProvider } from '@/features/rewards/RewardsProvider'

const HomePage = lazy(() => import('@/app/HomePage').then((m) => ({ default: m.HomePage })))
const PrayPage = lazy(() => import('@/app/PrayPage').then((m) => ({ default: m.PrayPage })))
const LoginPage = lazy(() => import('@/app/LoginPage').then((m) => ({ default: m.LoginPage })))
const SignupPage = lazy(() => import('@/app/SignupPage').then((m) => ({ default: m.SignupPage })))
const OnboardingPage = lazy(() => import('@/app/OnboardingPage').then((m) => ({ default: m.OnboardingPage })))
const GroupsPage = lazy(() => import('@/app/GroupsPage').then((m) => ({ default: m.GroupsPage })))
const CreateGroupPage = lazy(() => import('@/app/CreateGroupPage').then((m) => ({ default: m.CreateGroupPage })))
const GroupDetailPage = lazy(() => import('@/app/GroupDetailPage').then((m) => ({ default: m.GroupDetailPage })))
const CreateSchedulePage = lazy(() => import('@/app/CreateSchedulePage').then((m) => ({ default: m.CreateSchedulePage })))
const SchedulePage = lazy(() => import('@/app/SchedulePage').then((m) => ({ default: m.SchedulePage })))
const SessionPage = lazy(() => import('@/app/SessionPage').then((m) => ({ default: m.SessionPage })))
const IntentionsPage = lazy(() => import('@/app/IntentionsPage').then((m) => ({ default: m.IntentionsPage })))
const JoinPage = lazy(() => import('@/app/JoinPage').then((m) => ({ default: m.JoinPage })))
const ProfilePage = lazy(() => import('@/app/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const GardenPage = lazy(() => import('@/app/GardenPage').then((m) => ({ default: m.GardenPage })))
const PrivacyPage = lazy(() => import('@/app/PrivacyPage').then((m) => ({ default: m.PrivacyPage })))

function PageLoader() {
  return (
    <div className="flex justify-center py-12">
      <LoadingSpinner />
    </div>
  )
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <RewardsProvider>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute>
                    <OnboardingPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/join/:token" element={<JoinPage />} />
              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<HomePage />} />
                <Route path="pray" element={<PrayPage />} />
                <Route path="groups" element={<GroupsPage />} />
                <Route path="groups/new" element={<CreateGroupPage />} />
                <Route path="groups/:id" element={<GroupDetailPage />} />
                <Route path="groups/:id/schedule/new" element={<CreateSchedulePage />} />
                <Route path="groups/:id/intentions" element={<IntentionsPage />} />
                <Route path="schedule" element={<SchedulePage />} />
                <Route path="sessions/:id" element={<SessionPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="garden" element={<GardenPage />} />
                <Route path="privacy" element={<PrivacyPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </RewardsProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
