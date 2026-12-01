import SearchScreen from "../../screens/SearchScreen";
import type { AppData } from "../../types";

export default function MobileSearch({ data }: { data: AppData }) {
  return <SearchScreen data={data} mobile autoFocus />;
}
