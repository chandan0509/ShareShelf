import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { DashboardLayout } from "@/components/DashboardLayout";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import About from "./pages/About";
import Contact from "./pages/Contact";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import PostDonation from "./pages/PostDonation";
import MyDonations from "./pages/MyDonations";
import DonationDetail from "./pages/DonationDetail";
import AvailableDonations from "./pages/AvailableDonations";
import MyTasks from "./pages/MyTasks";
import BeneficiaryDeliveries from "./pages/BeneficiaryDeliveries";
import BrowseDonations from "./pages/BrowseDonations";
import MyRequests from "./pages/MyRequests";
import TaskDetail from "./pages/TaskDetail";
import MyLocations from "./pages/MyLocations";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function AuthRedirect({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<AuthRedirect><Landing /></AuthRedirect>} />
            <Route path="/auth" element={<AuthRedirect><Auth /></AuthRedirect>} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route
              path="/dashboard/*"
              element={
                <ProtectedRoute>
                  <DashboardLayout>
                    <Routes>
                      <Route index element={<Dashboard />} />
                      <Route path="donate" element={<PostDonation />} />
                      <Route path="my-donations" element={<MyDonations />} />
                      <Route path="donations/:id" element={<DonationDetail />} />
                      <Route path="available" element={<AvailableDonations />} />
                      <Route path="my-tasks" element={<MyTasks />} />
                      <Route path="my-tasks/:id" element={<TaskDetail />} />
                      <Route path="my-deliveries" element={<BeneficiaryDeliveries />} />
                      <Route path="browse" element={<BrowseDonations />} />
                      <Route path="my-requests" element={<MyRequests />} />
                      <Route path="my-locations" element={<MyLocations />} />
                    </Routes>
                  </DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

