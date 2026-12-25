import { Route, Routes } from "react-router-dom"
import Landing from "./pages/Landing"
import Login from "./pages/Login"
import Signup from "./pages/Signup"
import ProtectedRoute from "./components/ProtectedRoute"

import Dashboard from "./pages/admin/Dashboard"
import AdminTournamentLayout from "./pages/admin/AdminTournamentLayout"
import AdminOverview from "./pages/admin/AdminOverview"
import AdminTeams from "./pages/admin/AdminTeams"
import AdminPlayers from "./pages/admin/AdminPlayers"
import AdminMatches from "./pages/admin/AdminMatches"
import AdminScoreMatchRoute from "./pages/admin/AdminScoreMatchRoute"
import AdminSettings from "./pages/admin/AdminSettings"

import TournamentLayout from "./pages/public/TournamentLayout"
import TournamentHome from "./pages/public/TournamentHome"
import MatchesList from "./pages/public/MatchesList"
import MatchDetail from "./pages/public/MatchDetail"
import PointsTable from "./pages/public/PointsTable"
import Knockouts from "./pages/public/Knockouts"
import Stats from "./pages/public/Stats"
import Teams from "./pages/public/Teams"
import TeamDetail from "./pages/public/TeamDetail"
import PlayerProfile from "./pages/public/PlayerProfile"
import Rules from "./pages/public/Rules"

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/t/:tournamentId/score/:matchId"
        element={
          <ProtectedRoute>
            <AdminScoreMatchRoute />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/t/:tournamentId"
        element={
          <ProtectedRoute>
            <AdminTournamentLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="teams" element={<AdminTeams />} />
        <Route path="players" element={<AdminPlayers />} />
        <Route path="matches" element={<AdminMatches />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>

      <Route path="/t/:slug" element={<TournamentLayout />}>
        <Route index element={<TournamentHome />} />
        <Route path="matches" element={<MatchesList />} />
        <Route path="matches/:matchId" element={<MatchDetail />} />
        <Route path="table" element={<PointsTable />} />
        <Route path="knockouts" element={<Knockouts />} />
        <Route path="stats" element={<Stats />} />
        <Route path="teams" element={<Teams />} />
        <Route path="teams/:teamId" element={<TeamDetail />} />
        <Route path="players/:playerId" element={<PlayerProfile />} />
        <Route path="rules" element={<Rules />} />
      </Route>
    </Routes>
  )
}
