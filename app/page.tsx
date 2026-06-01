import Dashboard from "./dashboard";
import dashboardData from "./data/dashboard.json";

export default function Home() {
  return <Dashboard data={dashboardData} />;
}
