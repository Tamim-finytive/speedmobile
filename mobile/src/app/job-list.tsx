import { useQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, RefreshControl, ScrollView, Text } from "react-native";
import { TicketCard } from "@/components/ticket-card";
import { Card, Empty } from "@/components/ui";
import { api, type TicketRow } from "@/lib/api";
import { C, S, T } from "@/lib/theme";

/** The Counter's number tiles open this: the jobs behind each number, in the person's branches. */
const LISTS = {
  ready: { view: "done", title: "Ready for pickup", empty: "No finished jobs waiting for the customer." },
  bench: { view: "in_progress", title: "On the bench", empty: "No jobs in progress." },
  qa: { view: "qa", title: "Need QA approval", empty: "No jobs waiting for a quality check." },
  today: { view: "today", title: "Received today", empty: "No jobs booked in today yet." },
} as const;

export type JobListKind = keyof typeof LISTS;

export default function JobListScreen() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const list = LISTS[(kind as JobListKind) in LISTS ? (kind as JobListKind) : "bench"];
  const q = useQuery({ queryKey: ["tickets", "", list.view], queryFn: () => api<TicketRow[]>(`tickets?view=${list.view}`) });
  const rows = q.data ?? [];

  return (
    <>
      <Stack.Screen options={{ title: list.title }} />
      <ScrollView
        contentContainerStyle={{ padding: S.xl, paddingBottom: 80, gap: S.md, maxWidth: 760, width: "100%", alignSelf: "center" }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={C.ink} />}
      >
        {q.isLoading && <ActivityIndicator color={C.ink} />}
        {q.error && <Text style={[T.small, { color: C.bad }]}>Couldn’t load the jobs. Pull down to try again.</Text>}
        {!q.isLoading && !q.error && rows.length === 0 && (
          <Card>
            <Empty icon="inbox" title="Nothing here" body={list.empty} />
          </Card>
        )}
        {rows.length > 0 && <Text style={T.small}>{rows.length === 1 ? "1 job" : `${rows.length} jobs`}</Text>}
        {rows.map((t) => (
          <TicketCard key={t.id} t={t} meta={`${t.customerName} · ${t.branchName}`} />
        ))}
      </ScrollView>
    </>
  );
}
