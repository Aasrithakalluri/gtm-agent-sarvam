import { Play } from "@/components/Play";
import { accounts } from "@/lib/data";
export default function Page() {
  return <Play accounts={accounts.map(({ id, name, roles, planned }) => ({ id, name, roles, planned }))} />;
}
