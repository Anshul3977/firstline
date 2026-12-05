import database from "../data/startups.json";
import Workspace from "./workspace";

export const dynamic = "force-dynamic";

export default function Page() {
  return <Workspace
    startupCount={database.length}
    founderCount={database.reduce((sum, row) => sum + row.founders.length, 0)}
    smtp={process.env.SEND_MODE === "smtp"}
  />;
}
