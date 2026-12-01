import HomeScreen from "../../screens/HomeScreen";
import type { AppData } from "../../types";

export default function MobileHome({ data }: { data: AppData }) {
  return <HomeScreen data={data} mobile />;
}
