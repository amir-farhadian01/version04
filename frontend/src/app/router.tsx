import { createBrowserRouter, isRouteErrorResponse, Navigate, useParams, useRouteError } from 'react-router-dom'
import { RequireAuth } from './RequireAuth.js'
import { lazy } from 'react'

import { PublicLayout } from '../components/layout/PublicLayout'
import { CustomerLayout } from '../components/layout/CustomerLayout'
import { BusinessLayout } from '../components/layout/BusinessLayout'
import { SimpleLayout } from '../components/layout/SimpleLayout'
import { AuthLayout } from '../components/layout/AuthLayout.js'

// The first page is in the first file: a slow phone does not wait for a second one before it asks for the day.
import HomePage from '../pages/home/HomePage'
const Explore = lazy(() => import('../pages/public/Explore'))
const BusinessPage = lazy(() => import('../pages/public/BusinessPage'))
const Login = lazy(() => import('../pages/auth/Login'))
const Register = lazy(() => import('../pages/auth/Register.js'))
const ForgotPassword = lazy(() => import('../pages/auth/ForgotPassword.js'))
const ResetPassword = lazy(() => import('../pages/auth/ResetPassword.js'))
const VerifyEmail = lazy(() => import('../pages/auth/VerifyEmail'))
const InformationPage = lazy(() => import('../pages/public/InformationPage.js'))
const Activity = lazy(() => import('../pages/customer/Activity'))
const Profile = lazy(() => import('../pages/customer/Profile'))
const CustomerDashboard = lazy(() => import('../pages/customer/Dashboard'))
const OrderWizard = lazy(() => import('../pages/order/OrderWizard'))
const OrderDetail = lazy(() => import('../pages/order/OrderDetail'))
const NewRequest = lazy(() => import('../pages/request/NewRequest'))
const ServicesPage = lazy(() => import('../pages/services/ServicesPage'))
const BusinessDashboard = lazy(() => import('../pages/business/BusinessDashboard'))
const Inbox = lazy(() => import('../pages/Inbox'))
const BusinessMessages = lazy(() => import('../pages/business/BusinessMessages'))
const StaffManagement = lazy(() => import('../pages/business/StaffManagement'))
const CalendarManager = lazy(() => import('../pages/business/CalendarManager'))
const Clients = lazy(() => import('../pages/business/Clients'))
const ClientDetail = lazy(() => import('../pages/business/ClientDetail'))
const Finance = lazy(() => import('../pages/business/Finance'))
const Invoices = lazy(() => import('../pages/business/Invoices'))
const PanelHome = lazy(() => import('../pages/business/panel/Home'))
const PanelCustomers = lazy(() => import('../pages/business/panel/Customers'))
const PanelCalendar = lazy(() => import('../pages/business/panel/Calendar'))
const PanelInvoices = lazy(() => import('../pages/business/panel/Invoices'))
const PanelDetails = lazy(() => import('../pages/business/panel/Details'))
const PanelPrices = lazy(() => import('../pages/business/panel/Prices'))
const PanelSettings = lazy(() => import('../pages/business/panel/Settings'))
const NewInvoice = lazy(() => import('../pages/business/panel/NewInvoice'))
const InvoiceSheet = lazy(() => import('../pages/business/panel/InvoiceSheet'))
const SocialMediaManager = lazy(() => import('../pages/business/SocialMediaManager'))
const MyPostsPage = lazy(() => import('../pages/profile/MyPostsPage'))
const UpgradeToBusiness = lazy(() => import('../pages/profile/UpgradeToBusiness'))
const KycVerification = lazy(() => import('../pages/profile/KycVerification'))
const NewsArticlePage = lazy(() => import('../pages/home/NewsArticlePage'))
const PostDetailPage = lazy(() => import('../pages/social/PostDetailPage'))
const MyServicesPage = lazy(() => import('../pages/business/MyServicesPage'))
const MyPackagesPage = lazy(() => import('../pages/business/MyPackagesPage'))
const InventoryPage = lazy(() => import('../pages/business/InventoryPage'))
const OnboardingWizard = lazy(() => import('../pages/business/OnboardingWizard'))

function ErrorBoundary() {
  const error = useRouteError()
  if (isRouteErrorResponse(error)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-nh-bg text-nh-text p-8">
        <div className="text-center max-w-md">
          <h1 className="text-4xl font-bold text-nh-danger mb-4">{error.status}</h1>
          <p className="text-lg text-nh-text-secondary mb-4">{error.statusText || 'An unexpected error occurred'}</p>
          <p className="text-sm text-gray-500 mb-6">{error.data?.message || ''}</p>
          <a href="/" className="text-nh-primary hover:underline">Return Home</a>
        </div>
      </div>
    )
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-nh-bg text-nh-text p-8">
      <div className="text-center max-w-md">
        <h1 className="text-4xl font-bold text-nh-danger mb-4">Oops!</h1>
        <p className="text-lg text-nh-text-secondary mb-6">Something went wrong. Please try again.</p>
        <a href="/" className="text-nh-primary hover:underline">Return Home</a>
      </div>
    </div>
  )
}

/** Old links to a service lead to its request form. */
function ServiceLink() {
  const { id = '' } = useParams()
  return <Navigate to={`/order/new?serviceId=${encodeURIComponent(id)}`} replace />
}

export const router = createBrowserRouter([
  // Public routes (no auth required) — with AppShell (header + bottom nav)
  {
    element: <PublicLayout />,
    errorElement: <ErrorBoundary />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/request', element: <NewRequest /> },
      { path: '/explore', element: <Explore /> },
      { path: '/services/:id', element: <ServiceLink /> },
      { path: '/biz/:id', element: <BusinessPage /> },
      { path: '/home', element: <HomePage /> },
      { path: '/home/news/:id', element: <NewsArticlePage /> },
      { path: '/social', element: <Explore /> },
      { path: '/explorer', element: <Explore /> },
      { path: '/explorer/general', element: <Explore /> },
      { path: '/explorer/business', element: <Explore /> },
      { path: '/post/:id', element: <PostDetailPage /> },
    ],
  },
  // Sign-in pages — full screen, their own responsive layout
  {
    element: <AuthLayout />,
    errorElement: <ErrorBoundary />,
    children: [
      { path: '/auth', element: <Login /> },
      { path: '/auth/login', element: <Login /> },
      { path: '/auth/register', element: <Register /> },
      { path: '/auth/forgot-password', element: <ForgotPassword /> },
      { path: '/auth/reset-password', element: <ResetPassword /> },
    ],
  },
  // Not among the sign-in pages: those send a signed-in person away.
  { path: '/verify-email', element: <RequireAuth><VerifyEmail /></RequireAuth>, errorElement: <ErrorBoundary /> },
  // Standalone routes — no AppShell (no bottom nav, no avatar header)
  {
    element: <SimpleLayout />,
    errorElement: <ErrorBoundary />,
    children: [
      { path: '/about', element: <InformationPage slug="about" /> },
      { path: '/about-us', element: <InformationPage slug="about" /> },
      { path: '/contact', element: <InformationPage slug="contact" /> },
      { path: '/contact-us', element: <InformationPage slug="contact" /> },
      { path: '/terms', element: <InformationPage slug="terms" /> },
      { path: '/terms-and-conditions', element: <InformationPage slug="terms" /> },
      { path: '/privacy', element: <InformationPage slug="privacy" /> },
      { path: '/order/new', element: <OrderWizard /> },
      { path: '/orders/:id', element: <OrderDetail /> },
    ],
  },
  // Personal pages: for everybody who is signed in, whatever their role — with AppShell
  {
    element: <RequireAuth><CustomerLayout /></RequireAuth>,
    errorElement: <ErrorBoundary />,
    children: [
      { path: '/app/home', element: <HomePage /> },
      { path: '/app/orders', element: <CustomerDashboard /> },
      { path: '/app/services', element: <ServicesPage /> },
      { path: '/app/orders/:id', element: <OrderDetail /> },
      { path: '/app/social', element: <Explore /> },
      { path: '/app/activity', element: <Activity /> },
      { path: '/app/messages', element: <Inbox /> },
      { path: '/app/profile', element: <Profile /> },
      { path: '/activity', element: <Activity /> },
      { path: '/profile', element: <Profile /> },
      { path: '/profile/posts', element: <MyPostsPage /> },
      { path: '/profile/upgrade', element: <UpgradeToBusiness /> },
      { path: '/profile/kyc', element: <KycVerification /> },
    ],
  },
  // An invoice to print, without the frame of the app
  {
    path: '/business/:workspaceId/invoices/:invoiceId',
    element: <RequireAuth orBusiness roles={['BUSINESS_OWNER', 'SOLO_PROVIDER', 'EMPLOYEE', 'provider', 'owner', 'staff']}><InvoiceSheet /></RequireAuth>,
    errorElement: <ErrorBoundary />,
  },
  // Business routes (auth required)
  {
    path: '/business/:workspaceId',
    element: <RequireAuth orBusiness roles={['BUSINESS_OWNER', 'SOLO_PROVIDER', 'EMPLOYEE', 'provider', 'owner', 'staff']}><BusinessLayout /></RequireAuth>,
    errorElement: <ErrorBoundary />,
    children: [
      // The simple panel of the first version. The pages under it stay, but no menu of the panel shows them.
      { index: true, element: <PanelHome /> },
      { path: 'clients', element: <PanelCustomers /> },
      { path: 'calendar', element: <PanelCalendar /> },
      { path: 'invoices', element: <PanelInvoices /> },
      { path: 'invoices/new', element: <NewInvoice /> },
      { path: 'prices', element: <PanelPrices /> },
      { path: 'details', element: <PanelDetails /> },
      { path: 'settings', element: <PanelSettings /> },
      { path: 'full', element: <BusinessDashboard /> },
      { path: 'full/calendar', element: <CalendarManager /> },
      { path: 'full/clients', element: <Clients /> },
      { path: 'full/invoices', element: <Invoices /> },
      { path: 'staff', element: <StaffManagement /> },
      { path: 'clients/:customerId', element: <ClientDetail /> },
      { path: 'finance', element: <Finance /> },
      { path: 'social', element: <SocialMediaManager /> },
      { path: 'messages', element: <BusinessMessages /> },
      { path: 'inbox', element: <Inbox /> },
      { path: 'services', element: <MyServicesPage /> },
      { path: 'packages', element: <MyPackagesPage /> },
      { path: 'inventory', element: <InventoryPage /> },
      { path: 'onboarding', element: <OnboardingWizard /> },
    ],
  },
  // Flutter-compatible dashboard route
  {
    path: '/dashboard',
    element: <RequireAuth orBusiness roles={['BUSINESS_OWNER', 'SOLO_PROVIDER', 'EMPLOYEE', 'provider', 'owner', 'staff', 'platform_admin']}><BusinessLayout /></RequireAuth>,
    errorElement: <ErrorBoundary />,
    children: [
      { index: true, element: <BusinessDashboard /> },
    ],
  },
])
