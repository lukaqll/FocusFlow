import { useState, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart } from 'react-native-gifted-charts';
import { sessionsApi, HistorySession } from '../../src/api/sessions';
import { colors } from '../../src/theme/colors';

type Period = '7d' | '30d' | 'all';

function getPeriodParams(period: Period): { from?: string; to?: string } {
  if (period === 'all') return {};
  const now = new Date();
  const from = new Date(now);
  from.setDate(from.getDate() - (period === '7d' ? 7 : 30));
  return { from: from.toISOString(), to: now.toISOString() };
}

function lastNDays(n: number): string[] {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

function formatDayLabel(date: string, period: Period): string {
  const d = new Date(date + 'T12:00:00');
  if (period === '7d') return ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][d.getDay()];
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatFocusTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h === 0) return `${m}min`;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

function formatDuration(seconds: number): string {
  const m = Math.round(seconds / 60);
  return `${m}min`;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatDateHeader(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Hoje';
  if (d.toDateString() === yesterday.toDateString()) return 'Ontem';
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

const SESSION_TYPE_LABEL: Record<string, string> = {
  FOCUS: 'Foco',
  SHORT_BREAK: 'Pausa',
  LONG_BREAK: 'Pausa longa',
};

export default function StatsScreen() {
  const qc = useQueryClient();
  const [period, setPeriod] = useState<Period>('7d');
  const [historyPage, setHistoryPage] = useState(1);
  const [allSessions, setAllSessions] = useState<HistorySession[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setHistoryPage(1);
    setAllSessions([]);
    await qc.invalidateQueries({ queryKey: ['stats'] });
    await qc.invalidateQueries({ queryKey: ['history'] });
    setRefreshing(false);
  }, [qc]);

  const params = useMemo(() => getPeriodParams(period), [period]);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['stats', period],
    queryFn: () => sessionsApi.getStats(params).then((r) => r.data),
  });

  const { data: history, isFetching: historyFetching } = useQuery({
    queryKey: ['history', period, historyPage],
    queryFn: async () => {
      const res = await sessionsApi.getHistory({ ...params, page: historyPage }).then((r) => r.data);
      setAllSessions((prev) =>
        historyPage === 1 ? res.sessions : [...prev, ...res.sessions]
      );
      return res;
    },
  });

  const handlePeriodChange = (p: Period) => {
    setPeriod(p);
    setHistoryPage(1);
    setAllSessions([]);
  };

  const barData = useMemo(() => {
    if (!stats) return [];
    const days = period === 'all' ? lastNDays(30) : lastNDays(period === '7d' ? 7 : 30);
    return days.map((date) => ({
      value: stats.byDay[date] ?? 0,
      label: formatDayLabel(date, period),
      frontColor: colors.primary,
      topLabelComponent: () => null,
    }));
  }, [stats, period]);

  const groupedSessions = useMemo(() => {
    const groups: { header: string; items: HistorySession[] }[] = [];
    allSessions.forEach((s) => {
      const header = formatDateHeader(s.completedAt);
      const last = groups[groups.length - 1];
      if (last?.header === header) {
        last.items.push(s);
      } else {
        groups.push({ header, items: [s] });
      }
    });
    return groups;
  }, [allSessions]);

  const hasMore = history ? historyPage < history.pages : false;
  const barWidth = period === '7d' ? 28 : 10;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      >
        <Text style={s.title}>Estatísticas</Text>

        {/* Period filter */}
        <View style={s.pills}>
          {(['7d', '30d', 'all'] as Period[]).map((p) => (
            <TouchableOpacity
              key={p}
              style={[s.pill, period === p && s.pillActive]}
              onPress={() => handlePeriodChange(p)}
            >
              <Text style={[s.pillText, period === p && s.pillTextActive]}>
                {p === '7d' ? '7 dias' : p === '30d' ? '30 dias' : 'Tudo'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Stat cards */}
        {statsLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} />
        ) : (
          <View style={s.cards}>
            <View style={s.card}>
              <Ionicons name="timer-outline" size={20} color={colors.primary} />
              <Text style={s.cardValue}>{stats?.totalPomodoros ?? 0}</Text>
              <Text style={s.cardLabel}>Pomodoros</Text>
            </View>
            <View style={s.card}>
              <Ionicons name="time-outline" size={20} color={colors.primary} />
              <Text style={s.cardValue}>{formatFocusTime(stats?.totalFocusSeconds ?? 0)}</Text>
              <Text style={s.cardLabel}>Foco</Text>
            </View>
            <View style={s.card}>
              <Ionicons name="checkmark-circle-outline" size={20} color={colors.primary} />
              <Text style={s.cardValue}>{stats?.completedTasks ?? 0}</Text>
              <Text style={s.cardLabel}>Tarefas</Text>
            </View>
          </View>
        )}

        {/* Chart */}
        {!statsLoading && barData.length > 0 && (
          <>
            <Text style={s.sectionLabel}>ATIVIDADE</Text>
            <View style={s.chartContainer}>
              <BarChart
                data={barData}
                barWidth={barWidth}
                spacing={period === '7d' ? 16 : 6}
                noOfSections={4}
                maxValue={Math.max(...barData.map((d) => d.value), 4)}
                yAxisTextStyle={{ color: colors.textMuted, fontSize: 11 }}
                xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: 10 }}
                rulesColor={colors.border}
                rulesType="solid"
                yAxisColor="transparent"
                xAxisColor={colors.border}
                backgroundColor="transparent"
                isAnimated
                frontColor={colors.primary}
                roundedTop
              />
            </View>
          </>
        )}

        {/* History */}
        <Text style={[s.sectionLabel, { marginTop: 24 }]}>HISTÓRICO</Text>

        {groupedSessions.length === 0 && !historyFetching ? (
          <View style={s.empty}>
            <Ionicons name="timer-outline" size={40} color={colors.border} />
            <Text style={s.emptyText}>Nenhuma sessão ainda</Text>
          </View>
        ) : (
          groupedSessions.map((group) => (
            <View key={group.header}>
              <Text style={s.dateHeader}>{group.header}</Text>
              {group.items.map((item) => (
                <View key={item.id} style={s.sessionItem}>
                  <View style={[s.sessionIcon, item.type !== 'FOCUS' && s.sessionIconMuted]}>
                    <Ionicons
                      name={item.type === 'FOCUS' ? 'timer-outline' : 'cafe-outline'}
                      size={18}
                      color={item.type === 'FOCUS' ? colors.primary : colors.textMuted}
                    />
                  </View>
                  <View style={s.sessionInfo}>
                    <Text style={s.sessionTitle} numberOfLines={1}>
                      {item.task?.title ?? 'Sessão livre'}
                    </Text>
                    <View style={s.sessionMeta}>
                      {item.task?.project && (
                        <>
                          <View style={[s.projectDot, { backgroundColor: item.task.project.color }]} />
                          <Text style={s.sessionSub}>{item.task.project.name}</Text>
                        </>
                      )}
                      {!item.task && (
                        <Text style={s.sessionSub}>{SESSION_TYPE_LABEL[item.type]}</Text>
                      )}
                    </View>
                  </View>
                  <View style={s.sessionRight}>
                    <Text style={s.sessionDuration}>{formatDuration(item.durationSeconds)}</Text>
                    <Text style={s.sessionTime}>{formatTime(item.completedAt)}</Text>
                  </View>
                </View>
              ))}
            </View>
          ))
        )}

        {hasMore && (
          <TouchableOpacity
            style={s.loadMore}
            onPress={() => setHistoryPage((p) => p + 1)}
            disabled={historyFetching}
          >
            {historyFetching
              ? <ActivityIndicator color={colors.primary} size="small" />
              : <Text style={s.loadMoreText}>Carregar mais</Text>}
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 20 },

  pills: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  pill: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: colors.border,
  },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  pillTextActive: { color: '#fff' },

  cards: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  card: {
    flex: 1, backgroundColor: colors.surface, borderRadius: 16,
    padding: 14, alignItems: 'center', gap: 6,
  },
  cardValue: { fontSize: 18, fontWeight: '700', color: colors.text },
  cardLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '500' },

  sectionLabel: {
    fontSize: 11, fontWeight: '700', color: colors.textMuted,
    letterSpacing: 1.2, marginBottom: 12,
  },
  chartContainer: {
    backgroundColor: colors.surface, borderRadius: 16,
    padding: 16, overflow: 'hidden',
  },

  dateHeader: {
    fontSize: 12, fontWeight: '700', color: colors.textMuted,
    marginBottom: 8, marginTop: 4,
  },
  sessionItem: {
    backgroundColor: colors.surface, borderRadius: 14,
    padding: 14, marginBottom: 8,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  sessionIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: colors.primary + '22',
    justifyContent: 'center', alignItems: 'center',
  },
  sessionIconMuted: { backgroundColor: colors.border + '66' },
  sessionInfo: { flex: 1 },
  sessionTitle: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 3 },
  sessionMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  projectDot: { width: 6, height: 6, borderRadius: 3 },
  sessionSub: { fontSize: 12, color: colors.textMuted },
  sessionRight: { alignItems: 'flex-end', gap: 3 },
  sessionDuration: { fontSize: 13, fontWeight: '600', color: colors.text },
  sessionTime: { fontSize: 11, color: colors.textMuted },

  empty: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  emptyText: { fontSize: 14, color: colors.textMuted },

  loadMore: {
    marginTop: 8, paddingVertical: 14, alignItems: 'center',
    backgroundColor: colors.surface, borderRadius: 14,
  },
  loadMoreText: { fontSize: 14, fontWeight: '600', color: colors.primary },
});
