import React, { useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { LoyaltyProvider } from "./shared/LoyaltyContext";
import { startAutoSync } from "./features/dsa/sync/syncEvents";
import IndexPage from "./pages/IndexPage";
import TopicPage from "./pages/TopicPage";
import QuizPage from "./pages/QuizPage";
import ScanPage from "./pages/ScanPage";
import ProgressPage from "./pages/ProgressPage";
import ShowcasePage from "./pages/ShowcasePage";
import DsaLabPage from "./pages/DsaLabPage";
import DsaRunPage from "./features/dsa/tracer/DsaRunPage";
import DsaLabRunnerPage from "./features/dsa/lab/DsaLabRunnerPage";
import DsaArTestPage from "./features/dsa/ar/DsaArTestPage";
import DsaChallengePage from "./features/dsa/challenge/DsaChallengePage";
import NotesListPage from "./features/dsa/notes/NotesListPage";
import NotesDetailPage from "./features/dsa/notes/NotesDetailPage";
import DsaTeacherCreatePage from "./features/dsa/teacher/DsaTeacherCreatePage";
import DsaTeacherDashboardPage from "./features/dsa/teacher/DsaTeacherDashboardPage";
import DsaPracticePage from "./features/dsa/practice/DsaPracticePage";
import NotFoundPage from "./pages/NotFoundPage";

function DsaSyncMount() {
  const location = useLocation();
  const isDsa = location.pathname === "/dsa" || location.pathname.startsWith("/dsa/");

  useEffect(() => {
    if (!isDsa) return undefined;
    return startAutoSync();
  }, [isDsa]);

  return null;
}

export default function App() {
  return (
    <LoyaltyProvider>
      <BrowserRouter>
        <DsaSyncMount />
        <Routes>
          <Route path="/" element={<IndexPage />} />
          <Route path="/showcase" element={<ShowcasePage />} />
          <Route path="/dsa" element={<DsaLabPage />} />
          <Route path="/dsa/run" element={<DsaRunPage />} />
          <Route path="/dsa/lab" element={<DsaLabRunnerPage />} />
          <Route path="/dsa/ar-test" element={<DsaArTestPage />} />
          <Route path="/dsa/challenge" element={<DsaChallengePage />} />
          <Route path="/dsa/notes" element={<NotesListPage />} />
          <Route path="/dsa/notes/:id" element={<NotesDetailPage />} />
          <Route path="/dsa/teacher" element={<DsaTeacherCreatePage />} />
          <Route path="/dsa/teacher/:code" element={<DsaTeacherDashboardPage />} />
          <Route path="/dsa/practice" element={<DsaPracticePage />} />
          <Route path="/dsa/*" element={<DsaLabPage />} />
          <Route path="/topics/:id" element={<TopicPage />} />
          <Route path="/topics/:id/quiz" element={<QuizPage />} />
          <Route path="/scan" element={<ScanPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </LoyaltyProvider>
  );
}
