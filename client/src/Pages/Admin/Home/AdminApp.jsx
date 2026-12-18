import { useState, useEffect } from "react";
import AdminDashboard from "../Dashboard/AdminDashboard";
import ManageUsers from "../Pages/Manage-User/ManageUsers";
import ManageFactory from "../Pages/Manage-Factories/ManageFactories";
import ManageSite from "../Pages/Manage-Factories/ManageSite";
import ManageBlock from "../Pages/Manage-Factories/ManageBlock";
import ManageLocations from "../Pages/Manage-Factories/ManageLocations";

import AdminLayout from "../../../components/Layouts/Layouts";
import ManageVehicles from "../Pages/Manage-Vehicles/ManageVehicles";
import ManageTrips from "../Pages/Manage-Trips/ManageTrips";
import ManageCustomers from "../Pages/Manage-Customers/ManageCustomers";
import AutoVehicleTrip from "../Pages/Auto-Vehicle-Trip/AutoVehicleTrip";
import Settings from "../Pages/Settings/Settings";
import TripFinderPage from "../components/Cards/TripFinderPage.jsx";
import VehiclePerformanceTable from "../components/Cards/VehiclePerformanceTable";
import ExecutiveDashboard from "../Pages/Executive-Dashboard/ExecutiveDashboard.jsx";
import MeetingMode from "../Pages/Meeting-Mode/MeetingMode.jsx";
import { useDashboard, DashboardProvider } from "../../../Global/Dashboard-Context/DashboardProvider";
import { useUser } from "../../../Global/User-Context/UserContext";


function ComingSoon({ label }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      minHeight: 340, textAlign: "center",
    }}>
      <div style={{ fontSize: 44, marginBottom: 16 }}>🚧</div>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: "#111", margin: "0 0 8px" }}>{label}</h2>
      <p style={{ fontSize: 14, color: "#6b7280", maxWidth: 320 }}>
        This section is under active development and will be available soon.
      </p>
    </div>
  );
}


function PageUnavailable({ label }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      minHeight: 340, textAlign: "center",
    }}>
      <div style={{ fontSize: 44, marginBottom: 16 }}>❌</div>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: "#111", margin: "0 0 8px" }}>{label}</h2>
      <p style={{ fontSize: 14, color: "#6b7280", maxWidth: 320 }}>

        This section is currently unavailable. Please contact the system administrator for assistance.
      </p>
    </div>
  );
}


function PageContent({ page, ...props }) {
  const { user } = useUser();
  const isSystemAdmin = user?.isSystemAdmin || false;
  const isExecutiveOnly = user?.role === "executive" && !user?.isSystemAdmin;

  const { dates, setDates, tableData, setTableData, isFetching, setIsFetching } = props;

  const executivePages = new Set(["executiveDashboard", "meetingMode"]);
  if (isExecutiveOnly && !executivePages.has(page)) {
    return <MeetingMode />;
  }

  if (page === "overview")        return <AdminDashboard activePage={page} setDates={setDates} setTableData={setTableData} setIsFetching={setIsFetching} />;
  if (page === "searchDrivers")   return <TripFinderPage  />;
  if (page === "vehiclePerformance") return <VehiclePerformanceTable activePage={page} dates={dates} tableData={tableData} loading={isFetching} />;
  if (page === "executiveDashboard") return <ExecutiveDashboard activePage={page} dates={dates} tableData={tableData} loading={isFetching} />;
  if (page === "meetingMode")     return <MeetingMode />;
  if (page === "users")           return isSystemAdmin? <ManageUsers activePage="users" /> : <PageUnavailable label="Access Denied" />;
  if (page === "factory")         return isSystemAdmin ? <ManageFactory activePage="factory" /> : <PageUnavailable label="Access Denied" />;
  if (page === "site")            return isSystemAdmin? <ManageSite activePage="site" /> : <PageUnavailable label="Access Denied" />;
  if (page === "block")            return isSystemAdmin ? <ManageBlock activePage="block" /> : <PageUnavailable label="Access Denied" />;
  if (page === "locations")        return isSystemAdmin ? <ManageLocations /> : <PageUnavailable label="Access Denied" />;
  if (page === "vehicles")        return isExecutiveOnly ? <PageUnavailable label="Access Denied" /> : <ManageVehicles />;
  if (page === "manageCustomers") return isExecutiveOnly ? <PageUnavailable label="Access Denied" /> : <ManageCustomers />;
  if (page === "autoVehicleTrip") return isSystemAdmin ? <AutoVehicleTrip /> : <PageUnavailable label="Access Denied" />;
  if (page === "manageTrips")     return isSystemAdmin ? <ManageTrips /> : <PageUnavailable label="Access Denied" />;
  if (page === "settings")        return isExecutiveOnly ? <PageUnavailable label="Access Denied" /> : <Settings activePage="settings" />;
  return <AdminDashboard />;
}

export default function AdminApp() {
  const { user } = useUser();
  const isExecutiveOnly = user?.role === "executive" && !user?.isSystemAdmin;
  const [page, setPage] = useState(() => {
    const stored = localStorage.getItem("activePage");
    if (isExecutiveOnly) {
      return stored === "meetingMode" || stored === "executiveDashboard" ? stored : "meetingMode";
    }
    return stored || "overview";
  });

  const [dates, setDates] = useState([]);
  const [tableData, setTableData] = useState([]);
  const [isFetching, setIsFetching] = useState(false);

  useEffect(() => {
    if (isExecutiveOnly) {
      setPage((prev) => (prev === "meetingMode" || prev === "executiveDashboard" ? prev : "meetingMode"));
      return;
    }
    const storedPage = localStorage.getItem("activePage");
    if (storedPage) setPage(storedPage);
  }, [isExecutiveOnly]);

  useEffect(() => {
    localStorage.setItem("activePage", page);
  }, [page]);

  return (
    <DashboardProvider>
      <AdminLayout activePage={page} onNavigate={setPage}>
        <PageContent page={page} dates={dates} setDates={setDates} tableData={tableData} setTableData={setTableData} isFetching={isFetching} setIsFetching={setIsFetching} />
      </AdminLayout>
    </DashboardProvider>
  );
}
