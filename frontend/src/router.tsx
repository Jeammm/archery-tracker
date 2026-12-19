import {
  createBrowserRouter,
  createRoutesFromElements,
  Outlet,
  Route,
  RouterProvider,
} from "react-router-dom";
import { Home } from "./pages/home/Home";
import { PageLayout } from "./components/pageLayout";
import { Dashboard } from "./pages/dashboard/Dashboard";
import Login from "./pages/auth/Login";
import ProtectedRoute from "./components/ProtectedRoute";
import { NavBar } from "./components/header/NavBar";
import { SessionDetail } from "./pages/stats/SessionDetail";
import { SessionsList } from "./pages/stats/SessionsList";

import { FaceSelect } from "./pages/trainingSession/FaceSelect";
import { LiveSession } from "./pages/trainingSession/LiveSession";
import { JoinSession } from "./pages/trainingSession/JoinSession";
import { Profile } from "./pages/profile/Profile";
import { NotFound } from "./pages/NotFound";

function RequireAuth() {
  return (
    <ProtectedRoute>
      <PageLayout>
        <Outlet />
      </PageLayout>
    </ProtectedRoute>
  );
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <>
            <NavBar />
            <Home />
          </>
        }
      />

      <Route path="/join" element={<JoinSession />} />
      <Route
        element={<RequireAuth />}
        errorElement={<NotFound />}
      >
        <Route path="/dashboard" element={<Dashboard />} />

        <Route path="/sessions">
          <Route path="" element={<SessionsList />} />
          <Route path=":sessionId" element={<SessionDetail />} />
        </Route>

        <Route path="/trainingSession">
          <Route path="" element={<FaceSelect />} />
          <Route path="live/:sessionId" element={<LiveSession />} />
        </Route>

        <Route path="/profile" element={<Profile />} />

      </Route>
      <Route path="*" element={<NotFound />} />
    </>
  )
);

export const Router = () => {
  return <RouterProvider router={router} />;
};
