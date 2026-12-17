import { useQuery } from "@tanstack/react-query";
import { Tabs } from "expo-router";
import { Dock } from "@/components/dock";
import { api, type QaRow } from "@/lib/api";
import { useHome } from "@/lib/hooks";

/**
 * Route names must stay different from the other roles' tabs: groups like (manage) are not part of the
 * address, so two "/team" screens make the app open the one this role is not allowed to see.
 */
/** Manager app: Team (home) · QA · New job (centre action) · Jobs · Stock. */
export default function ManageLayout() {
  const { data } = useHome<{ lowStock?: number }>();
  const qa = useQuery({ queryKey: ["qa"], queryFn: () => api<QaRow[]>("qa"), refetchInterval: 60_000 });
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(p) => (
        <Dock
          {...p}
          items={[
            { route: "floor", label: "Team", icon: "users" },
            { route: "floor-qa", label: "QA", icon: "shield", badge: qa.data?.length },
            { route: "floor-jobs", label: "Jobs", icon: "list" },
            { route: "floor-stock", label: "Stock", icon: "package", badge: data?.lowStock },
          ]}
          action={{ label: "New job", icon: "plus", href: "/new-job" }}
        />
      )}
    >
      <Tabs.Screen name="floor" />
      <Tabs.Screen name="floor-qa" />
      <Tabs.Screen name="floor-jobs" />
      <Tabs.Screen name="floor-stock" />
    </Tabs>
  );
}
