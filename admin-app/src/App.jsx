import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Movies from "./pages/Movies";
import Series from "./pages/Series";
import Episodes from "./pages/Episodes";
import Cast from "./pages/Cast";
import Genres from "./pages/Genres";
import Magnets from "./pages/Magnets";
import Users from "./pages/Users";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/movies" element={<Movies />} />
        <Route path="/series" element={<Series />} />
        <Route path="/episodes" element={<Episodes />} />
        <Route path="/cast" element={<Cast />} />
        <Route path="/genres" element={<Genres />} />
        <Route path="/magnets" element={<Magnets />} />
        <Route path="/users" element={<Users />} />
      </Route>
    </Routes>
  );
}
